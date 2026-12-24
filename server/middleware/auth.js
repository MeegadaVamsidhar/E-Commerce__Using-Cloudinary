const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isMasterAdmin } = require('../config/authorization');

exports.protect = async (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Not authorized. Please sign in.' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError
    ) {
      return res
        .status(401)
        .json({
          message: 'Your session is invalid or expired. Please sign in again.',
        });
    }
    return next(error);
  }

  try {
    const user = await User.findById(decoded.id).select(
      '-password -googleId -passwordResetTokenHash -passwordResetExpiresAt -emailOtpHash -emailOtpPurpose -emailOtpExpiresAt -emailOtpAttempts',
    );
    if (!user) {
      return res
        .status(401)
        .json({
          message: 'Your account no longer exists. Please sign in again.',
        });
    }
    if ((decoded.ver || 0) !== (user.authVersion || 0)) {
      return res
        .status(401)
        .json({
          message: 'Your session has been invalidated. Please sign in again.',
        });
    }
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Resource forbidden' });
    }
    next();
  };
};

exports.authorizeMasterAdmin = (req, res, next) => {
  if (!isMasterAdmin(req.user) || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Master admin approval required' });
  }
  return next();
};
