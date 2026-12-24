const Cart = require('../models/Cart');
const Coupon = require('../models/Coupon');
const Product = require('../models/Product');
const {
  isCouponAvailable,
  calculateCouponDiscount,
} = require('../utils/coupons');

exports.validateCoupon = async (req, res, next) => {
  try {
    const code =
      typeof req.body.code === 'string'
        ? req.body.code.trim().toUpperCase()
        : '';
    if (!code) return res.status(400).json({ message: 'Enter a coupon code.' });

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart || cart.items.length === 0) {
      return res
        .status(400)
        .json({
          message: 'Add products to your cart before applying a coupon.',
        });
    }

    const products = await Promise.all(
      cart.items.map((item) =>
        Product.findOne({
          _id: item.product,
          approvalStatus: 'approved',
        }).select('price stock'),
      ),
    );
    if (
      products.some(
        (product, index) =>
          !product || cart.items[index].quantity > product.stock,
      )
    ) {
      return res
        .status(409)
        .json({
          message: 'Your cart contains an unavailable item or quantity.',
        });
    }
    const subtotal = products.reduce(
      (sum, product, index) => sum + product.price * cart.items[index].quantity,
      0,
    );

    const coupon = await Coupon.findOne({ code });
    if (!isCouponAvailable(coupon)) {
      return res
        .status(404)
        .json({ message: 'This coupon is invalid, expired, or unavailable.' });
    }
    if (subtotal < coupon.minimumOrderAmount) {
      return res.status(400).json({
        message: `This coupon requires a minimum order of ₹${coupon.minimumOrderAmount}.`,
      });
    }

    res.json({
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
      },
      discountAmount: calculateCouponDiscount(coupon, subtotal),
      subtotal,
    });
  } catch (error) {
    next(error);
  }
};
