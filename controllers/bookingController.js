const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const Email = require('../utils/Email');

const ACTIVE_STATUSES = ['pending', 'approved', 'active'];

const calculateRentalDays = (startDate, endDate) => {
  const milliseconds = endDate.setHours(0, 0, 0, 0) - startDate.setHours(0, 0, 0, 0);
  return Math.max(Math.ceil(milliseconds / (24 * 60 * 60 * 1000)), 1);
};

const findOverlappingQuantity = async (equipmentId, startDate, endDate) => {
  const overlapping = await Booking.aggregate([
    {
      $match: {
        equipment: equipmentId,
        status: { $in: ACTIVE_STATUSES },
        startDate: { $lt: endDate },
        endDate: { $gt: startDate }
      }
    },
    { $group: { _id: null, quantity: { $sum: '$quantity' } } }
  ]);

  return overlapping.length ? overlapping[0].quantity : 0;
};

exports.createBooking = catchAsync(async (req, res, next) => {
  const { equipmentId, startDate: startValue, endDate: endValue, quantity = 1 } = req.body;

  if (!equipmentId || !startValue || !endValue) {
    return next(new AppError('Please provide equipmentId, startDate, and endDate', 400));
  }

  const startDate = new Date(startValue);
  const endDate = new Date(endValue);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return next(new AppError('Please provide valid start and end dates', 400));
  }

  if (startDate >= endDate) {
    return next(new AppError('End date must be after start date', 400));
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (startDate < today) {
    return next(new AppError('Start date cannot be in the past', 400));
  }

  const equipment = await Equipment.findOne({ _id: equipmentId, active: true });
  if (!equipment) {
    return next(new AppError('No active equipment found with that ID', 404));
  }

  if (equipment.availabilityStatus !== 'available') {
    return next(new AppError('This equipment is not available for booking', 400));
  }

  const bookedQuantity = await findOverlappingQuantity(equipment._id, startDate, endDate);
  if (bookedQuantity + Number(quantity) > equipment.quantity) {
    return next(new AppError('Not enough equipment is available for that date range', 400));
  }

  const rentalDays = calculateRentalDays(startDate, endDate);
  const rentalAmount = rentalDays * equipment.dailyRate * quantity;
  const totalAmount = rentalAmount + equipment.deposit * quantity;

  const booking = await Booking.create({
    equipment: equipment._id,
    customer: req.user._id,
    manager: equipment.manager,
    startDate,
    endDate,
    quantity,
    rentalDays,
    dailyRate: equipment.dailyRate,
    deposit: equipment.deposit,
    rentalAmount,
    totalAmount
  });

  res.status(201).json({
    status: 'success',
    data: { booking }
  });
});

exports.getMyBookings = catchAsync(async (req, res) => {
  const bookings = await Booking.find({ customer: req.user._id })
    .populate('equipment', 'name category images dailyRate')
    .populate('manager', 'name email')
    .sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: bookings.length,
    data: { bookings }
  });
});

exports.getManagedBookings = catchAsync(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { manager: req.user._id };
  const bookings = await Booking.find(filter)
    .populate('equipment', 'name category images dailyRate')
    .populate('customer', 'name email')
    .sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: bookings.length,
    data: { bookings }
  });
});

exports.getBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id)
    .populate('equipment', 'name category images dailyRate manager')
    .populate('customer', 'name email')
    .populate('manager', 'name email');

  if (!booking) {
    return next(new AppError('No booking found with that ID', 404));
  }

  const isCustomer = booking.customer._id.toString() === req.user._id.toString();
  const isManager = booking.manager._id.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isCustomer && !isManager) {
    return next(new AppError('You do not have permission to view this booking', 403));
  }

  res.status(200).json({
    status: 'success',
    data: { booking }
  });
});

exports.approveBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return next(new AppError('No booking found with that ID', 404));

  if (req.user.role !== 'admin' && booking.manager.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only approve bookings for your equipment', 403));
  }
  if (booking.status !== 'pending') {
    return next(new AppError('Only pending bookings can be approved', 400));
  }

  booking.status = 'approved';
  booking.approvedAt = new Date();
  await booking.save();

  const customer = await require('../models/User').findById(booking.customer);
  if (customer) await new Email(customer).sendBookingApproved(booking);

  res.status(200).json({ status: 'success', data: { booking } });
});

exports.cancelBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return next(new AppError('No booking found with that ID', 404));

  const isCustomer = booking.customer.toString() === req.user._id.toString();
  const isManager = booking.manager.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isCustomer && !isManager) {
    return next(new AppError('You do not have permission to cancel this booking', 403));
  }
  if (!['pending', 'approved'].includes(booking.status)) {
    return next(new AppError('This booking can no longer be cancelled', 400));
  }

  booking.status = 'cancelled';
  booking.cancelledAt = new Date();
  booking.cancellationReason = req.body.reason || 'Cancelled';
  await booking.save();

  res.status(200).json({ status: 'success', data: { booking } });
});

exports.activateBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return next(new AppError('No booking found with that ID', 404));

  if (req.user.role !== 'admin' && booking.manager.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only activate bookings for your equipment', 403));
  }
  if (booking.status !== 'approved') {
    return next(new AppError('Only approved bookings can be activated', 400));
  }

  booking.status = 'active';
  booking.activatedAt = new Date();
  await booking.save();

  res.status(200).json({ status: 'success', data: { booking } });
});

exports.returnBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return next(new AppError('No booking found with that ID', 404));

  if (req.user.role !== 'admin' && booking.manager.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only return bookings for your equipment', 403));
  }
  if (booking.status !== 'active') {
    return next(new AppError('Only active bookings can be returned', 400));
  }

  booking.status = 'returned';
  booking.returnedAt = new Date();

  const actualReturnDate = req.body.returnedAt ? new Date(req.body.returnedAt) : new Date();
  if (!Number.isNaN(actualReturnDate.getTime())) {
    const lateDays = Math.max(
      Math.ceil((actualReturnDate.setHours(0, 0, 0, 0) - booking.endDate.setHours(0, 0, 0, 0)) / (24 * 60 * 60 * 1000)),
      0
    );
    booking.lateDays = lateDays;
    booking.lateFee = lateDays * booking.lateFeePerDay;
  }

  await booking.save();

  res.status(200).json({ status: 'success', data: { booking } });
});

exports.closeBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return next(new AppError('No booking found with that ID', 404));

  if (req.user.role !== 'admin' && booking.manager.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only close bookings for your equipment', 403));
  }
  if (booking.status !== 'returned') {
    return next(new AppError('Only returned bookings can be closed', 400));
  }

  booking.status = 'closed';
  booking.closedAt = new Date();
  await booking.save();

  res.status(200).json({ status: 'success', data: { booking } });
});
