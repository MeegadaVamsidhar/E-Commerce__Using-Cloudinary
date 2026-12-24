const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

const mongoose = require('mongoose');
const cloudinary = require('../config/cloudinary');
const Category = require('../models/Category');
const Product = require('../models/Product');
const ProductGroup = require('../models/ProductGroup');
const User = require('../models/User');
const { MASTER_ADMIN_EMAIL } = require('../config/authorization');
const { normalizeCloudinaryCatalog } = require('../utils/cloudinaryCatalog');

const CLOUDINARY_PREFIX = 'ecommerce/products/';

async function getProductImages() {
  const configured = [
    process.env.CLOUDINARY_CLOUD_NAME,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_API_SECRET,
  ].every(Boolean);

  if (!configured) {
    throw new Error(
      'Cloudinary credentials must be configured before importing products.',
    );
  }

  const resources = [];
  let nextCursor;
  do {
    const result = await cloudinary.api.resources({
      resource_type: 'image',
      type: 'upload',
      prefix: CLOUDINARY_PREFIX,
      max_results: 500,
      context: true,
      next_cursor: nextCursor,
    });
    resources.push(...(result.resources || []));
    nextCursor = result.next_cursor;
  } while (nextCursor);

  return resources;
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function upsertProductGroup(product) {
  const group = await ProductGroup.findOneAndUpdate(
    { seedKey: product.seedKey },
    {
      $set: {
        name: product.name,
        description: product.description,
        category: product.category,
        brand: product.brand,
        images: product.images,
        specifications: product.specifications,
        isFeatured: product.isFeatured,
      },
      $setOnInsert: { seedKey: product.seedKey },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  return group;
}

async function upsertOwnerListing(product, group, owner) {
  const listingUpdate = {
    $set: {
      name: product.name,
      category: product.category,
      brand: product.brand,
      price: product.price,
      stock: product.stock,
      approvalStatus: 'approved',
    },
    $setOnInsert: {
      productGroup: group._id,
      seller: owner._id,
    },
  };
  if (product.originalPrice === undefined) {
    listingUpdate.$unset = { originalPrice: '' };
  } else {
    listingUpdate.$set.originalPrice = product.originalPrice;
  }

  await Product.updateOne(
    { productGroup: group._id, seller: owner._id },
    listingUpdate,
    { upsert: true, setDefaultsOnInsert: true },
  );

  const listings = await Product.find({
    productGroup: group._id,
    approvalStatus: 'approved',
  })
    .select('price')
    .lean();
  const prices = listings.map((listing) => listing.price);

  await ProductGroup.updateOne(
    { _id: group._id },
    {
      $set: {
        sellerCount: listings.length,
        lowestPrice: Math.min(...prices),
        highestPrice: Math.max(...prices),
      },
    },
  );
}

async function importCatalog() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI must be configured before importing products.');
  }

  const products = normalizeCloudinaryCatalog(await getProductImages());
  await mongoose.connect(process.env.MONGO_URI);

  const owner = await User.findOne({
    email: MASTER_ADMIN_EMAIL,
    role: 'admin',
  }).select('_id');
  if (!owner) {
    throw new Error(
      'Promote the configured owner account to admin manually before importing the catalog.',
    );
  }

  const categories = new Map();
  for (const product of products) {
    const slug = slugify(product.category);
    if (!slug) {
      throw new Error(
        `Product "${product.name}" has a category that cannot be converted to a slug.`,
      );
    }
    categories.set(slug, product.category);
  }

  for (const [slug, name] of categories) {
    await Category.updateOne(
      { slug },
      { $setOnInsert: { name, slug } },
      { upsert: true, setDefaultsOnInsert: true },
    );
  }

  for (const product of products) {
    const group = await upsertProductGroup(product);
    await upsertOwnerListing(product, group, owner);
  }

  console.log(
    `Cloudinary catalog import complete: ${products.length} product groups checked from ${products.reduce((count, product) => count + product.images.length, 0)} images.`,
  );
}

async function main() {
  try {
    await importCatalog();
  } catch (error) {
    console.error('Cloudinary catalog import failed:', error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

main();
