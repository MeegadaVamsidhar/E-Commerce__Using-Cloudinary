const express = require('express');
const {
  createAnswer,
  createQuestion,
  getQuestions,
} = require('../controllers/productQuestionController');
const { protect } = require('../middleware/auth');
const {
  validateAnswer,
  validateQuestion,
} = require('../middleware/validation');

const router = express.Router();

router.get('/:productGroupId', getQuestions);
router.post('/:productGroupId', protect, validateQuestion, createQuestion);
router.post(
  '/:productGroupId/:questionId/answers',
  protect,
  validateAnswer,
  createAnswer,
);

module.exports = router;
