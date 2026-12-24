const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const {
  isMasterAdmin,
  MASTER_ADMIN_EMAIL,
} = require('../config/authorization');
const { isEmailConfigured, sendEmail } = require('../utils/sendEmail');

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;
const EMAIL_CODE_TTL_MS = 10 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const MAX_EMAIL_CODE_ATTEMPTS = 5;

function hashEmailCode(code) {
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(code)
    .digest('hex');
}

function isValidEmail(email) {
  return (
    typeof email === 'string' &&
    email.length <= 320 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function isValidPassword(password) {
  return (
    typeof password === 'string' &&
    password.length >= PASSWORD_MIN_LENGTH &&
    Buffer.byteLength(password, 'utf8') <= PASSWORD_MAX_BYTES
  );
}

function emailCodeHtml(code, purpose) {
  const titles = {
    signin: 'Sign-in code',
    mfa: 'Sign-in verification code',
    enable_mfa: 'Enable email MFA',
    disable_mfa: 'Disable email MFA',
  };
  return `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto">
      <h2>${titles[purpose]}</h2>
      <p>Use this one-time code to continue. It expires in 10 minutes.</p>
      <p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p>
      <p>If you did not request this, you can ignore this message.</p>
    </div>
  `;
}

async function issueEmailCode(user, purpose) {
  if (!isEmailConfigured()) {
    const error = new Error('Email delivery is not configured.');
    error.statusCode = 503;
    error.code = 'EMAIL_NOT_CONFIGURED';
    throw error;
  }

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  user.emailOtpHash = hashEmailCode(code);
  user.emailOtpPurpose = purpose;
  user.emailOtpExpiresAt = new Date(Date.now() + EMAIL_CODE_TTL_MS);
  user.emailOtpAttempts = 0;
  await user.save();

  try {
    await sendEmail({
      to: user.email,
      subject: emailCodeSubject(purpose),
      html: emailCodeHtml(code, purpose),
    });
  } catch (error) {
    error.statusCode = 503;
    error.code = 'EMAIL_DELIVERY_FAILED';
    throw error;
  }
}

function emailCodeSubject(purpose) {
  if (purpose === 'signin') return 'Your ShopNova sign-in code';
  if (purpose === 'mfa') return 'Your ShopNova verification code';
  return purpose === 'enable_mfa'
    ? 'Confirm ShopNova email MFA'
    : 'Confirm ShopNova email MFA change';
}

async function consumeEmailCode(filter, code, purpose) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return { error: 'Enter the 6-digit verification code.' };
  }

  const now = new Date();
  const user = await User.findOne({
    ...filter,
    emailOtpPurpose: purpose,
    emailOtpExpiresAt: { $gt: now },
    emailOtpAttempts: { $lt: MAX_EMAIL_CODE_ATTEMPTS },
    emailOtpHash: { $exists: true },
  });
  if (!user) return { error: 'The verification code is invalid or expired.' };

  const expectedHash = hashEmailCode(code);
  const expected = Buffer.from(expectedHash, 'hex');
  const stored = Buffer.from(user.emailOtpHash, 'hex');
  if (
    expected.length !== stored.length ||
    !crypto.timingSafeEqual(expected, stored)
  ) {
    await User.updateOne(
      {
        _id: user._id,
        emailOtpHash: user.emailOtpHash,
        emailOtpAttempts: { $lt: MAX_EMAIL_CODE_ATTEMPTS },
      },
      { $inc: { emailOtpAttempts: 1 } },
    );
    return { error: 'The verification code is invalid or expired.' };
  }

  const consumedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      emailOtpPurpose: purpose,
      emailOtpHash: user.emailOtpHash,
      emailOtpExpiresAt: { $gt: now },
      emailOtpAttempts: { $lt: MAX_EMAIL_CODE_ATTEMPTS },
    },
    {
      $unset: {
        emailOtpHash: 1,
        emailOtpPurpose: 1,
        emailOtpExpiresAt: 1,
        emailOtpAttempts: 1,
      },
    },
    { new: true },
  );
  return consumedUser
    ? { user: consumedUser }
    : { error: 'The verification code is invalid or expired.' };
}

