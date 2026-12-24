const Address = require('../models/Address');

const allowedFields = [
  'label',
  'recipientName',
  'street',
  'city',
  'state',
  'zip',
  'country',
  'phone',
  'isDefault',
];

function addressInput(body) {
  const input = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) input[field] = body[field];
  }
  return input;
}

exports.listAddresses = async (req, res, next) => {
  try {
    const addresses = await Address.find({ user: req.user._id }).sort({
      isDefault: -1,
      createdAt: -1,
    });
    res.json({ addresses });
  } catch (error) {
    next(error);
  }
};

exports.createAddress = async (req, res, next) => {
  try {
    const input = addressInput(req.body);
    input.user = req.user._id;
    if (input.isDefault || !(await Address.exists({ user: req.user._id }))) {
      await Address.updateMany(
        { user: req.user._id },
        { $set: { isDefault: false } },
      );
      input.isDefault = true;
    }

    const address = await Address.create(input);
    res.status(201).json({ address });
  } catch (error) {
    next(error);
  }
};

exports.updateAddress = async (req, res, next) => {
  try {
    const input = addressInput(req.body);
    if (input.isDefault) {
      await Address.updateMany(
        { user: req.user._id },
        { $set: { isDefault: false } },
      );
    }
    const address = await Address.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: input },
      { new: true, runValidators: true },
    );
    if (!address)
      return res.status(404).json({ message: 'Address not found.' });
    res.json({ address });
  } catch (error) {
    next(error);
  }
};

exports.deleteAddress = async (req, res, next) => {
  try {
    const address = await Address.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!address)
      return res.status(404).json({ message: 'Address not found.' });

    if (address.isDefault) {
      const nextAddress = await Address.findOne({ user: req.user._id }).sort(
        '-createdAt',
      );
      if (nextAddress) {
        nextAddress.isDefault = true;
        await nextAddress.save();
      }
    }
    res.json({ message: 'Address deleted.' });
  } catch (error) {
    next(error);
  }
};
