const Maintenance = require('../models/Maintenance');
const DamageReport = require('../models/DamageReport');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

const ownsEquipment = (equipment, user) =>
  user.role === 'admin' || equipment.manager.toString() === user._id.toString();

exports.getMaintenance = catchAsync(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { manager: req.user._id };
  const records = await Maintenance.find(filter)
    .populate('equipment', 'name category availabilityStatus')
    .sort('-startDate');

  res.status(200).json({ status: 'success', results: records.length, data: { records } });
});

exports.createMaintenance = catchAsync(async (req, res, next) => {
  const equipment = await Equipment.findById(req.body.equipment);
  if (!equipment) return next(new AppError('No equipment found with that ID', 404));
  if (!ownsEquipment(equipment, req.user)) {
    return next(new AppError('You can only schedule maintenance for equipment you manage', 403));
  }

  const startDate = new Date(req.body.startDate);
  const endDate = new Date(req.body.endDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate >= endDate) {
    return next(new AppError('Maintenance start and end dates are invalid', 400));
  }

  const conflictingMaintenance = await Maintenance.findOne({
    equipment: equipment._id,
    status: { $in: ['scheduled', 'in-progress'] },
    startDate: { $lt: endDate },
    endDate: { $gt: startDate }
  });
  if (conflictingMaintenance) {
    return next(new AppError('Maintenance overlaps another scheduled service period', 400));
  }

  const conflictingBooking = await Booking.findOne({
    equipment: equipment._id,
    status: { $in: ['pending', 'approved', 'active'] },
    startDate: { $lt: endDate },
    endDate: { $gt: startDate }
  });
  if (conflictingBooking) {
    return next(new AppError('Maintenance overlaps an existing active booking', 400));
  }

  const record = await Maintenance.create({
    equipment: equipment._id,
    manager: equipment.manager,
    title: req.body.title,
    description: req.body.description,
    startDate,
    endDate,
    cost: req.body.cost || 0
  });

  const now = new Date();
  if (startDate <= now && endDate >= now) {
    equipment.availabilityStatus = 'maintenance';
    await equipment.save();
  }

  res.status(201).json({ status: 'success', data: { record } });
});

exports.updateMaintenance = catchAsync(async (req, res, next) => {
  const record = await Maintenance.findById(req.params.id).populate('equipment');
  if (!record) return next(new AppError('No maintenance record found with that ID', 404));
  if (!ownsEquipment(record.equipment, req.user)) {
    return next(new AppError('You can only update maintenance for equipment you manage', 403));
  }

  const allowed = ['title', 'description', 'startDate', 'endDate', 'status', 'cost'];
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) record[field] = req.body[field];
  });

  if (req.body.startDate || req.body.endDate) {
    const startDate = new Date(record.startDate);
    const endDate = new Date(record.endDate);
    if (startDate >= endDate) return next(new AppError('Maintenance start and end dates are invalid', 400));
  }

  if (record.status === 'completed') {
    record.completedAt = new Date();
  }
  if (record.status === 'cancelled') {
    record.cancelledAt = new Date();
  }

  await record.save();

  if (record.status === 'completed' || record.status === 'cancelled') {
    const activeMaintenance = await Maintenance.findOne({
      equipment: record.equipment._id,
      status: { $in: ['scheduled', 'in-progress'] }
    });
    if (!activeMaintenance) {
      record.equipment.availabilityStatus = 'available';
      await record.equipment.save();
    }
  }

  res.status(200).json({ status: 'success', data: { record } });
});

exports.deleteMaintenance = catchAsync(async (req, res, next) => {
  const record = await Maintenance.findById(req.params.id).populate('equipment');
  if (!record) return next(new AppError('No maintenance record found with that ID', 404));
  if (!ownsEquipment(record.equipment, req.user)) {
    return next(new AppError('You can only delete maintenance for equipment you manage', 403));
  }

  record.status = 'cancelled';
  record.cancelledAt = new Date();
  await record.save();

  res.status(200).json({ status: 'success', data: { record } });
});

exports.getDamageReports = catchAsync(async (req, res) => {
  let filter = {};
  if (req.user.role !== 'admin') {
    const equipment = await Equipment.find({ manager: req.user._id }).select('_id');
    filter.equipment = { $in: equipment.map((item) => item._id) };
  }

  const reports = await DamageReport.find(filter)
    .populate('equipment', 'name category manager')
    .populate('reportedBy', 'name email')
    .populate('booking', 'status startDate endDate')
    .sort('-createdAt');

  res.status(200).json({ status: 'success', results: reports.length, data: { reports } });
});

exports.createDamageReport = catchAsync(async (req, res, next) => {
  const equipment = await Equipment.findById(req.body.equipment);
  if (!equipment) return next(new AppError('No equipment found with that ID', 404));
  if (!ownsEquipment(equipment, req.user)) {
    return next(new AppError('You can only report damage for equipment you manage', 403));
  }

  const report = await DamageReport.create({
    equipment: equipment._id,
    booking: req.body.booking,
    reportedBy: req.user._id,
    title: req.body.title,
    description: req.body.description,
    severity: req.body.severity,
    repairCost: req.body.repairCost || 0
  });

  if (report.severity === 'severe') {
    equipment.availabilityStatus = 'unavailable';
    await equipment.save();
  }

  res.status(201).json({ status: 'success', data: { report } });
});

exports.updateDamageReport = catchAsync(async (req, res, next) => {
  const report = await DamageReport.findById(req.params.id).populate('equipment');
  if (!report) return next(new AppError('No damage report found with that ID', 404));
  if (!ownsEquipment(report.equipment, req.user)) {
    return next(new AppError('You can only update damage reports for equipment you manage', 403));
  }

  const allowed = ['title', 'description', 'severity', 'status', 'repairCost'];
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) report[field] = req.body[field];
  });

  if (report.status === 'resolved') {
    report.resolvedAt = new Date();
    report.equipment.availabilityStatus = 'available';
    await report.equipment.save();
  }

  if (report.severity === 'severe' && report.status !== 'resolved') {
    report.equipment.availabilityStatus = 'unavailable';
    await report.equipment.save();
  }

  await report.save();

  res.status(200).json({ status: 'success', data: { report } });
});
