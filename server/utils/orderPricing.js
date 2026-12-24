function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function calculateTotals(orderItems, discountAmount = 0) {
  const itemsPrice = roundMoney(
    orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
  );
  const discount = roundMoney(
    Math.min(itemsPrice, Math.max(0, discountAmount)),
  );
  const taxableAmount = itemsPrice - discount;
  const taxPrice = Math.round(taxableAmount * 0.18);
  const shippingPrice = taxableAmount > 999 ? 0 : 99;

  return {
    itemsPrice,
    discountAmount: discount,
    taxPrice,
    shippingPrice,
    totalPrice: taxableAmount + taxPrice + shippingPrice,
  };
}

module.exports = { calculateTotals };
