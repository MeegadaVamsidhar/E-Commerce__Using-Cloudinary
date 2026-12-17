process.env.MASTER_ADMIN_EMAIL = 'owner@example.test';

const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const { authorize, authorizeMasterAdmin } = require('../middleware/auth');

function runMiddleware(middleware, user) {
  const result = { statusCode: 200, nextCalled: false };
  const response = {
    status(statusCode) {
      result.statusCode = statusCode;
      return this;
    },
    json() {
      return this;
    },
  };

  middleware({ user }, response, () => {
    result.nextCalled = true;
  });
  return result;
}

test('sales admin is an explicit persisted role', () => {
  assert.ok(User.schema.path('role').enumValues.includes('sales_admin'));
});

test('staff access includes sales admins but owner tools remain owner-only', () => {
  const staffGate = authorize('admin', 'sales_admin');
  const salesAdmin = { role: 'sales_admin', email: 'staff@example.test' };
  const owner = { role: 'admin', email: 'owner@example.test' };

  assert.deepEqual(runMiddleware(staffGate, salesAdmin), {
    statusCode: 200,
    nextCalled: true,
  });
  assert.deepEqual(runMiddleware(authorizeMasterAdmin, salesAdmin), {
    statusCode: 403,
    nextCalled: false,
  });
  assert.deepEqual(runMiddleware(authorizeMasterAdmin, owner), {
    statusCode: 200,
    nextCalled: true,
  });
});
