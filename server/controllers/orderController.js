const mongoose = require('mongoose');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const { calculateTotals } = require('../utils/orderPricing');
const {
  isCouponAvailable,
  calculateCouponDiscount,
} = require('../utils/coupons');
const { isWithinReturnWindow } = require('../utils/returns');

function createHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function getOrderItemsFromCart(userId, session) {
  const cart = await Cart.findOne({ user: userId }).session(session);
  if (!cart || cart.items.length === 0) {
    throw createHttpError('Your cart is empty.', 400);
  }

  const orderItems = [];
  for (const cartItem of cart.items) {
    if (!Number.isSafeInteger(cartItem.quantity) || cartItem.quantity < 1) {
      throw createHttpError('Cart contains an invalid quantity.', 400);
    }

    const product = await Product.findOne({
      _id: cartItem.product,
      approvalStatus: 'approved',
    })
      .populate({ path: 'productGroup', select: 'name images' })
      .session(session);

    if (!product) {
      throw createHttpError(
        'A product in your cart is no longer available.',
        409,
      );
    }
    if (cartItem.quantity > product.stock) {
      throw createHttpError(`${product.name} does not have enough stock.`, 409);
    }

    const group = product.productGroup;
    orderItems.push({
      product: product._id,
      name: group?.name || product.name,
      quantity: cartItem.quantity,
      price: product.price,
      image: group?.images?.[0]?.url || '',
      seller: product.seller,
    });
  }

  return orderItems;
}

async function decrementInventory(orderItems, session) {
  for (const item of orderItems) {
    const result = await Product.updateOne(
      {
        _id: item.product,
        approvalStatus: 'approved',
        stock: { $gte: item.quantity },
      },
      { $inc: { stock: -item.quantity } },
      { session },
    );

    if (result.modifiedCount !== 1) {
      throw createHttpError(`Insufficient stock for ${item.name}.`, 409);
    }
  }
}

async function buildOrderData({
  userId,
  shippingAddress,
  paymentInfo,
  orderItems,
  gatewayOrderId,
  couponCode,
  discountAmount = 0,
}) {
  const totals = calculateTotals(orderItems, discountAmount);
  return {
    user: userId,
    orderItems,
    shippingAddress,
    paymentInfo,
    gatewayOrderId,
    couponCode,
    ...totals,
    isPaid: paymentInfo.status === 'paid',
    paidAt: paymentInfo.status === 'paid' ? new Date() : undefined,
  };
}

async function findCoupon(code, subtotal, session) {
  if (!code) return { coupon: null, discountAmount: 0 };
  const coupon = await Coupon.findOne({
    code: String(code).trim().toUpperCase(),
  }).session(session);
  if (!isCouponAvailable(coupon)) {
    throw createHttpError(
      'This coupon is invalid, expired, or unavailable.',
      400,
    );
  }
  if (subtotal < coupon.minimumOrderAmount) {
    throw createHttpError(
      `This coupon requires a minimum order of ₹${coupon.minimumOrderAmount}.`,
      400,
    );
  }
  return { coupon, discountAmount: calculateCouponDiscount(coupon, subtotal) };
}

async function redeemCoupon(coupon, session) {
  if (!coupon) return;
  const now = new Date();
  const filter = {
    _id: coupon._id,
    isActive: true,
    startsAt: { $lte: now },
    $or: [
      { endsAt: { $exists: false } },
      { endsAt: null },
      { endsAt: { $gte: now } },
    ],
  };
  if (coupon.usageLimit !== undefined) {
    filter.$expr = {
      $lt: [
        {
          $add: [
            { $ifNull: ['$usedCount', 0] },
            { $ifNull: ['$reservedCount', 0] },
          ],
        },
        coupon.usageLimit,
      ],
    };
  }
  const result = await Coupon.updateOne(
    filter,
    { $inc: { usedCount: 1 } },
    { session },
  );
  if (result.modifiedCount !== 1) {
    throw createHttpError('This coupon is no longer available.', 409);
  }
}

async function reserveCoupon(coupon, session) {
  if (!coupon) return;
  const now = new Date();
  const filter = {
    _id: coupon._id,
    isActive: true,
    startsAt: { $lte: now },
    $or: [
      { endsAt: { $exists: false } },
      { endsAt: null },
      { endsAt: { $gte: now } },
    ],
  };
  if (coupon.usageLimit !== undefined) {
    filter.$expr = {
      $lt: [
        {
          $add: [
            { $ifNull: ['$usedCount', 0] },
            { $ifNull: ['$reservedCount', 0] },
          ],
        },
        coupon.usageLimit,
      ],
    };
  }
  const result = await Coupon.updateOne(
    filter,
    { $inc: { reservedCount: 1 } },
    { session },
  );
  if (result.modifiedCount !== 1) {
    throw createHttpError('This coupon is no longer available.', 409);
  }
}

