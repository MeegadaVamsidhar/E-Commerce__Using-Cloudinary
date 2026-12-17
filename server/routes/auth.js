const express = require('express');
const router = express.Router();
const {
  register,
  login,
  startEmailOtp,
  verifyEmailOtp,
  verifyEmailMfa,
  startEmailMfaUpdate,
  confirmEmailMfaUpdate,
  requestPasswordReset,
  resetPassword,
  googleLogin,
  getProfile,
  updateProfile,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validateProfileUpdate } = require('../middleware/validation');

router.post('/register', register);
router.post('/login', login);
router.post('/email-otp/start', startEmailOtp);
router.post('/email-otp/verify', verifyEmailOtp);
router.post('/mfa/email/verify', verifyEmailMfa);
router.post('/mfa/email/settings/start', protect, startEmailMfaUpdate);
router.post('/mfa/email/settings/verify', protect, confirmEmailMfaUpdate);
router.post('/password/forgot', requestPasswordReset);
router.post('/password/reset', resetPassword);
router.post('/google', googleLogin);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, validateProfileUpdate, updateProfile);

module.exports = router;
