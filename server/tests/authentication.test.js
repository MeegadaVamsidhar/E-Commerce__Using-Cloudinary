process.env.JWT_SECRET = 'authentication-test-secret';

const assert = require('node:assert/strict');
const test = require('node:test');
const jwt = require('jsonwebtoken');
const { protect } = require('../middleware/auth');
const { register, login } = require('../controllers/authController');
const User = require('../models/User');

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

test('protected routes reject requests without a bearer token', async () => {
  const result = await runHandler(protect, { headers: {} });

  assert.equal(result.statusCode, 401);
  assert.equal(result.nextError, null);
});

test('protected routes reject expired bearer tokens', async () => {
  const token = jwt.sign(
    { id: '507f1f77bcf86cd799439011' },
    process.env.JWT_SECRET,
    {
      expiresIn: -1,
    },
  );
  const result = await runHandler(protect, {
    headers: { authorization: `Bearer ${token}` },
  });

  assert.equal(result.statusCode, 401);
  assert.equal(result.nextError, null);
});

test('password reset invalidates existing token versions', async () => {
  const originalFindById = User.findById;
  const token = jwt.sign(
    { id: '507f1f77bcf86cd799439011', ver: 0 },
    process.env.JWT_SECRET,
  );
  try {
    User.findById = () => ({
      select: async () => ({ authVersion: 1 }),
    });
    const result = await runHandler(protect, {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(result.statusCode, 401);
    assert.match(result.body.message, /invalidated/);
    assert.equal(result.nextError, null);
  } finally {
    User.findById = originalFindById;
  }
});

test('registration validates input before querying MongoDB', async () => {
  const result = await runHandler(register, {
    body: { name: 'A', email: 'not-an-email', password: 'short' },
  });

  assert.equal(result.statusCode, 400);
  assert.match(result.body.message, /Name must be between/);
  assert.equal(result.nextError, null);
});

test('login requires both email and password', async () => {
  const result = await runHandler(login, {
    body: { email: 'shopper@example.test' },
  });

  assert.equal(result.statusCode, 400);
  assert.match(result.body.message, /email and password/);
  assert.equal(result.nextError, null);
});