async function redeemReservedCoupon(code, session) {
  const result = await Coupon.updateOne(
    { code, reservedCount: { $gte: 1 } },
    { $inc: { reservedCount: -1, usedCount: 1 } },
    { session },
  );
  if (result.modifiedCount !== 1) {
    throw createHttpError('Coupon reservation could not be completed.', 409);
  }
}

async function releaseCouponReservation(order, session) {
  if (!order.couponCode) return;
  const result = await Coupon.updateOne(
    { code: order.couponCode, reservedCount: { $gte: 1 } },
    { $inc: { reservedCount: -1 } },
    { session },
  );
  if (result.modifiedCount !== 1) {
    throw createHttpError('Coupon reservation could not be released.', 409);
  }
}

exports.createOrder = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let order;
    await session.withTransaction(async () => {
      const orderItems = await getOrderItemsFromCart(req.user._id, session);
      await decrementInventory(orderItems, session);
      const subtotal = calculateTotals(orderItems).itemsPrice;
      const { coupon, discountAmount } = await findCoupon(
        req.body.couponCode,
        subtotal,
        session,
      );
      await redeemCoupon(coupon, session);

      const orderData = await buildOrderData({
        userId: req.user._id,
        shippingAddress: req.body.shippingAddress,
        paymentInfo: { method: 'cod', status: 'pending' },
        orderItems,
        couponCode: coupon?.code,
        discountAmount,
      });

      [order] = await Order.create([orderData], { session });
      await Cart.updateOne(
        { user: req.user._id },
        { $set: { items: [] } },
        { session },
      );
    });
    res.status(201).json({ order });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

exports.getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort('-createdAt');
    res.json({ orders });
  } catch (error) {
    next(error);
  }
};

exports.getOrder = async (req, res, next) => {
  try {
    const filter = { _id: req.params.id };
    if (!['admin', 'sales_admin'].includes(req.user.role))
      filter.user = req.user._id;

    const order = await Order.findOne(filter).populate('user', 'name email');
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json({ order });
  } catch (error) {
    next(error);
  }
};

