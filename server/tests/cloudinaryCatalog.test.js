const assert = require('node:assert/strict');
const test = require('node:test');
const { normalizeCloudinaryCatalog } = require('../utils/cloudinaryCatalog');

function image(publicId, context) {
  return {
    public_id: publicId,
    secure_url: `https://res.cloudinary.com/test/image/upload/${publicId}.jpg`,
    context: { custom: context },
  };
}

const completeContext = {
  name: 'Studio Headphones',
  category: 'Electronics',
  description: 'Wireless over-ear headphones.',
  price: '2499',
  stock: '12',
};

test('groups images with the same productKey into one product record', () => {
  const products = normalizeCloudinaryCatalog([
    image('ecommerce/products/headphones-front', {
      ...completeContext,
      productKey: 'headphones',
    }),
    image('ecommerce/products/headphones-side', {
      ...completeContext,
      productKey: 'headphones',
    }),
  ]);

  assert.equal(products.length, 1);
  assert.equal(products[0].price, 2499);
  assert.equal(products[0].stock, 12);
  assert.equal(products[0].images.length, 2);
});

test('rejects assets without required product context instead of inventing data', () => {
  assert.throws(
    () =>
      normalizeCloudinaryCatalog([image('ecommerce/products/unlisted', {})]),
    /missing context fields: "name"/,
  );
});

test('rejects conflicting metadata for images sharing a productKey', () => {
  assert.throws(
    () =>
      normalizeCloudinaryCatalog([
        image('ecommerce/products/headphones-front', {
          ...completeContext,
          productKey: 'headphones',
        }),
        image('ecommerce/products/headphones-side', {
          ...completeContext,
          price: '2999',
          productKey: 'headphones',
        }),
      ]),
    /conflicting product context/,
  );
});
