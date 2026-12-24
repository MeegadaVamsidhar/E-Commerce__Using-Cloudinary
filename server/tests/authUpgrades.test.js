process.env.JWT_SECRET = 'auth-upgrades-test-secret';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const User = require('../models/User');
const {
  googleLogin,
  resetPassword,
  verifyEmailOtp,
} = require('../controllers/authController');

async function runHandler(handler, request) {
  const result = { statusCode: 200, body: null, nextError: null };
  const response = {
    status(statusCode) {
      result.statusCode = statusCode;
      return this;
    },
    json(body) {
      result.body = body;
      return this;
    },
  };
  await handler(request, response, (error) => {
    result.nextError = error || null;
  });
  return result;
}

test('password reset consumes its one-time token and increments the session version', async () => {
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  const rawToken = 'a'.repeat(64);
  let saved = false;
  const user = {
    _id: '507f1f77bcf86cd799439011',
    authVersion: 0,
    save: async () => {
      saved = true;
    },
  };

  try {
    User.findOneAndUpdate = async (filter, update) => {
      assert.equal(
        filter.passwordResetTokenHash,
        require('node:crypto')
          .createHash('sha256')
          .update(rawToken)
          .digest('hex'),
      );
      assert.ok(filter.passwordResetExpiresAt.$gt instanceof Date);
      assert.equal(update.$unset.passwordResetTokenHash, 1);
      assert.equal(update.$unset.passwordResetExpiresAt, 1);
      return user;
    };

    const result = await runHandler(resetPassword, {
      body: { token: rawToken, newPassword: 'a-valid-password' },
    });
    assert.equal(result.statusCode, 200);
    assert.equal(user.authVersion, 1);
    assert.equal(user.password, 'a-valid-password');
    assert.equal(saved, true);
    assert.equal(result.nextError, null);
  } finally {
    User.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('Google login returns a configuration error without attempting token verification', async () => {
  const originalClientId = process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_ID;
  try {
    const result = await runHandler(googleLogin, {
      body: { credential: 'ignored' },
    });
    assert.equal(result.statusCode, 503);
    assert.match(result.body.message, /not configured/);
    assert.equal(result.nextError, null);
  } finally {
    if (originalClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = originalClientId;
  }
});

test('email sign-in consumes a matching one-time code and returns a versioned session', async () => {
  const originalFindOne = User.findOne;
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  const code = '004219';
  const user = {
    _id: '507f1f77bcf86cd799439011',
    name: 'Shopper',
    email: 'shopper@example.test',
    role: 'user',
    authVersion: 2,
    emailOtpHash: crypto
      .createHmac('sha256', process.env.JWT_SECRET)
      .update(code)
      .digest('hex'),
    emailOtpPurpose: 'signin',
    emailOtpExpiresAt: new Date(Date.now() + 60_000),
    emailOtpAttempts: 0,
  };
  let consumed = false;

  try {
    User.findOne = async (filter) => {
      assert.equal(filter.email, user.email);
      assert.equal(filter.emailOtpPurpose, 'signin');
      return user;
    };
    User.findOneAndUpdate = async (filter, update) => {
      assert.equal(filter.emailOtpHash, user.emailOtpHash);
      assert.equal(update.$unset.emailOtpHash, 1);
      consumed = true;
      return user;
    };

    const result = await runHandler(verifyEmailOtp, {
      body: { email: user.email, code },
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.body.user.email, user.email);
    assert.equal(consumed, true);
    assert.equal(result.nextError, null);
  } finally {
    User.findOne = originalFindOne;
    User.findOneAndUpdate = originalFindOneAndUpdate;
  }
});
