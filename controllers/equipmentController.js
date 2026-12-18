const Equipment = require('../models/Equipment');
const APIFeatures = require('../utils/APIFeatures');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

exports.getAllEquipment = catchAsync(async (req, res) => {
  const features = new APIFeatures(
    Equipment.find({ active: true }),
    req.query
  )
    .filter()
    .sort()
    .limitFields()
    .paginate();

  const equipment = await features.query.populate('manager', 'name email');

  const filter = { active: true };
  const queryObj = { ...req.query };
  ['page', 'sort', 'limit', 'fields'].forEach((field) => delete queryObj[field]);

  const buildMongoFilter = (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.keys(value).reduce((result, key) => {
      const mongoKey = ['gte', 'gt', 'lte', 'lt', 'ne', 'in', 'nin'].includes(key)
        ? `$${key}`
        : key;
      result[mongoKey] = buildMongoFilter(value[key]);
      return result;
    }, {});
  };

  const total = await Equipment.countDocuments({
    ...filter,
    ...buildMongoFilter(queryObj)
  });

  res.status(200).json({
    status: 'success',
    results: equipment.length,
    total,
    data: { equipment }
  });
});

exports.getEquipment = catchAsync(async (req, res, next) => {
  const equipment = await Equipment.findOne({
    _id: req.params.id,
    active: true
  }).populate('manager', 'name email');

  if (!equipment) {
    return next(new AppError('No equipment found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { equipment }
  });
});

exports.createEquipment = catchAsync(async (req, res) => {
  const equipment = await Equipment.create({
    ...req.body,
    manager: req.user._id
  });

  res.status(201).json({
    status: 'success',
    data: { equipment }
  });
});

exports.updateEquipment = catchAsync(async (req, res, next) => {
  const equipment = await Equipment.findById(req.params.id);

  if (!equipment) {
    return next(new AppError('No equipment found with that ID', 404));
  }

  if (
    req.user.role !== 'admin' &&
    equipment.manager.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('You can only update equipment you manage', 403));
  }

  const allowed = [
    'name',
    'description',
    'category',
    'specifications',
    'images',
    'dailyRate',
    'deposit',
    'quantity',
    'availabilityStatus'
  ];
  const updates = {};
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  if (Object.keys(updates).length === 0) {
    return next(new AppError('No valid equipment fields were provided', 400));
  }

  Object.assign(equipment, updates);
  await equipment.save();

  res.status(200).json({
    status: 'success',
    data: { equipment }
  });
});

exports.deleteEquipment = catchAsync(async (req, res, next) => {
  const equipment = await Equipment.findById(req.params.id);

  if (!equipment) {
    return next(new AppError('No equipment found with that ID', 404));
  }

  if (
    req.user.role !== 'admin' &&
    equipment.manager.toString() !== req.user._id.toString()
  ) {
    return next(new AppError('You can only delete equipment you manage', 403));
  }

  equipment.active = false;
  await equipment.save();

  res.status(204).json({
    status: 'success',
    data: null
  });
});
