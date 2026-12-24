const express = require('express');
const router = express.Router();
const {
  protect,
  authorize,
  authorizeMasterAdmin,
} = require('../middleware/auth');
const {
  uploadImage,
  uploadVideo,
  listProductMedia,
  uploadSingleImage,
  uploadMultipleImages,
  uploadVideoFile,
  uploadAvatar,
  deleteFile,
} = require('../controllers/uploadController');

// Product media is available to staff and approved sellers.
router.post(
  '/',
  protect,
  authorize('admin', 'sales_admin', 'seller'),
  uploadImage.single('image'),
  uploadSingleImage,
);

router.post(
  '/multiple',
  protect,
  authorize('admin', 'sales_admin', 'seller'),
  uploadImage.array('images', 5),
  uploadMultipleImages,
);

// Browse existing Cloudinary product images
router.get(
  '/assets',
  protect,
  authorize('admin', 'sales_admin', 'seller'),
  listProductMedia,
);

router.post(
  '/video',
  protect,
  authorize('admin', 'sales_admin', 'seller'),
  uploadVideo.single('video'),
  uploadVideoFile,
);

// Avatar upload — any authenticated user
router.post('/avatar', protect, uploadImage.single('avatar'), uploadAvatar);

// Delete file — admin only
router.delete('/:public_id', protect, authorizeMasterAdmin, deleteFile);

module.exports = router;
