const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const emailPath = require.resolve('../utils/sendEmail');
let messages = [];
let fail = false;
require.cache[emailPath] = {
  id: emailPath,
  filename: emailPath,
  loaded: true,
  exports: {
    isEmailConfigured: () => true,
    sendEmail: async (message) => {
      if (fail) throw new Error('mail down');
      messages.push(message);
    },
  },
};
const tokenPath = require.resolve('../utils/generateToken');
require.cache[tokenPath] = {
  id: tokenPath,
  filename: tokenPath,
  loaded: true,
  exports: () => 'token',
};
const { register } = require('../controllers/authController');
const { MASTER_ADMIN_EMAIL } = require('../config/authorization');
process.env.CLIENT_URL = 'https://example.test';
test('admin registration notifies the owner and tolerates mail failure', async (t) => {
  t.mock.method(User, 'exists', async () => false);
  t.mock.method(User, 'create', async (data) => ({
    ...data,
    _id: 'test-id',
    role: 'user',
    authVersion: 0,
  }));
  const body = {
    name: 'Test <Admin>',
    email: 'admin@example.test',
    password: 'password123',
    requestedRole: 'admin',
  };
  const response = {
    status(code) {
      this.code = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  await register({ body }, response, (error) => {
    throw error;
  });
  assert.equal(response.code, 201);
  assert.equal(response.body.user.adminRequestStatus, 'pending');
  assert.equal(messages.length, 1);
  assert.equal(messages[0].to, MASTER_ADMIN_EMAIL);
  assert.match(messages[0].html, /Test &lt;Admin&gt;/);
  assert.match(messages[0].html, /admin@example\.test/);
  assert.match(messages[0].html, /https:\/\/example\.test\/admin\/users/);
  fail = true;
  await register({ body }, response, (error) => {
    throw error;
  });
  assert.equal(response.code, 201);
  assert.equal(response.body.user.adminRequestStatus, 'pending');
  assert.equal(messages.length, 1);
  fail = false;
  body.requestedRole = 'user';
  await register({ body }, response, (error) => {
    throw error;
  });
  assert.equal(response.code, 201);
  assert.equal(response.body.user.adminRequestStatus, 'none');
  assert.equal(messages.length, 1);
});
