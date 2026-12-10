const mongoose = require('mongoose');

const damageReportSchema = new mongoose.Schema(
  {
    equipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Equipment',
      required: [true, 'Damage report must reference equipment']
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking'
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Damage report must identify the reporter']
    },
    title: {
      type: String,
      required: [true, 'Damage report must have a title'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters']
    },
    description: {
      type: String,
      required: [true, 'Damage report must have a description'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    severity: {
      type: String,
      enum: ['minor', 'moderate', 'severe'],
      default: 'minor'
    },
    status: {
      type: String,
      enum: ['reported', 'investigating', 'repairing', 'resolved'],
      default: 'reported'
    },
    repairCost: {
      type: Number,
      min: [0, 'Repair cost cannot be negative'],
      default: 0
    },
    resolvedAt: Date
  },
  { timestamps: true }
);

damageReportSchema.index({ equipment: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('DamageReport', damageReportSchema);
