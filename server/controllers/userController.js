const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const { isMasterAdmin } = require('../config/authorization');

// @desc   Get all users (admin)
// @route  GET /api/users
// @access Private/Admin
const getUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const query = search
    ? {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
        ],
      }
    : {};

  const total = await User.countDocuments(query);
  const users = await User.find(query)
    .select('-password')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));

  res.json({ success: true, users, total, pages: Math.ceil(total / limit) });
});

// @desc   Get single user (admin)
// @route  GET /api/users/:id
// @access Private/Admin
const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('-password');
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  res.json({ success: true, user });
});

// @desc   Update user role (admin)
// @route  PUT /api/users/:id
// @access Private/Admin
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  if (req.body.role && !isMasterAdmin(req.user)) {
    res.status(403);
    throw new Error('Only the owner can change user roles');
  }
  if (isMasterAdmin(user) && req.body.role && req.body.role !== 'admin') {
    res.status(403);
    throw new Error('The owner role cannot be removed');
  }
  if (req.body.role && user.isSeller) {
    res.status(400);
    throw new Error('Seller accounts must be managed through seller approvals');
  }
  if (
    req.body.role &&
    !isMasterAdmin(user) &&
    !['user', 'sales_admin'].includes(req.body.role)
  ) {
    res.status(400);
    throw new Error('Users can only be assigned customer or sales admin roles');
  }
  if (req.body.role === 'admin' && !isMasterAdmin(user)) {
    res.status(400);
    throw new Error('The owner role cannot be assigned');
  }
  user.role = req.body.role || user.role;
  user.name = req.body.name || user.name;
  const updated = await user.save();
  res.json({ success: true, user: updated });
});

// @desc   Delete user (admin)
// @route  DELETE /api/users/:id
// @access Private/Admin
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  if (user.role === 'admin') {
    res.status(400);
    throw new Error('Cannot delete admin user');
  }
  await user.deleteOne();
  res.json({ success: true, message: 'User deleted' });
});

module.exports = { getUsers, getUser, updateUser, deleteUser };
