const mongoose = require('mongoose');
const Product = require('../models/Product');
const ProductGroup = require('../models/ProductGroup');
const Category = require('../models/Category');
const cloudinary = require('../config/cloudinary');

const SORT_STRATEGIES = {
  'price-asc': (a, b) => a.lowestPrice - b.lowestPrice,
  'price-desc': (a, b) => b.lowestPrice - a.lowestPrice,
  rating: (a, b) => b.avgRating - a.avgRating,
};

const DEFAULT_SORT = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
const ITEMS_PER_PAGE = 12;
const MAX_PRICE_CAP = 1000000;
const CLOUDINARY_PRODUCT_PREFIX = 'ecommerce/products/';
const CLOUDINARY_CACHE_MS = 5 * 60 * 1000;

let cloudinaryProductCache = { expiresAt: 0, assets: [] };

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFilterQuery(params) {
  const { keyword, category, isFeatured, minPrice, maxPrice } = params;
  const query = {};

  if (typeof keyword === 'string' && keyword.trim()) {
    const search = {
      $regex: escapeRegex(keyword.trim().slice(0, 100)),
      $options: 'i',
    };
    query.$or = [
      { name: search },
      { brand: search },
      { description: search },
      { tags: search },
    ];
  }
  if (category) query.category = category;
  if (isFeatured === 'true') query.isFeatured = true;

  const priceFloor = Number(minPrice) || 0;
  const priceCeil = Number(maxPrice) || MAX_PRICE_CAP;
  if (minPrice || maxPrice) {
    query.lowestPrice = { $gte: priceFloor, $lte: priceCeil };
  }

  return query;
}

exports.getProducts = async (req, res, next) => {
  try {
    const { sort, page = 1, limit = ITEMS_PER_PAGE } = req.query;
    const filterQuery = buildFilterQuery(req.query);

    const productGroups = await ProductGroup.find(filterQuery).populate({
      path: 'sellers',
      match: { approvalStatus: 'approved' },
      options: { limit: 1 },
    });

    const approvedGroups = productGroups.filter(
      (group) => group.sellers && group.sellers.length > 0,
    );

    const total = approvedGroups.length;

    const sortStrategy = SORT_STRATEGIES[sort] || DEFAULT_SORT;
    const sortedGroups = [...approvedGroups].sort(sortStrategy);

    const startIndex = (Number(page) - 1) * Number(limit);
    const paginatedGroups = sortedGroups.slice(
      startIndex,
      startIndex + Number(limit),
    );

    res.json({
      products: paginatedGroups,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
    });
  } catch (error) {
    next(error);
  }
};

exports.getCategories = async (req, res, next) => {
  try {
    let categories = await Category.find({ isActive: true })
      .select('name slug description banner sortOrder')
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    if (categories.length === 0) {
      const names = await ProductGroup.distinct('category');
      categories = names.sort().map((name) => ({
        name,
        slug: name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
      }));
    }

    res.json({ categories });
  } catch (error) {
    next(error);
  }
};

exports.getCloudinaryProductImages = async (req, res, next) => {
  const configured = [
    process.env.CLOUDINARY_CLOUD_NAME,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_API_SECRET,
  ].every(Boolean);

  if (!configured) {
    return res
      .status(503)
      .json({ message: 'Cloudinary product images are not configured.' });
  }

  try {
    if (cloudinaryProductCache.expiresAt > Date.now()) {
      return res.json({ assets: cloudinaryProductCache.assets });
    }

    const resources = [];
    let nextCursor;
    do {
      const result = await cloudinary.api.resources({
        resource_type: 'image',
        type: 'upload',
        prefix: CLOUDINARY_PRODUCT_PREFIX,
        max_results: 500,
        next_cursor: nextCursor,
      });
      resources.push(...(result.resources || []));
      nextCursor = result.next_cursor;
    } while (nextCursor);

    const assets = resources
      .filter((resource) => resource.public_id && resource.secure_url)
      .map((resource) => {
        const fileName = resource.public_id.split('/').pop();
        const name = fileName
          .replace(/[-_]+/g, ' ')
          .replace(/\.[^.]+$/, '')
          .replace(/\b\w/g, (letter) => letter.toUpperCase());
        return {
          publicId: resource.public_id,
          name,
          imageUrl: resource.secure_url,
        };
      });

    cloudinaryProductCache = {
      assets,
      expiresAt: Date.now() + CLOUDINARY_CACHE_MS,
    };

    return res.json({ assets });
  } catch (error) {
    return next(error);
  }
};

exports.getProduct = async (req, res, next) => {
  try {
    const productGroup = await ProductGroup.findById(req.params.id);
    if (!productGroup) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const sellers = await Product.find({
      productGroup: req.params.id,
      approvalStatus: 'approved',
    })
      .populate('seller', 'name email')
      .sort({ price: 1 });

    const productWithSellers = {
      ...productGroup.toObject(),
      sellers,
    };

    res.json({ product: productWithSellers });
  } catch (error) {
    next(error);
  }
};

exports.getRecommendations = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Product ID is invalid.' });
    }
    const product = await ProductGroup.findById(req.params.id).select(
      'category',
    );
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const candidates = await ProductGroup.find({
      category: product.category,
      _id: { $ne: product._id },
    })
      .sort({ isFeatured: -1, avgRating: -1, totalReviews: -1, createdAt: -1 })
      .limit(24)
      .populate({
        path: 'sellers',
        match: { approvalStatus: 'approved' },
        options: { limit: 1 },
      });

    const recommendations = candidates
      .filter((candidate) => candidate.sellers?.length > 0)
      .slice(0, 8);
    res.json({ products: recommendations });
  } catch (error) {
    next(error);
  }
};

async function updateGroupReviewStats(productGroupId) {
  const allSellers = await Product.find({
    productGroup: productGroupId,
    approvalStatus: 'approved',
  });

  const totalReviews = allSellers.reduce(
    (sum, seller) => sum + seller.numReviews,
    0,
  );

  const weightedRatingSum = allSellers.reduce(
    (sum, seller) => sum + seller.ratings * seller.numReviews,
    0,
  );

  const avgRating =
    totalReviews > 0
      ? Math.round((weightedRatingSum / totalReviews) * 10) / 10
      : 0;

  await ProductGroup.findByIdAndUpdate(productGroupId, {
    totalReviews,
    avgRating,
  });
}

exports.addReview = async (req, res, next) => {
  try {
    const { rating, comment, sellerId } = req.body;

    const sellerListing = await Product.findById(sellerId);
    if (!sellerListing) {
      return res.status(404).json({ message: 'Seller listing not found' });
    }

    const newReview = {
      user: req.user.id,
      name: req.user.name,
      rating: Number(rating),
      comment,
    };

    sellerListing.reviews.push(newReview);
    sellerListing.numReviews = sellerListing.reviews.length;
    sellerListing.ratings =
      sellerListing.reviews.reduce((sum, review) => sum + review.rating, 0) /
      sellerListing.numReviews;

    await sellerListing.save();

    await updateGroupReviewStats(sellerListing.productGroup);

    res.status(201).json({ message: 'Review added successfully' });
  } catch (error) {
    next(error);
  }
};
