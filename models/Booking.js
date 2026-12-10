const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    equipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Equipment',
      required: [true, 'A booking must reference equipment']
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A booking must belong to a customer']
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A booking must belong to the equipment manager']
    },
    startDate: {
      type: Date,
      required: [true, 'A booking must have a start date']
    },
    endDate: {
      type: Date,
      required: [true, 'A booking must have an end date']
    },
    quantity: {
      type: Number,
      required: [true, 'A booking must have a quantity'],
      min: [1, 'Quantity must be at least 1'],
      default: 1
    },
    rentalDays: {
      type: Number,
      required: true,
      min: 1
    },
    dailyRate: {
      type: Number,
      required: true,
      min: 0
    },
    deposit: {
      type: Number,
      required: true,
      min: 0
    },
    rentalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    lateFeePerDay: {
      type: Number,
      default: 0,
      min: 0
    },
    lateDays: {
      type: Number,
      default: 0,
      min: 0
    },
    lateFee: {
      type: Number,
      default: 0,
      min: 0
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'active', 'returned', 'closed', 'cancelled'],
      default: 'pending'
    },
    approvedAt: Date,
    activatedAt: Date,
    returnedAt: Date,
    closedAt: Date,
    cancelledAt: Date,
    cancellationReason: String
  },
  { timestamps: true }
);

bookingSchema.index({ equipment: 1, status: 1, startDate: 1, endDate: 1 });
bookingSchema.index({ customer: 1, status: 1, startDate: -1 });
bookingSchema.index({ manager: 1, status: 1, startDate: -1 });

module.exports = mongoose.model('Booking', bookingSchema);
