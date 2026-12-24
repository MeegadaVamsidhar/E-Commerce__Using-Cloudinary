const cloudinary = require('../config/cloudinary');
const ProductGroup = require('../models/ProductGroup');
const Category = require('../models/Category');
const User = require('../models/User');

async function isMediaReferenced(publicId) {
  const [productGroup, category, user] = await Promise.all([
    ProductGroup.exists({
      $or: [{ 'images.public_id': publicId }, { 'videos.public_id': publicId }],
    }),
    Category.exists({ 'banner.public_id': publicId }),
    User.exists({ 'avatar.public_id': publicId }),
  ]);
  return Boolean(productGroup || category || user);
}

function removedMedia(
  previousMedia = [],
  nextMedia = [],
  resourceType = 'image',
) {
  const nextIds = new Set(
    nextMedia.map((media) => media.public_id).filter(Boolean),
  );
  return previousMedia
    .filter((media) => media.public_id && !nextIds.has(media.public_id))
    .map((media) => ({ publicId: media.public_id, resourceType }));
}

function isValidMediaList(media, maxCount) {
  return (
    Array.isArray(media) &&
    media.length <= maxCount &&
    media.every(
      (item) =>
        item &&
        typeof item.public_id === 'string' &&
        item.public_id.trim() &&
        typeof item.url === 'string' &&
        /^https:\/\//.test(item.url),
    )
  );
}

async function deleteUnreferencedMedia(mediaItems) {
  const uniqueItems = new Map(
    mediaItems
      .filter((item) => item?.publicId)
      .map((item) => [`${item.resourceType}:${item.publicId}`, item]),
  );

  for (const item of uniqueItems.values()) {
    if (await isMediaReferenced(item.publicId)) continue;
    const result = await cloudinary.uploader.destroy(item.publicId, {
      resource_type: item.resourceType,
    });
    if (!['ok', 'not found'].includes(result.result)) {
      const error = new Error(
        `Cloudinary could not remove media ${item.publicId}.`,
      );
      error.statusCode = 502;
      throw error;
    }
  }
}

module.exports = {
  isMediaReferenced,
  removedMedia,
  isValidMediaList,
  deleteUnreferencedMedia,
};