exports.createRZPOrder = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return res
        .status(503)
        .json({ message: 'Online payments are not configured.' });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    let orderItems;
    let totals;
    let coupon;
    let discountAmount = 0;
    await session.withTransaction(async () => {
      orderItems = await getOrderItemsFromCart(req.user._id, session);
      const subtotal = calculateTotals(orderItems).itemsPrice;
      const couponDetails = await findCoupon(
        req.body.couponCode,
        subtotal,
        session,
      );
      coupon = couponDetails.coupon;
      discountAmount = couponDetails.discountAmount;
      totals = calculateTotals(orderItems, discountAmount);
    });

    const gatewayOrder = await razorpay.orders.create({
      amount: Math.round(totals.totalPrice * 100),
      currency: 'INR',
      receipt: `shopnova_${Date.now()}`,
    });

    let order;
    await session.withTransaction(async () => {
      await reserveCoupon(coupon, session);
      const orderData = await buildOrderData({
        userId: req.user._id,
        shippingAddress: req.body.shippingAddress,
        paymentInfo: {
          id: gatewayOrder.id,
          method: 'razorpay',
          status: 'pending',
        },
        orderItems,
        couponCode: coupon?.code,
        discountAmount,
        gatewayOrderId: gatewayOrder.id,
      });
      orderData.reservationExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      [order] = await Order.create([orderData], { session });
    });

    res.status(201).json({
      order,
      razorpayOrder: gatewayOrder,
      key: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

exports.verifyRZPPayment = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res
        .status(503)
        .json({ message: 'Online payments are not configured.' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;
    if (
      ![razorpay_order_id, razorpay_payment_id, razorpay_signature].every(
        (value) => typeof value === 'string' && value.length > 0,
      )
    ) {
      return res
        .status(400)
        .json({ message: 'Payment verification details are incomplete.' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    const expected = Buffer.from(expectedSignature, 'utf8');
    const received = Buffer.from(razorpay_signature, 'utf8');
    if (
      expected.length !== received.length ||
      !crypto.timingSafeEqual(expected, received)
    ) {
      return res.status(400).json({ message: 'Invalid payment signature.' });
    }

    const order = await Order.findOne({
      user: req.user._id,
      gatewayOrderId: razorpay_order_id,
      'paymentInfo.method': 'razorpay',
    });
    if (!order)
      return res.status(404).json({ message: 'Payment order not found.' });
    if (order.isPaid) {
      if (order.paymentInfo.id !== razorpay_payment_id) {
        return res
          .status(409)
          .json({ message: 'This order has already been paid.' });
      }
      return res.json({ success: true, order });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (
      payment.order_id !== razorpay_order_id ||
      payment.amount !== Math.round(order.totalPrice * 100) ||
      payment.currency !== 'INR' ||
      payment.status !== 'captured'
    ) {
      return res
        .status(400)
        .json({
          message: 'Payment does not match the order or is not captured.',
        });
    }

    let updatedOrder;
    await session.withTransaction(async () => {
      const currentOrder = await Order.findOne({
        _id: order._id,
        user: req.user._id,
      }).session(session);
      if (!currentOrder) throw createHttpError('Payment order not found.', 404);
      if (currentOrder.orderStatus === 'Cancelled') {
        throw createHttpError('This payment order has been cancelled.', 409);
      }
      if (currentOrder.isPaid) {
        if (currentOrder.paymentInfo.id !== razorpay_payment_id) {
          throw createHttpError('This order has already been paid.', 409);
        }
        updatedOrder = currentOrder;
        return;
      }

      await decrementInventory(currentOrder.orderItems, session);
      if (currentOrder.couponCode) {
        await redeemReservedCoupon(currentOrder.couponCode, session);
      }
      currentOrder.paymentInfo = {
        id: razorpay_payment_id,
        method: 'razorpay',
        status: 'paid',
      };
      currentOrder.isPaid = true;
      currentOrder.paidAt = new Date();
      await currentOrder.save({ session });
      await Cart.updateOne(
        { user: req.user._id },
        { $set: { items: [] } },
        { session },
      );
      updatedOrder = currentOrder;
    });

    res.json({ success: true, order: updatedOrder });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

exports.cancelRZPOrder = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { razorpay_order_id } = req.body;
    if (typeof razorpay_order_id !== 'string' || !razorpay_order_id) {
      return res
        .status(400)
        .json({ message: 'A Razorpay order ID is required.' });
    }

    let cancelled = false;
    await session.withTransaction(async () => {
      const order = await Order.findOne({
        user: req.user._id,
        gatewayOrderId: razorpay_order_id,
        'paymentInfo.method': 'razorpay',
        isPaid: false,
        orderStatus: 'Pending',
      }).session(session);
      if (!order) return;

      await releaseCouponReservation(order, session);
      order.orderStatus = 'Cancelled';
      await order.save({ session });
      cancelled = true;
    });
    res.json({ success: true, cancelled });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

exports.requestReturn = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Order ID is invalid.' });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (order.orderStatus !== 'Delivered' || !order.deliveredAt) {
      return res
        .status(409)
        .json({ message: 'Only delivered orders can be returned.' });
    }
    const now = new Date();
    if (!isWithinReturnWindow(order.deliveredAt, now)) {
      return res
        .status(400)
        .json({
          message: 'Return requests must be made within 7 days of delivery.',
        });
    }
    if (order.returnRequest) {
      return res
        .status(409)
        .json({
          message:
            'A return request has already been submitted for this order.',
        });
    }

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        user: req.user._id,
        orderStatus: 'Delivered',
        deliveredAt: {
          $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
          $lte: now,
        },
        returnRequest: { $exists: false },
      },
      {
        $set: {
          returnRequest: {
            status: 'Requested',
            reason: req.body.reason,
            requestedAt: now,
          },
        },
      },
      { new: true, runValidators: true },
    );
    if (!updatedOrder) {
      return res
        .status(409)
        .json({
          message:
            'A return request has already been submitted for this order.',
        });
    }
    res.status(201).json({ order: updatedOrder });
  } catch (error) {
    next(error);
  }
};

exports.getAdminReturns = async (req, res, next) => {
  try {
    const allowedStatuses = [
      'Requested',
      'Approved',
      'Rejected',
      'RefundProcessing',
      'Refunded',
      'ManualRefundCompleted',
    ];
    const status = req.query.status || 'Requested';
    if (!allowedStatuses.includes(status)) {
      return res
        .status(400)
        .json({ message: 'Return request status is invalid.' });
    }

    const orders = await Order.find({ 'returnRequest.status': status })
      .populate('user', 'name email')
      .sort({ 'returnRequest.requestedAt': -1 })
      .limit(100);
    res.json({ orders });
  } catch (error) {
    next(error);
  }
};

exports.reviewReturnRequest = async (req, res, next) => {
  try {
    const { decision, note } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Order ID is invalid.' });
    }
    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({ message: 'Choose approve or reject.' });
    }
    if (
      decision === 'reject' &&
      (typeof note !== 'string' || note.trim().length < 3)
    ) {
      return res
        .status(400)
        .json({ message: 'Add a reason before rejecting a return.' });
    }
    if (
      note !== undefined &&
      (typeof note !== 'string' || note.trim().length > 500)
    ) {
      return res
        .status(400)
        .json({ message: 'Review note must not exceed 500 characters.' });
    }

    const pendingOrder = await Order.findOne({
      _id: req.params.id,
      'returnRequest.status': 'Requested',
    });
    if (!pendingOrder) {
      return res
        .status(409)
        .json({ message: 'This return request is no longer awaiting review.' });
    }

    if (decision === 'reject' || pendingOrder.paymentInfo.method === 'cod') {
      const order = await Order.findOneAndUpdate(
        { _id: pendingOrder._id, 'returnRequest.status': 'Requested' },
        {
          $set: {
            'returnRequest.status':
              decision === 'approve' ? 'Approved' : 'Rejected',
            'returnRequest.reviewedAt': new Date(),
            'returnRequest.reviewedBy': req.user._id,
            'returnRequest.reviewNote': note?.trim() || '',
          },
        },
        { new: true, runValidators: true },
      );
      if (!order) {
        return res
          .status(409)
          .json({
            message: 'This return request is no longer awaiting review.',
          });
      }
      return res.json({ order });
    }

    if (
      pendingOrder.paymentInfo.method !== 'razorpay' ||
      !pendingOrder.isPaid ||
      !pendingOrder.paymentInfo.id ||
      !process.env.RAZORPAY_KEY_ID ||
      !process.env.RAZORPAY_KEY_SECRET
    ) {
      return res.status(503).json({
        message:
          'An online refund cannot be initiated. Check payment configuration and payment details before approving this return.',
      });
    }

    const claimedOrder = await Order.findOneAndUpdate(
      { _id: pendingOrder._id, 'returnRequest.status': 'Requested' },
      {
        $set: {
          'returnRequest.status': 'RefundProcessing',
          'returnRequest.reviewedAt': new Date(),
          'returnRequest.reviewedBy': req.user._id,
          'returnRequest.reviewNote': note?.trim() || '',
        },
      },
      { new: true, runValidators: true },
    );
    if (!claimedOrder) {
      return res
        .status(409)
        .json({ message: 'This return request is no longer awaiting review.' });
    }

    try {
      const razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      });
      const refund = await razorpay.payments.refund(
        claimedOrder.paymentInfo.id,
        {
          amount: Math.round(claimedOrder.totalPrice * 100),
          notes: {
            orderId: String(claimedOrder._id),
            reason: 'Approved customer return',
          },
        },
      );
      const expectedRefundAmount = Math.round(claimedOrder.totalPrice * 100);
      if (
        !refund?.id ||
        refund.payment_id !== claimedOrder.paymentInfo.id ||
        refund.amount !== expectedRefundAmount
      ) {
        return res.status(502).json({
          message:
            'The payment gateway returned an unexpected refund record. This request is held for manual reconciliation.',
        });
      }
      const refundProcessed = refund.status === 'processed';
      const refundedOrder = await Order.findOneAndUpdate(
        { _id: claimedOrder._id, 'returnRequest.status': 'RefundProcessing' },
        {
          $set: {
            'returnRequest.status': refundProcessed
              ? 'Refunded'
              : 'RefundProcessing',
            'returnRequest.refundId': refund.id,
            'returnRequest.refundInitiatedAt': new Date(),
            ...(refundProcessed
              ? {
                  'returnRequest.refundedAt': new Date(),
                  'paymentInfo.status': 'refunded',
                }
              : {}),
          },
        },
        { new: true, runValidators: true },
      );
      if (!refundedOrder) {
        return res.status(500).json({
          message:
            'Gateway refund was created, but the order status could not be updated. Reconcile this refund before taking further action.',
        });
      }
      return res.json({ order: refundedOrder });
    } catch (error) {
      return res.status(502).json({
        message:
          'Refund status could not be confirmed. The request is held for manual reconciliation; do not retry until the payment gateway is checked.',
      });
    }
  } catch (error) {
    next(error);
  }
};

exports.completeCodRefund = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Order ID is invalid.' });
    }
    if (
      req.body?.note !== undefined &&
      (typeof req.body.note !== 'string' || req.body.note.trim().length > 500)
    ) {
      return res
        .status(400)
        .json({
          message: 'Refund note must be text no longer than 500 characters.',
        });
    }
    const note = req.body?.note?.trim() || '';
    const order = await Order.findOneAndUpdate(
      {
        _id: req.params.id,
        'paymentInfo.method': 'cod',
        'returnRequest.status': 'Approved',
      },
      {
        $set: {
          'returnRequest.status': 'ManualRefundCompleted',
          'returnRequest.reviewedAt': new Date(),
          'returnRequest.reviewedBy': req.user._id,
          'returnRequest.reviewNote': note,
          'returnRequest.refundedAt': new Date(),
          'paymentInfo.status': 'refunded',
        },
      },
      { new: true, runValidators: true },
    );
    if (!order) {
      return res
        .status(409)
        .json({
          message:
            'Only an approved COD return can be marked as manually refunded.',
        });
    }
    res.json({ order });
  } catch (error) {
    next(error);
  }
};
