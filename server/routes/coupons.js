const express = require('express');
const { protect } = require('../middleware/auth');
const { validateCoupon } = require('../controllers/couponController');

const router = express.Router();
router.post('/validate', protect, validateCoupon);

module.exports = router;
