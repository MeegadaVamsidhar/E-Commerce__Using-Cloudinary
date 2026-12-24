const mongoose = require('mongoose');

const productAnswerSchema = new mongoose.Schema(
  {
    productGroup: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductGroup',
      required: true,
    },
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductQuestion',
      required: true,
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    answer: { type: String, required: true, trim: true, maxlength: 1200 },
    isSellerAnswer: { type: Boolean, default: false },
  },
  { timestamps: true },
);

productAnswerSchema.index({ question: 1, createdAt: 1 });

module.exports = mongoose.model('ProductAnswer', productAnswerSchema);