async function respondWithSession(user, res) {
  if (user.emailMfaEnabled) {
    try {
      await issueEmailCode(user, 'mfa');
    } catch (error) {
      if (
        !['EMAIL_NOT_CONFIGURED', 'EMAIL_DELIVERY_FAILED'].includes(error.code)
      ) {
        throw error;
      }
      console.error('Email MFA code delivery failed.', error.code);
      return res.status(503).json({
        message:
          'A verification code could not be sent. Check email configuration and try again.',
      });
    }
    return res.json({ mfaRequired: true, email: user.email });
  }

  return res.json({
    token: generateToken(user._id, user.authVersion),
    user: formatUserResponse(user),
  });
}

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar,
  isSeller: user.isSeller,
  sellerInfo: user.sellerInfo,
  adminRequestStatus: user.adminRequestStatus,
  emailMfaEnabled: Boolean(user.emailMfaEnabled),
  isMasterAdmin: isMasterAdmin(user),
});

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, requestedRole = 'user' } = req.body;
    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      name.trim().length > 80
    ) {
      return res
        .status(400)
        .json({ message: 'Name must be between 2 and 80 characters.' });
    }
    if (
      !normalizedEmail ||
      normalizedEmail.length > 320 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({
        message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
      });
    }
    if (!['user', 'admin'].includes(requestedRole)) {
      return res
        .status(400)
        .json({ message: 'Requested account type is invalid.' });
    }

    const existingUser = await User.exists({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists. Try signing in.',
      });
    }

    const adminRequestStatus = requestedRole === 'admin' ? 'pending' : 'none';
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      adminRequestStatus,
      adminRequestedAt:
        adminRequestStatus === 'pending' ? new Date() : undefined,
    });
    if (adminRequestStatus === 'pending') {
      try {
        const htmlEntities = {
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        };
        const escapeHtml = (value) =>
          String(value).replace(/[&<>"']/g, (char) => htmlEntities[char]);
        const clientUrl = process.env.CLIENT_URL?.split(',')[0].trim();
        const reviewUrl = clientUrl
          ? new URL('/admin/users', clientUrl).toString()
          : '';
        const html = [
          '<p>A sales admin access request is pending.</p>',
          `<p>Name: ${escapeHtml(user.name)}</p>`,
          `<p>Email: ${escapeHtml(user.email)}</p>`,
          reviewUrl
            ? `<p><a href="${escapeHtml(reviewUrl)}">Review requests</a></p>`
            : '',
        ].join('');
        await sendEmail({
          to: MASTER_ADMIN_EMAIL,
          subject: 'Sales admin access request',
          html,
        });
      } catch (error) {
        console.error('Sales admin request email failed:', error.message);
      }
    }
    return res.status(201).json({
      token: generateToken(user._id, user.authVersion),
      user: formatUserResponse(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'An account with this email already exists. Try signing in.',
      });
    }
    return next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!normalizedEmail || typeof password !== 'string' || !password) {
      return res
        .status(400)
        .json({ message: 'Enter your email and password.' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.password || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    return await respondWithSession(user, res);
  } catch (error) {
    return next(error);
  }
};

exports.startEmailOtp = async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (!isEmailConfigured()) {
      return res
        .status(503)
        .json({ message: 'Email sign-in is not configured.' });
    }

    const user = await User.findOne({ email });
    if (user) {
      try {
        await issueEmailCode(user, 'signin');
      } catch (error) {
        if (
          !['EMAIL_NOT_CONFIGURED', 'EMAIL_DELIVERY_FAILED'].includes(
            error.code,
          )
        ) {
          return next(error);
        }
        console.error('Email sign-in code delivery failed.', error.code);
        return res
          .status(503)
          .json({ message: 'Email sign-in is temporarily unavailable.' });
      }
    }
    return res.json({
      message:
        'If an account exists for this email, a sign-in code has been sent.',
    });
  } catch (error) {
    return next(error);
  }
};

exports.verifyEmailOtp = async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    const result = await consumeEmailCode({ email }, req.body?.code, 'signin');
    if (!result.user) return res.status(401).json({ message: result.error });

    const user = result.user;
    return res.json({
      token: generateToken(user._id, user.authVersion),
      user: formatUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
};

exports.verifyEmailMfa = async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    const result = await consumeEmailCode(
      { email, emailMfaEnabled: true },
      req.body?.code,
      'mfa',
    );
    if (!result.user) return res.status(401).json({ message: result.error });

    const user = result.user;
    return res.json({
      token: generateToken(user._id, user.authVersion),
      user: formatUserResponse(user),
    });
  } catch (error) {
    return next(error);
  }
};

exports.startEmailMfaUpdate = async (req, res, next) => {
  try {
    const { enabled } = req.body || {};
    if (typeof enabled !== 'boolean') {
      return res
        .status(400)
        .json({ message: 'Choose whether email MFA should be enabled.' });
    }
    if (enabled === Boolean(req.user.emailMfaEnabled)) {
      return res
        .status(409)
        .json({
          message: `Email MFA is already ${enabled ? 'enabled' : 'disabled'}.`,
        });
    }

    const purpose = enabled ? 'enable_mfa' : 'disable_mfa';
    await issueEmailCode(req.user, purpose);
    res.json({ message: `A verification code was sent to ${req.user.email}.` });
  } catch (error) {
    if (error.code === 'EMAIL_NOT_CONFIGURED') {
      return res.status(503).json({ message: 'Email MFA is not configured.' });
    }
    if (error.code === 'EMAIL_DELIVERY_FAILED') {
      console.error('Email MFA setup code delivery failed.', error.code);
      return res
        .status(503)
        .json({
          message: 'A verification code could not be sent. Try again later.',
        });
    }
    return next(error);
  }
};

