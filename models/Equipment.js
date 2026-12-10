const mongoose = require('mongoose');

const equipmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Equipment must have a name'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    description: {
      type: String,
      required: [true, 'Equipment must have a description'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    category: {
      type: String,
      required: [true, 'Equipment must have a category'],
      trim: true,
      enum: {
        values: ['construction', 'power-tools', 'gardening', 'events', 'vehicles', 'audio-visual', 'other'],
        message: '{VALUE} is not a valid category'
      }
    },
    specifications: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {}
    },
    images: {
      type: [String],
      validate: {
        validator: (images) => images.length <= 10,
        message: 'Equipment cannot have more than 10 images'
      },
      default: []
    },
    dailyRate: {
      type: Number,
      required: [true, 'Equipment must have a daily rental rate'],
      min: [0, 'Daily rate cannot be negative']
    },
    deposit: {
      type: Number,
      required: [true, 'Equipment must have a deposit'],
      min: [0, 'Deposit cannot be negative']
    },
    averageRating: {
      type: Number,
      min: [0, 'Average rating cannot be negative'],
      max: [5, 'Average rating cannot exceed 5'],
      default: 0
    },
    ratingsQuantity: {
      type: Number,
      min: [0, 'Ratings quantity cannot be negative'],
      default: 0
    },
    quantity: {
      type: Number,
      required: [true, 'Equipment must have a quantity'],
      min: [1, 'Quantity must be at least 1'],
      default: 1
    },
    availabilityStatus: {
      type: String,
      enum: ['available', 'maintenance', 'unavailable'],
      default: 'available'
    },
    active: {
      type: Boolean,
      default: true,
      select: false
    },
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Equipment must belong to a manager']
    }
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

equipmentSchema.index({ name: 'text', description: 'text', category: 1 });
equipmentSchema.index({ category: 1, availabilityStatus: 1, dailyRate: 1 });

module.exports = mongoose.model('Equipment', equipmentSchema);
