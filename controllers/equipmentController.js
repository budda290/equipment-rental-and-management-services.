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
  const total = await Equipment.countDocuments({ active: true });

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

  const forbidden = ['manager', 'active'];
  forbidden.forEach((field) => delete req.body[field]);

  Object.assign(equipment, req.body);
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
