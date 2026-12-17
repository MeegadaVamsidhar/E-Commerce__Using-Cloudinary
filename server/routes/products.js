const express = require('express');
const router = express.Router();
const {
  getProducts,
  getProduct,
  getRecommendations,
  addReview,
  getCategories,
  getCloudinaryProductImages,
} = require('../controllers/productController');
const { protect } = require('../middleware/auth');
const { validateReview } = require('../middleware/validation');

router.get('/', getProducts);
router.get('/categories', getCategories);
router.get('/cloudinary-assets', getCloudinaryProductImages);
router.get('/:id/recommendations', getRecommendations);
router.get('/:id', getProduct);
router.post('/:id/reviews', protect, validateReview, addReview);

module.exports = router;
