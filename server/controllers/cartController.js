const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');

async function serializeCart(userId) {
  const cart = await Cart.findOne({ user: userId }).populate({
    path: 'items.product',
    select: 'name price originalPrice stock approvalStatus productGroup',
    populate: { path: 'productGroup', select: 'name images' },
  });

  if (!cart) {
    return { items: [], totalItems: 0, totalPrice: 0 };
  }

  const items = cart.items.map((item) => {
    const product = item.product;
    const group = product?.productGroup;
    return {
      _id: item._id,
      product,
      quantity: item.quantity,
      name: group?.name || product?.name || 'Unavailable product',
      price: product?.price ?? 0,
      originalPrice: product?.originalPrice,
      stock: product?.stock ?? 0,
      available: Boolean(
        product && product.approvalStatus === 'approved' && product.stock > 0,
      ),
      image: group?.images?.[0]?.url || '',
    };
  });

  return {
    _id: cart._id,
    items,
    totalItems: items.reduce((total, item) => total + item.quantity, 0),
    totalPrice: items.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    ),
  };
}

function isValidQuantity(quantity) {
  return Number.isSafeInteger(quantity) && quantity > 0;
}

exports.getCart = async (req, res, next) => {
  try {
    res.json({ cart: await serializeCart(req.user._id) });
  } catch (error) {
    next(error);
  }
};

exports.addToCart = async (req, res, next) => {
  try {
    const { productId } = req.body;
    const quantity = Number(req.body.quantity);
    if (!mongoose.isValidObjectId(productId) || !isValidQuantity(quantity)) {
      return res
        .status(400)
        .json({ message: 'A valid product and quantity are required.' });
    }

    const product = await Product.findOne({
      _id: productId,
      approvalStatus: 'approved',
    }).select('stock');
    if (!product) {
      return res.status(404).json({ message: 'Product is unavailable.' });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = new Cart({ user: req.user._id, items: [] });

    const existingItem = cart.items.find(
      (item) => item.product.toString() === productId,
    );
    const nextQuantity = (existingItem?.quantity || 0) + quantity;
    if (nextQuantity > product.stock) {
      return res
        .status(409)
        .json({ message: 'Requested quantity exceeds available stock.' });
    }

    if (existingItem) existingItem.quantity = nextQuantity;
    else cart.items.push({ product: productId, quantity });

    await cart.save();
    res.json({ cart: await serializeCart(req.user._id) });
  } catch (error) {
    next(error);
  }
};

exports.updateCartItem = async (req, res, next) => {
  try {
    const quantity = Number(req.body.quantity);
    if (!isValidQuantity(quantity)) {
      return res
        .status(400)
        .json({ message: 'Quantity must be a positive whole number.' });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found.' });

    const item = cart.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ message: 'Cart item not found.' });

    const product = await Product.findOne({
      _id: item.product,
      approvalStatus: 'approved',
    }).select('stock');
    if (!product)
      return res
        .status(409)
        .json({ message: 'Product is no longer available.' });
    if (quantity > product.stock) {
      return res
        .status(409)
        .json({ message: 'Requested quantity exceeds available stock.' });
    }

    item.quantity = quantity;
    await cart.save();
    res.json({ cart: await serializeCart(req.user._id) });
  } catch (error) {
    next(error);
  }
};

exports.removeCartItem = async (req, res, next) => {
  try {
    await Cart.findOneAndUpdate(
      { user: req.user._id },
      { $pull: { items: { _id: req.params.itemId } } },
    );
    res.json({ cart: await serializeCart(req.user._id) });
  } catch (error) {
    next(error);
  }
};

exports.clearCart = async (req, res, next) => {
  try {
    await Cart.findOneAndUpdate(
      { user: req.user._id },
      { $set: { items: [] } },
    );
    res.json({
      cart: await serializeCart(req.user._id),
      message: 'Cart cleared.',
    });
  } catch (error) {
    next(error);
  }
};
