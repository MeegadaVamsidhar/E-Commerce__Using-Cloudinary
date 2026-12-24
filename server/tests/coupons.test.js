const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isCouponAvailable,
  calculateCouponDiscount,
} = require('../utils/coupons');

test('caps percentage discounts and respects minimum spend', () => {
  const coupon = {
    isActive: true,
    discountType: 'percentage',
    discountValue: 25,
    minimumOrderAmount: 500,
    maxDiscountAmount: 100,
    usedCount: 0,
    startsAt: new Date('2025-01-01T00:00:00Z'),
  };

  assert.equal(calculateCouponDiscount(coupon, 499), 0);
  assert.equal(calculateCouponDiscount(coupon, 1000), 100);
});

test('rejects inactive, expired, and fully used coupons', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const base = {
    isActive: true,
    startsAt: new Date('2025-01-01T00:00:00Z'),
    endsAt: new Date('2027-01-01T00:00:00Z'),
    usedCount: 0,
    usageLimit: 2,
  };

  assert.equal(isCouponAvailable(base, now), true);
  assert.equal(isCouponAvailable({ ...base, isActive: false }, now), false);
  assert.equal(
    isCouponAvailable(
      { ...base, endsAt: new Date('2025-12-31T23:59:59Z') },
      now,
    ),
    false,
  );
  assert.equal(isCouponAvailable({ ...base, usedCount: 2 }, now), false);
});
