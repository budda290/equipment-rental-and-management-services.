const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');
const Email = require('../utils/Email');
const User = require('../models/User');
const InventoryReservation = require('../models/InventoryReservation');

const ACTIVE_STATUSES = ['pending', 'approved', 'active'];

const DAY_MS = 24 * 60 * 60 * 1000;

const utcStartOfDay = (date) => {
  const value = new Date(date);
  value.setUTCHours(0, 0, 0, 0);
  return value;
};

const calculateRentalDays = (startDate, endDate) => {
  const start = utcStartOfDay(startDate);
  const end = utcStartOfDay(endDate);
  return Math.max(Math.ceil((end.getTime() - start.getTime()) / DAY_MS), 1);
};

const findOverlappingQuantity = async (equipmentId, startDate, endDate) => {
  const overlapping = await Booking.find({
    equipment: equipmentId,
    status: { $in: ACTIVE_STATUSES },
    startDate: { $lt: endDate },
    endDate: { $gt: startDate }
  }).select('startDate endDate quantity');

  const events = [];
  overlapping.forEach((booking) => {
    events.push({ date: utcStartOfDay(booking.startDate).getTime(), delta: booking.quantity });
    events.push({ date: utcStartOfDay(booking.endDate).getTime(), delta: -booking.quantity });
  });

  events.sort((a, b) => a.date - b.date || a.delta - b.delta);
  let current = 0;
  let maximum = 0;
  events.forEach((event) => {
    current += event.delta;
    maximum = Math.max(maximum, current);
  });
  return maximum;
};

exports.createBooking = catchAsync(async (req, res, next) => {
  const { equipmentId, startDate: startValue, endDate: endValue, quantity = 1 } = req.body;

  if (!equipmentId || !startValue || !endValue) {
    return next(new AppError('Please provide equipmentId, startDate, and endDate', 400));
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return next(new AppError('Quantity must be a positive integer', 400));
  }

  const parsedStart = new Date(startValue);
  const parsedEnd = new Date(endValue);
  if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
    return next(new AppError('Please provide valid start and end dates', 400));
  }

  const startDate = utcStartOfDay(parsedStart);
  const endDate = utcStartOfDay(parsedEnd);

  if (startDate.getTime() >= endDate.getTime()) {
    return next(new AppError('End date must be after start date', 400));
  }

  const today = utcStartOfDay(new Date());
  if (startDate.getTime() < today.getTime()) {
    return next(new AppError('Start date cannot be in the past', 400));
  }

  const equipment = await Equipment.findOne({ _id: equipmentId, active: true });
  if (!equipment) {
    return next(new AppError('No active equipment found with that ID', 404));
  }

  if (equipment.availabilityStatus !== 'available') {
    return next(new AppError('This equipment is not available for booking', 400));
  }

  const reservationKey = `equipment:${equipment._id}`;
  const acquireReservation = () =>
    InventoryReservation.create({
      key: reservationKey,
      expiresAt: new Date(Date.now() + 30_000)
    });

  let reservation;
  try {
    reservation = await acquireReservation();
  } catch (err) {
    if (err.code !== 11000) throw err;
    // MongoDB's TTL monitor only runs about once a minute, so clear a lock
    // that has already expired (e.g. left by a crashed request) and retry once.
    await InventoryReservation.deleteOne({ key: reservationKey, expiresAt: { $lte: new Date() } });
    try {
      reservation = await acquireReservation();
    } catch (retryErr) {
      if (retryErr.code === 11000) {
        return next(new AppError('Another booking request is in progress. Please retry', 409));
      }
      throw retryErr;
    }
  }

  try {
    const bookedQuantity = await findOverlappingQuantity(equipment._id, startDate, endDate);
    if (bookedQuantity + quantity > equipment.quantity) {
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
  } finally {
    // Always release the lock, including when the request is rejected
    // (e.g. not enough stock); otherwise the equipment stays locked.
    await InventoryReservation.deleteOne({ _id: reservation._id });
  }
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

  // The approval is already saved. An email problem must not turn this into an
  // error response, otherwise the client would think the approval failed.
  let emailSent = false;
  try {
    const customer = await User.findById(booking.customer);
    if (customer) {
      await new Email(customer).sendBookingApproved(booking);
      emailSent = true;
      console.log(`Approval email for booking ${booking._id} sent to ${customer.email}`);
    }
  } catch (err) {
    console.error(`Approval email for booking ${booking._id} failed:`, err.message);
  }

  res.status(200).json({ status: 'success', emailSent, data: { booking } });
});

exports.cancelBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return next(new AppError('No booking found with that ID', 404));

  const isCustomer = booking.customer.toString() === req.user._id.toString();
  const isManager = booking.manager.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isCustomer && !isManager) {
    return next(new AppError('You do not have permission to cancel this booking', 403));
  }
  if (!['pending', 'approved', 'active'].includes(booking.status)) {
    return next(new AppError('This booking can no longer be cancelled', 400));
  }
  if (booking.status === 'active') {
    const now = utcStartOfDay(new Date());
    if (utcStartOfDay(booking.startDate).getTime() <= now.getTime()) {
      return next(new AppError('Active bookings must be returned, not cancelled', 400));
    }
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

  const today = utcStartOfDay(new Date());
  const startDate = utcStartOfDay(booking.startDate);
  if (today.getTime() < startDate.getTime()) {
    return next(new AppError('Booking cannot be activated before its start date', 400));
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

  const actualReturnDate = req.body.returnedAt
    ? new Date(req.body.returnedAt)
    : new Date();

  if (Number.isNaN(actualReturnDate.getTime())) {
    return next(new AppError('Please provide a valid return date', 400));
  }

  const returnedAt = utcStartOfDay(actualReturnDate);
  const bookingEndDate = utcStartOfDay(booking.endDate);
  if (returnedAt.getTime() < utcStartOfDay(booking.startDate).getTime()) {
    return next(new AppError('Return date cannot be before the booking start date', 400));
  }
  if (returnedAt.getTime() > utcStartOfDay(new Date()).getTime()) {
    return next(new AppError('Return date cannot be in the future', 400));
  }

  const lateDays = Math.max(
    Math.ceil((returnedAt.getTime() - bookingEndDate.getTime()) / DAY_MS),
    0
  );

  booking.status = 'returned';
  booking.returnedAt = returnedAt;
  booking.lateDays = lateDays;
  booking.lateFee = lateDays * booking.lateFeePerDay;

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
