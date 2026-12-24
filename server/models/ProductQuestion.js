const mongoose = require('mongoose');

const productQuestionSchema = new mongoose.Schema(
  {
    productGroup: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductGroup',
      required: true,
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    question: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

productQuestionSchema.index({ productGroup: 1, createdAt: -1 });

module.exports = mongoose.model('ProductQuestion', productQuestionSchema);
