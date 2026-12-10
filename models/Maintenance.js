const mongoose = require('mongoose');

const maintenanceSchema = new mongoose.Schema(
  {
    equipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Equipment',
      required: [true, 'Maintenance must reference equipment']
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Maintenance must belong to a manager']
    },
    title: {
      type: String,
      required: [true, 'Maintenance must have a title'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    startDate: {
      type: Date,
      required: [true, 'Maintenance must have a start date']
    },
    endDate: {
      type: Date,
      required: [true, 'Maintenance must have an end date']
    },
    status: {
      type: String,
      enum: ['scheduled', 'in-progress', 'completed', 'cancelled'],
      default: 'scheduled'
    },
    cost: {
      type: Number,
      min: [0, 'Cost cannot be negative'],
      default: 0
    },
    completedAt: Date,
    cancelledAt: Date
  },
  { timestamps: true }
);

maintenanceSchema.index({ equipment: 1, status: 1, startDate: 1, endDate: 1 });
maintenanceSchema.index({ manager: 1, startDate: -1 });

module.exports = mongoose.model('Maintenance', maintenanceSchema);