exports.confirmEmailMfaUpdate = async (req, res, next) => {
  try {
    const { enabled, code } = req.body || {};
    if (typeof enabled !== 'boolean') {
      return res
        .status(400)
        .json({ message: 'Choose whether email MFA should be enabled.' });
    }
    const purpose = enabled ? 'enable_mfa' : 'disable_mfa';
    const result = await consumeEmailCode({ _id: req.user._id }, code, purpose);
    if (!result.user) return res.status(401).json({ message: result.error });

    result.user.emailMfaEnabled = enabled;
    const updatedUser = await result.user.save();
    return res.json({ user: formatUserResponse(updatedUser) });
  } catch (error) {
    return next(error);
  }
};

exports.requestPasswordReset = async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (!isEmailConfigured() || !process.env.CLIENT_URL) {
      return res
        .status(503)
        .json({ message: 'Password recovery email is not configured.' });
    }

    const user = await User.findOne({
      email,
      password: { $exists: true, $ne: null },
    });
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
      await user.save();

      try {
        const clientUrl = process.env.CLIENT_URL.split(',')[0].trim();
        const resetUrl = new URL(
          'reset-password',
          `${clientUrl.replace(/\/+$/, '')}/`,
        );
        resetUrl.searchParams.set('token', token);
        const safeUrl = resetUrl.toString().replace(/&/g, '&amp;');
        await sendEmail({
          to: user.email,
          subject: 'Reset your ShopNova password',
          html: `<div style="font-family:Arial,sans-serif"><h2>Password reset</h2><p>This link expires in 30 minutes and can only be used once.</p><p><a href="${safeUrl}">Reset your password</a></p></div>`,
        });
      } catch (error) {
        await User.updateOne(
          { _id: user._id, passwordResetTokenHash: tokenHash },
          { $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } },
        );
        console.error(
          'Password reset email delivery failed.',
          error.code || 'EMAIL_DELIVERY_ERROR',
        );
        return res
          .status(503)
          .json({
            message:
              'Password recovery email could not be sent. Try again later.',
          });
      }
    }
    return res.json({
      message:
        'If an account exists for this email, password reset instructions have been sent.',
    });
  } catch (error) {
    return next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body || {};
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) {
      return res
        .status(400)
        .json({ message: 'Password reset token is invalid or expired.' });
    }
    if (!isValidPassword(newPassword)) {
      return res
        .status(400)
        .json({
          message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
        });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOneAndUpdate(
      {
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      },
      { $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } },
      { new: true },
    );
    if (!user)
      return res
        .status(400)
        .json({ message: 'Password reset token is invalid or expired.' });

    user.password = newPassword;
    user.authVersion = (user.authVersion || 0) + 1;
    await user.save();
    return res.json({
      message: 'Password reset successfully. You can now sign in.',
    });
  } catch (error) {
    return next(error);
  }
};

exports.googleLogin = async (req, res, next) => {
  try {
    const { credential } = req.body || {};
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res
        .status(503)
        .json({ message: 'Google sign-in is not configured.' });
    }
    if (typeof credential !== 'string' || credential.length > 10000) {
      return res
        .status(400)
        .json({ message: 'A valid Google credential is required.' });
    }

    let payload;
    try {
      const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch (error) {
      if (
        ['ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT'].includes(
          error.code,
        )
      ) {
        return res
          .status(503)
          .json({
            message: 'Google sign-in verification is temporarily unavailable.',
          });
      }
      return res
        .status(401)
        .json({ message: 'Google sign-in could not verify your account.' });
    }
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      return res
        .status(401)
        .json({ message: 'Google must provide a verified email address.' });
    }

    const email = payload.email.trim().toLowerCase();
    let user = await User.findOne({ googleId: payload.sub });
    if (!user) {
      user = await User.findOne({ email });
      if (user?.googleId && user.googleId !== payload.sub) {
        return res
          .status(409)
          .json({
            message: 'This email is already linked to another Google account.',
          });
      }
      if (!user) {
        const name = String(payload.name || email.split('@')[0])
          .trim()
          .slice(0, 80);
        user = new User({
          name: name || email.split('@')[0],
          email,
          googleId: payload.sub,
        });
      } else {
        user.googleId = payload.sub;
      }
      await user.save();
    }

    return await respondWithSession(user, res);
  } catch (error) {
    return next(error);
  }
};

exports.getProfile = async (req, res, next) => {
  try {
    res.json({ user: formatUserResponse(req.user) });
  } catch (error) {
    next(error);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const { name, avatar, currentPassword, newPassword } = req.body;

    if (name !== undefined) user.name = name;
    if (avatar !== undefined) user.avatar = avatar;
    if (newPassword !== undefined) {
      if (
        user.password &&
        !(await user.comparePassword(currentPassword || ''))
      ) {
        return res
          .status(401)
          .json({ message: 'Current password is incorrect.' });
      }
      user.password = newPassword;
    }

    const updatedUser = await user.save();

    res.json({
      user: formatUserResponse(updatedUser),
    });
  } catch (error) {
    next(error);
  }
};
