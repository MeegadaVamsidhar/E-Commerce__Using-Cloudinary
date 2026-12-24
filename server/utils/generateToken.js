const jwt = require('jsonwebtoken');

const generateToken = (userId, authVersion = 0) =>
  jwt.sign({ id: userId, ver: authVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });

module.exports = generateToken;
