const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateTotals } = require('../utils/orderPricing');

test('calculates tax and shipping at the free-shipping threshold', () => {
  assert.deepEqual(calculateTotals([{ price: 999, quantity: 1 }]), {
    itemsPrice: 999,
    discountAmount: 0,
    taxPrice: 180,
    shippingPrice: 99,
    totalPrice: 1278,
  });
});

test('uses server-calculated fractional item totals and free shipping above threshold', () => {
  assert.deepEqual(
    calculateTotals([
      { price: 500.5, quantity: 2 },
      { price: 1, quantity: 1 },
    ]),
    {
      itemsPrice: 1002,
      discountAmount: 0,
      taxPrice: 180,
      shippingPrice: 0,
      totalPrice: 1182,
    },
  );
});

test('applies coupon discount before tax and shipping calculation', () => {
  assert.deepEqual(calculateTotals([{ price: 1200, quantity: 1 }], 200), {
    itemsPrice: 1200,
    discountAmount: 200,
    taxPrice: 180,
    shippingPrice: 0,
    totalPrice: 1180,
  });
});
