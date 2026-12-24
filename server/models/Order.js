const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, default: '' },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
);

const shippingAddressSchema = new mongoose.Schema(
  {
    recipientName: { type: String, trim: true },
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    zip: { type: String, required: true },
    country: { type: String, required: true },
    phone: { type: String, required: true },
  },
  { _id: false },
);

const paymentInfoSchema = new mongoose.Schema(
  {
    id: String,
    status: { type: String, required: true },
    method: { type: String, required: true },
  },
  { _id: false },
);

const returnRequestSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
      enum: [
        'Requested',
        'Approved',
        'Rejected',
        'RefundProcessing',
        'Refunded',
        'ManualRefundCompleted',
      ],
    },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    requestedAt: { type: Date, required: true },
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewNote: { type: String, trim: true, maxlength: 500 },
    refundId: String,
    refundInitiatedAt: Date,
    refundedAt: Date,
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    orderItems: [orderItemSchema],
    shippingAddress: shippingAddressSchema,
    paymentInfo: paymentInfoSchema,
    gatewayOrderId: { type: String, sparse: true, unique: true },
    couponCode: { type: String, trim: true, uppercase: true },
    discountAmount: { type: Number, min: 0, default: 0 },
    reservationExpiresAt: Date,
    paidAt: Date,
    itemsPrice: { type: Number, required: true, default: 0 },
    taxPrice: { type: Number, required: true, default: 0 },
    shippingPrice: { type: Number, required: true, default: 0 },
    totalPrice: { type: Number, required: true, default: 0 },
    orderStatus: {
      type: String,
      required: true,
      default: 'Pending',
      enum: ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
    },
    isPaid: { type: Boolean, required: true, default: false },
    deliveredAt: Date,
    returnRequest: returnRequestSchema,
  },
  { timestamps: true },
);

orderSchema.index({ user: 1 });
orderSchema.index({ orderStatus: 1 });
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index(
  { 'returnRequest.status': 1, 'returnRequest.requestedAt': -1 },
  { partialFilterExpression: { 'returnRequest.status': { $exists: true } } },
);

module.exports = mongoose.model('Order', orderSchema);
