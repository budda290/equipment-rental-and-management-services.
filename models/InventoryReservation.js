const mongoose = require('mongoose');

const inventoryReservationSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

inventoryReservationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('InventoryReservation', inventoryReservationSchema);
