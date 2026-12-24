const Category = require('../models/Category');
const Coupon = require('../models/Coupon');
const ProductGroup = require('../models/ProductGroup');
const {
  removedMedia,
  deleteUnreferencedMedia,
} = require('../utils/cloudinaryMedia');

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

exports.listCategories = async (req, res, next) => {
  try {
    const categories = await Category.find().sort({ sortOrder: 1, name: 1 });
    res.json({ categories });
  } catch (error) {
    next(error);
  }
};

exports.createCategory = async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2 || name.length > 80) {
      return res
        .status(400)
        .json({
          message: 'Category name must be between 2 and 80 characters.',
        });
    }

    const banner = req.body.banner;
    if (
      banner != null &&
      (typeof banner.public_id !== 'string' ||
        !banner.public_id.trim() ||
        typeof banner.url !== 'string' ||
        !banner.url.trim())
    ) {
      return res
        .status(400)
        .json({
          message:
            'Category banner must include a Cloudinary public ID and URL.',
        });
    }

    const category = await Category.create({
      name,
      slug: slugify(name),
      description:
        typeof req.body.description === 'string'
          ? req.body.description.trim()
          : '',
      sortOrder: Number.isSafeInteger(Number(req.body.sortOrder))
        ? Number(req.body.sortOrder)
        : 0,
      ...(banner ? { banner } : {}),
    });
    res.status(201).json({ category });
  } catch (error) {
    next(error);
  }
};

exports.updateCategory = async (req, res, next) => {
  try {
    const updates = {};
    for (const field of ['description', 'isActive', 'sortOrder', 'banner']) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    if (req.body.name !== undefined) {
      return res.status(400).json({
        message:
          'Category names cannot be changed while product records use the category.',
      });
    }
    if (
      updates.description !== undefined &&
      typeof updates.description !== 'string'
    ) {
      return res
        .status(400)
        .json({ message: 'Category description must be text.' });
    }
    if (
      updates.isActive !== undefined &&
      typeof updates.isActive !== 'boolean'
    ) {
      return res
        .status(400)
        .json({ message: 'Category active status must be a boolean.' });
    }
    if (
      updates.sortOrder !== undefined &&
      !Number.isSafeInteger(Number(updates.sortOrder))
    ) {
      return res
        .status(400)
        .json({ message: 'Category sort order must be a whole number.' });
    }
    if (updates.sortOrder !== undefined)
      updates.sortOrder = Number(updates.sortOrder);
    if (
      updates.banner !== undefined &&
      updates.banner !== null &&
      (typeof updates.banner.public_id !== 'string' ||
        !updates.banner.public_id.trim() ||
        typeof updates.banner.url !== 'string' ||
        !updates.banner.url.trim())
    ) {
      return res
        .status(400)
        .json({
          message:
            'Category banner must include a Cloudinary public ID and URL.',
        });
    }

    const previousCategory = await Category.findById(req.params.id);
    if (!previousCategory)
      return res.status(404).json({ message: 'Category not found.' });
    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    );
    if (!category)
      return res.status(404).json({ message: 'Category not found.' });
    if (updates.banner !== undefined) {
      await deleteUnreferencedMedia(
        removedMedia(
          previousCategory.banner?.public_id ? [previousCategory.banner] : [],
          updates.banner?.public_id ? [updates.banner] : [],
          'image',
        ),
      );
    }
    res.json({ category });
  } catch (error) {
    next(error);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category)
      return res.status(404).json({ message: 'Category not found.' });

    if (await ProductGroup.exists({ category: category.name })) {
      return res.status(409).json({
        message:
          'This category still has products. Deactivate it instead of deleting it.',
      });
    }

    await category.deleteOne();
    if (category.banner?.public_id) {
      await deleteUnreferencedMedia([
        { publicId: category.banner.public_id, resourceType: 'image' },
      ]);
    }
    res.json({ message: 'Category deleted.' });
  } catch (error) {
    next(error);
  }
};

exports.listCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort('-createdAt');
    res.json({ coupons });
  } catch (error) {
    next(error);
  }
};

function couponFields(body, creating = false) {
  const fields = {};
  const allowed = [
    'code',
    'description',
    'discountType',
    'discountValue',
    'minimumOrderAmount',
    'maxDiscountAmount',
    'usageLimit',
    'startsAt',
    'endsAt',
    'isActive',
  ];
  for (const field of allowed) {
    if (body[field] !== undefined) fields[field] = body[field];
  }

  if (typeof fields.code === 'string')
    fields.code = fields.code.trim().toUpperCase();
  if (creating && !fields.code)
    throw Object.assign(new Error('Coupon code is required.'), {
      statusCode: 400,
    });
  if (fields.code && !/^[A-Z0-9_-]{3,30}$/.test(fields.code)) {
    throw Object.assign(
      new Error(
        'Coupon code must use 3-30 letters, numbers, dashes, or underscores.',
      ),
      { statusCode: 400 },
    );
  }
  if (
    fields.discountType !== undefined &&
    !['percentage', 'fixed'].includes(fields.discountType)
  ) {
    throw Object.assign(new Error('Coupon discount type is invalid.'), {
      statusCode: 400,
    });
  }
  if (fields.discountValue !== undefined) {
    fields.discountValue = Number(fields.discountValue);
    if (!Number.isFinite(fields.discountValue) || fields.discountValue <= 0) {
      throw Object.assign(
        new Error('Coupon discount must be a positive number.'),
        { statusCode: 400 },
      );
    }
    if (fields.discountType === 'percentage' && fields.discountValue > 100) {
      throw Object.assign(
        new Error('Percentage discounts cannot exceed 100.'),
        { statusCode: 400 },
      );
    }
  }

  return fields;
}

exports.createCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.create(couponFields(req.body, true));
    res.status(201).json({ coupon });
  } catch (error) {
    next(error);
  }
};

exports.updateCoupon = async (req, res, next) => {
  try {
    const updates = couponFields(req.body);
    if (updates.usageLimit !== undefined) {
      updates.usageLimit = Number(updates.usageLimit);
      const current = await Coupon.findById(req.params.id).select('usedCount');
      if (!current)
        return res.status(404).json({ message: 'Coupon not found.' });
      if (updates.usageLimit < current.usedCount) {
        return res
          .status(400)
          .json({
            message:
              'Usage limit cannot be lower than the number of redemptions.',
          });
      }
    }

    const coupon = await Coupon.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    );
    if (!coupon) return res.status(404).json({ message: 'Coupon not found.' });
    res.json({ coupon });
  } catch (error) {
    next(error);
  }
};

exports.deleteCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false } },
      { new: true },
    );
    if (!coupon) return res.status(404).json({ message: 'Coupon not found.' });
    res.json({ message: 'Coupon deactivated.', coupon });
  } catch (error) {
    next(error);
  }
};
