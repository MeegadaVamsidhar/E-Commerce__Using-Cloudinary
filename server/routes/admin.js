const express = require('express');
const router = express.Router();
const {
  getAdminStats,
  getAdminProducts,
  createAdminProduct,
  updateAdminProduct,
  deleteAdminProduct,
  getAdminOrders,
  updateAdminOrder,
  getAdminUsers,
  getAdminRequests,
  approveAdminRequest,
  rejectAdminRequest,
  approveSeller,
  rejectSeller,
  approveProduct,
  rejectProduct,
  getPendingProducts,
  getPendingSellers,
  getNotifications,
  markNotificationSent,
  getInventoryStats,
  getSalesStats,
  getDeliveryStats,
  getCommissionStats,
} = require('../controllers/adminController');
const {
  getAdminReturns,
  reviewReturnRequest,
  completeCodRefund,
} = require('../controllers/orderController');
const {
  protect,
  authorize,
  authorizeMasterAdmin,
} = require('../middleware/auth');

router.use(protect, authorize('admin', 'sales_admin'));

router.get('/stats', getAdminStats);
router.get('/products', getAdminProducts);
router.post('/products', createAdminProduct);
router.put('/products/:id', updateAdminProduct);
router.delete('/products/:id', deleteAdminProduct);
router.get('/orders', getAdminOrders);
router.put('/orders/:id', updateAdminOrder);
router.get('/returns', getAdminReturns);
router.put('/returns/:id/review', reviewReturnRequest);
router.put('/returns/:id/complete-cod-refund', completeCodRefund);
router.get('/users', getAdminUsers);
router.get('/admin-requests', authorizeMasterAdmin, getAdminRequests);
router.put(
  '/admin-requests/:id/approve',
  authorizeMasterAdmin,
  approveAdminRequest,
);
router.put(
  '/admin-requests/:id/reject',
  authorizeMasterAdmin,
  rejectAdminRequest,
);
router.get('/sellers/pending', authorizeMasterAdmin, getPendingSellers);
router.put('/sellers/:id/approve', authorizeMasterAdmin, approveSeller);
router.put('/sellers/:id/reject', authorizeMasterAdmin, rejectSeller);
router.get('/products/pending', authorizeMasterAdmin, getPendingProducts);
router.put('/products/:id/approve', authorizeMasterAdmin, approveProduct);
router.put('/products/:id/reject', authorizeMasterAdmin, rejectProduct);
router.get('/notifications', authorizeMasterAdmin, getNotifications);
router.put(
  '/notifications/:id/sent',
  authorizeMasterAdmin,
  markNotificationSent,
);

router.get('/inventory', getInventoryStats);
router.get('/sales', getSalesStats);
router.get('/delivery', getDeliveryStats);
router.get('/commissions', authorizeMasterAdmin, getCommissionStats);

module.exports = router;
