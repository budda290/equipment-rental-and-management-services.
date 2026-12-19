const mongoose = require('mongoose');
const Review = require('../models/Review');
const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

const updateEquipmentRating = async (equipmentId) => {
  const stats = await Review.aggregate([
    // aggregate() does not cast ids, and equipmentId arrives as a string.
    { $match: { equipment: new mongoose.Types.ObjectId(equipmentId) } },
    {
      $group: {
        _id: '$equipment',
        averageRating: { $avg: '$rating' },
        ratingsQuantity: { $sum: 1 }
      }
    }
  ]);

  if (stats.length) {
    await Equipment.findByIdAndUpdate(equipmentId, {
      averageRating: Math.round(stats[0].averageRating * 10) / 10,
      ratingsQuantity: stats[0].ratingsQuantity
    });
  } else {
    await Equipment.findByIdAndUpdate(equipmentId, {
      averageRating: 0,
      ratingsQuantity: 0
    });
  }
};

exports.getEquipmentReviews = catchAsync(async (req, res) => {
  const reviews = await Review.find({ equipment: req.params.equipmentId })
    .populate('user', 'name')
    .populate('booking', 'startDate endDate status')
    .sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: reviews.length,
    data: { reviews }
  });
});

exports.createReview = catchAsync(async (req, res, next) => {
  const { equipmentId, bookingId, rating, comment } = req.body;

  if (!equipmentId || !bookingId) {
    return next(new AppError('Please provide equipmentId and bookingId', 400));
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) return next(new AppError('No booking found with that ID', 404));

  if (booking.customer.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only review your own bookings', 403));
  }
  if (booking.equipment.toString() !== equipmentId) {
    return next(new AppError('The booking does not belong to this equipment', 400));
  }
  if (!['returned', 'closed'].includes(booking.status)) {
    return next(new AppError('You can only review returned or closed bookings', 400));
  }

  const existingReview = await Review.findOne({ booking: bookingId });
  if (existingReview) {
    return next(new AppError('You have already reviewed this booking', 400));
  }

  const review = await Review.create({
    equipment: equipmentId,
    booking: bookingId,
    user: req.user._id,
    rating,
    comment
  });

  await updateEquipmentRating(equipmentId);

  res.status(201).json({ status: 'success', data: { review } });
});

exports.updateReview = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.id);
  if (!review) return next(new AppError('No review found with that ID', 404));

  if (req.user.role !== 'admin' && review.user.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only update your own review', 403));
  }

  if (req.body.rating !== undefined) review.rating = req.body.rating;
  if (req.body.comment !== undefined) review.comment = req.body.comment;
  await review.save();

  await updateEquipmentRating(review.equipment);

  res.status(200).json({ status: 'success', data: { review } });
});

exports.deleteReview = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.id);
  if (!review) return next(new AppError('No review found with that ID', 404));

  if (req.user.role !== 'admin' && review.user.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only delete your own review', 403));
  }

  const equipmentId = review.equipment;
  await review.deleteOne();
  await updateEquipmentRating(equipmentId);

  res.status(204).json({ status: 'success', data: null });
});
