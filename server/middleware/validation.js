const validateReview = (req, res, next) => {
  const { rating, comment } = req.body;

  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5' });
  }

  if (!comment || typeof comment !== 'string' || comment.trim().length < 3) {
    return res
      .status(400)
      .json({ message: 'Comment must be at least 3 characters' });
  }

  if (comment.length > 500) {
    return res
      .status(400)
      .json({ message: 'Comment must not exceed 500 characters' });
  }

  req.body.comment = comment.trim();
  next();
};

const validateQuestion = (req, res, next) => {
  const question = req.body?.question;
  if (typeof question !== 'string' || question.trim().length < 5) {
    return res
      .status(400)
      .json({ message: 'Question must be at least 5 characters.' });
  }
  if (question.trim().length > 1000) {
    return res
      .status(400)
      .json({ message: 'Question must not exceed 1000 characters.' });
  }
  req.body.question = question.trim();
  next();
};

const validateAnswer = (req, res, next) => {
  const answer = req.body?.answer;
  if (typeof answer !== 'string' || answer.trim().length < 3) {
    return res
      .status(400)
      .json({ message: 'Answer must be at least 3 characters.' });
  }
  if (answer.trim().length > 1200) {
    return res
      .status(400)
      .json({ message: 'Answer must not exceed 1200 characters.' });
  }
  req.body.answer = answer.trim();
  next();
};

const validateReturnRequest = (req, res, next) => {
  const reason = req.body?.reason;
  if (typeof reason !== 'string' || reason.trim().length < 10) {
    return res
      .status(400)
      .json({ message: 'Return reason must be at least 10 characters.' });
  }
  if (reason.trim().length > 500) {
    return res
      .status(400)
      .json({ message: 'Return reason must not exceed 500 characters.' });
  }
  req.body.reason = reason.trim();
  next();
};

const validateOrder = (req, res, next) => {
  const { shippingAddress } = req.body;
  const errors = [];

  if (!shippingAddress) {
    errors.push('Shipping address is required');
  } else {
    const requiredFields = [
      'street',
      'city',
      'state',
      'zip',
      'country',
      'phone',
    ];
    for (const field of requiredFields) {
      if (
        typeof shippingAddress[field] !== 'string' ||
        shippingAddress[field].trim() === '' ||
        shippingAddress[field].length > 160
      ) {
        errors.push(`Shipping address ${field} is required`);
      } else {
        shippingAddress[field] = shippingAddress[field].trim();
      }
    }
    if (
      typeof shippingAddress.zip === 'string' &&
      !/^[A-Za-z0-9 -]{3,16}$/.test(shippingAddress.zip.trim())
    )
      errors.push('Shipping address postal code is invalid');
    if (
      typeof shippingAddress.phone === 'string' &&
      !/^\+?[\d ()-]{7,20}$/.test(shippingAddress.phone.trim())
    )
      errors.push('Shipping address phone number is invalid');
  }

  if (errors.length > 0) {
    return res.status(400).json({ message: errors.join('. ') });
  }

  next();
};

const validateProfileUpdate = (req, res, next) => {
  const unsupportedFields = ['email', 'password', 'role'];
  if (unsupportedFields.some((field) => Object.hasOwn(req.body, field))) {
    return res.status(400).json({
      message: 'Email and account role cannot be changed here.',
    });
  }

  if (req.body.name !== undefined) {
    if (
      typeof req.body.name !== 'string' ||
      req.body.name.trim().length < 2 ||
      req.body.name.trim().length > 80
    ) {
      return res
        .status(400)
        .json({ message: 'Name must be between 2 and 80 characters' });
    }
    req.body.name = req.body.name.trim();
  }

  const hasCurrentPassword = Object.hasOwn(req.body, 'currentPassword');
  const hasNewPassword = Object.hasOwn(req.body, 'newPassword');
  if (hasCurrentPassword !== hasNewPassword) {
    return res.status(400).json({
      message: 'Enter both your current password and a new password.',
    });
  }
  if (hasNewPassword) {
    if (
      typeof req.body.currentPassword !== 'string' ||
      typeof req.body.newPassword !== 'string' ||
      req.body.newPassword.length < 8 ||
      Buffer.byteLength(req.body.newPassword, 'utf8') > 72
    ) {
      return res.status(400).json({
        message: 'New password must be between 8 and 72 bytes.',
      });
    }
  }

  next();
};

module.exports = {
  validateReview,
  validateQuestion,
  validateAnswer,
  validateReturnRequest,
  validateOrder,
  validateProfileUpdate,
};
