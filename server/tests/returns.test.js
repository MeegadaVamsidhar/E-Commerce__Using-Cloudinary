const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isWithinReturnWindow,
  RETURN_WINDOW_DAYS,
} = require('../utils/returns');
const { validateReturnRequest } = require('../middleware/validation');
const Order = require('../models/Order');
const {
  requestReturn,
  reviewReturnRequest,
  completeCodRefund,
} = require('../controllers/orderController');

function runValidation(body) {
  const result = { statusCode: 200, nextCalled: false };
  const req = { body };
  const res = {
    status(statusCode) {
      result.statusCode = statusCode;
      return this;
    },
    json() {
      return this;
    },
  };
  validateReturnRequest(req, res, () => {
    result.nextCalled = true;
  });
  return { ...result, body: req.body };
}

test('return window includes delivery time through day seven, but not earlier or later dates', () => {
  const deliveredAt = new Date('2026-01-01T12:00:00.000Z');
  const windowEnd = new Date(
    deliveredAt.getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  );
  assert.equal(isWithinReturnWindow(deliveredAt, deliveredAt), true);
  assert.equal(isWithinReturnWindow(deliveredAt, windowEnd), true);
  assert.equal(
    isWithinReturnWindow(deliveredAt, new Date(windowEnd.getTime() + 1)),
    false,
  );
  assert.equal(
    isWithinReturnWindow(deliveredAt, new Date(deliveredAt.getTime() - 1)),
    false,
  );
  assert.equal(isWithinReturnWindow(null, windowEnd), false);
});

test('return reason validation trims valid text and rejects short or oversized reasons', () => {
  const valid = runValidation({ reason: '  Item arrived damaged  ' });
  assert.equal(valid.nextCalled, true);
  assert.equal(valid.body.reason, 'Item arrived damaged');

  const tooShort = runValidation({ reason: 'No' });
  assert.equal(tooShort.statusCode, 400);
  assert.equal(tooShort.nextCalled, false);

  const tooLong = runValidation({ reason: 'x'.repeat(501) });
  assert.equal(tooLong.statusCode, 400);
  assert.equal(tooLong.nextCalled, false);
});

test('return creation atomically restricts the request to its customer and seven-day delivered window', async () => {
  const originalFindOne = Order.findOne;
  const originalFindOneAndUpdate = Order.findOneAndUpdate;
  const orderId = '507f1f77bcf86cd799439011';
  const userId = '507f1f77bcf86cd799439012';
  const deliveredAt = new Date();
  let updateFilter;
  const response = {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    Order.findOne = async (filter) => {
      assert.deepEqual(filter, { _id: orderId, user: userId });
      return { _id: orderId, orderStatus: 'Delivered', deliveredAt };
    };
    Order.findOneAndUpdate = async (filter, update) => {
      updateFilter = filter;
      assert.equal(update.$set.returnRequest.status, 'Requested');
      return { _id: orderId, returnRequest: update.$set.returnRequest };
    };

    await requestReturn(
      {
        params: { id: orderId },
        user: { _id: userId },
        body: { reason: 'Item arrived damaged' },
      },
      response,
      (error) => {
        throw error;
      },
    );

    assert.equal(response.statusCode, 201);
    assert.equal(updateFilter.user, userId);
    assert.equal(updateFilter.orderStatus, 'Delivered');
    assert.equal(updateFilter.returnRequest.$exists, false);
    assert.ok(updateFilter.deliveredAt.$gte instanceof Date);
    assert.ok(updateFilter.deliveredAt.$lte instanceof Date);
  } finally {
    Order.findOne = originalFindOne;
    Order.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test('COD approval leaves refund handling manual and completion requires an approved COD return', async () => {
  const originalFindOne = Order.findOne;
  const originalFindOneAndUpdate = Order.findOneAndUpdate;
  const orderId = '507f1f77bcf86cd799439011';
  const userId = '507f1f77bcf86cd799439012';
  const updates = [];
  const response = {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    Order.findOne = async () => ({
      _id: orderId,
      paymentInfo: { method: 'cod' },
    });
    Order.findOneAndUpdate = async (filter, update) => {
      updates.push({ filter, update });
      return {
        _id: orderId,
        returnRequest: update.$set.returnRequest || {
          status: update.$set['returnRequest.status'],
        },
      };
    };

    await reviewReturnRequest(
      {
        params: { id: orderId },
        user: { _id: userId },
        body: { decision: 'approve' },
      },
      response,
      (error) => {
        throw error;
      },
    );
    assert.equal(response.body.order.returnRequest.status, 'Approved');

    await completeCodRefund(
      {
        params: { id: orderId },
        user: { _id: userId },
        body: { note: 'Refund sent manually.' },
      },
      response,
      (error) => {
        throw error;
      },
    );
    assert.equal(updates[1].filter['paymentInfo.method'], 'cod');
    assert.equal(updates[1].filter['returnRequest.status'], 'Approved');
    assert.equal(
      response.body.order.returnRequest.status,
      'ManualRefundCompleted',
    );
  } finally {
    Order.findOne = originalFindOne;
    Order.findOneAndUpdate = originalFindOneAndUpdate;
  }
});
