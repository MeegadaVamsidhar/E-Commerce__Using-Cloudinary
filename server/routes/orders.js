const express = require('express');
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getOrder,
  createRZPOrder,
  verifyRZPPayment,
  cancelRZPOrder,
  requestReturn,
} = require('../controllers/orderController');
const { protect } = require('../middleware/auth');
const {
  validateOrder,
  validateReturnRequest,
} = require('../middleware/validation');

router.post('/', protect, validateOrder, createOrder);
router.get('/me', protect, getMyOrders);
router.post('/razorpay', protect, validateOrder, createRZPOrder);
router.post('/razorpay/verify', protect, verifyRZPPayment);
router.post('/razorpay/cancel', protect, cancelRZPOrder);
router.post('/:id/returns', protect, validateReturnRequest, requestReturn);
router.get('/:id', protect, getOrder);

module.exports = router;
