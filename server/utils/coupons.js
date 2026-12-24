function isCouponAvailable(coupon, now = new Date()) {
  return Boolean(
    coupon &&
    coupon.isActive &&
    coupon.startsAt <= now &&
    (!coupon.endsAt || coupon.endsAt >= now) &&
    (coupon.usageLimit === undefined ||
      coupon.usedCount + (coupon.reservedCount || 0) < coupon.usageLimit),
  );
}

function calculateCouponDiscount(coupon, subtotal) {
  if (subtotal < coupon.minimumOrderAmount) return 0;
  const rawDiscount =
    coupon.discountType === 'percentage'
      ? (subtotal * coupon.discountValue) / 100
      : coupon.discountValue;
  const cappedDiscount =
    coupon.maxDiscountAmount === undefined
      ? rawDiscount
      : Math.min(rawDiscount, coupon.maxDiscountAmount);
  return Math.round(Math.min(subtotal, cappedDiscount) * 100) / 100;
}

module.exports = { isCouponAvailable, calculateCouponDiscount };
