const mongoose = require('mongoose');
const asyncHandler = require('express-async-handler');
const ProductAnswer = require('../models/ProductAnswer');
const Product = require('../models/Product');
const ProductGroup = require('../models/ProductGroup');
const ProductQuestion = require('../models/ProductQuestion');

const isStaff = (user) => ['admin', 'sales_admin'].includes(user.role);

const getQuestions = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.productGroupId)) {
    return res.status(400).json({ message: 'Product ID is invalid.' });
  }

  const productGroupExists = await ProductGroup.exists({
    _id: req.params.productGroupId,
  });
  if (!productGroupExists) {
    return res.status(404).json({ message: 'Product not found.' });
  }

  const parsedPage = Number.parseInt(req.query.page, 10);
  const parsedLimit = Number.parseInt(req.query.limit, 10);
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage > 0
      ? Math.min(parsedPage, 1000)
      : 1;
  const limit =
    Number.isSafeInteger(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, 50)
      : 20;
  const results = await ProductQuestion.find({
    productGroup: req.params.productGroupId,
  })
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit + 1)
    .lean();
  const hasMore = results.length > limit;
  const questions = results.slice(0, limit);
  const answers = questions.length
    ? await ProductAnswer.find({
        question: { $in: questions.map((question) => question._id) },
      })
        .sort({ createdAt: 1, _id: 1 })
        .lean()
    : [];
  const answersByQuestion = new Map();
  for (const answer of answers) {
    const key = answer.question.toString();
    const questionAnswers = answersByQuestion.get(key) || [];
    questionAnswers.push(answer);
    answersByQuestion.set(key, questionAnswers);
  }

  res.json({
    questions: questions.map((question) => ({
      ...question,
      answers: answersByQuestion.get(question._id.toString()) || [],
    })),
    page,
    hasMore,
  });
});

const createQuestion = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.productGroupId)) {
    return res.status(400).json({ message: 'Product ID is invalid.' });
  }

  const productGroupExists = await ProductGroup.exists({
    _id: req.params.productGroupId,
  });
  if (!productGroupExists) {
    return res.status(404).json({ message: 'Product not found.' });
  }

  const question = await ProductQuestion.create({
    productGroup: req.params.productGroupId,
    user: req.user._id,
    name: req.user.name,
    question: req.body.question,
  });
  res.status(201).json({ question: { ...question.toObject(), answers: [] } });
});

const createAnswer = asyncHandler(async (req, res) => {
  if (
    !mongoose.isValidObjectId(req.params.productGroupId) ||
    !mongoose.isValidObjectId(req.params.questionId)
  ) {
    return res
      .status(400)
      .json({ message: 'Product or question ID is invalid.' });
  }

  const question = await ProductQuestion.findOne({
    _id: req.params.questionId,
    productGroup: req.params.productGroupId,
  });
  if (!question) {
    return res
      .status(404)
      .json({ message: 'Question not found for this product.' });
  }

  const sellerListing =
    !isStaff(req.user) &&
    (await Product.exists({
      productGroup: req.params.productGroupId,
      seller: req.user._id,
      approvalStatus: 'approved',
    }));
  if (!isStaff(req.user) && !sellerListing) {
    return res
      .status(403)
      .json({
        message:
          'Only this product’s seller or store staff can answer questions.',
      });
  }

  const answer = await ProductAnswer.create({
    productGroup: req.params.productGroupId,
    question: question._id,
    user: req.user._id,
    name: req.user.name,
    answer: req.body.answer,
    isSellerAnswer: Boolean(sellerListing),
  });
  res.status(201).json({ answer });
});

module.exports = { getQuestions, createQuestion, createAnswer };
