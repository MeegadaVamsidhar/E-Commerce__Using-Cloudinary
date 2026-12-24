const test = require('node:test');
const assert = require('node:assert/strict');
const { removedMedia, isValidMediaList } = require('../utils/cloudinaryMedia');

test('only returns media removed from the persisted list', () => {
  const previous = [
    {
      public_id: 'products/keep',
      url: 'https://res.cloudinary.com/demo/keep.jpg',
    },
    {
      public_id: 'products/remove',
      url: 'https://res.cloudinary.com/demo/remove.jpg',
    },
  ];

  assert.deepEqual(removedMedia(previous, [previous[0]], 'image'), [
    { publicId: 'products/remove', resourceType: 'image' },
  ]);
});

test('validates media count, IDs, and secure URLs', () => {
  const valid = [
    {
      public_id: 'products/item',
      url: 'https://res.cloudinary.com/demo/item.jpg',
    },
  ];

  assert.equal(isValidMediaList(valid, 1), true);
  assert.equal(isValidMediaList(valid, 0), false);
  assert.equal(
    isValidMediaList(
      [{ public_id: 'products/item', url: 'http://example.test/item.jpg' }],
      1,
    ),
    false,
  );
  assert.equal(
    isValidMediaList(
      [{ public_id: '', url: 'https://example.test/item.jpg' }],
      1,
    ),
    false,
  );
});
