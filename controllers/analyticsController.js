const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const catchAsync = require('../utils/catchAsync');

const getScope = async (req) => {
  if (req.user.role === 'admin') return {};

  const equipment = await Equipment.find({ manager: req.user._id, active: true }).select('_id');
  return { equipment: { $in: equipment.map((item) => item._id) } };
};

exports.monthlyRevenue = catchAsync(async (req, res) => {
  const scope = await getScope(req);
  const year = Number(req.query.year) || new Date().getUTCFullYear();

  const data = await Booking.aggregate([
    {
      $match: {
        ...scope,
        status: { $in: ['returned', 'closed'] },
        returnedAt: {
          $gte: new Date(`${year}-01-01T00:00:00.000Z`),
          $lt: new Date(`${year + 1}-01-01T00:00:00.000Z`)
        }
      }
    },
    {
      $group: {
        _id: { $month: '$returnedAt' },
        revenue: { $sum: { $add: ['$rentalAmount', '$lateFee'] } },
        bookings: { $sum: 1 }
      }
    },
    { $sort: { '_id': 1 } }
  ]);

  const months = Array.from({ length: 12 }, (_, index) => {
    const record = data.find((item) => item._id === index + 1);
    return {
      month: index + 1,
      revenue: record ? record.revenue : 0,
      bookings: record ? record.bookings : 0
    };
  });

  res.status(200).json({ status: 'success', data: { year, months } });
});

exports.mostRentedEquipment = catchAsync(async (req, res) => {
  const scope = await getScope(req);
  const limit = Math.max(Number(req.query.limit) || 10, 1);

  const data = await Booking.aggregate([
    {
      $match: {
        ...scope,
        status: { $in: ['active', 'returned', 'closed'] }
      }
    },
    {
      $group: {
        _id: '$equipment',
        rentals: { $sum: 1 },
        rentedQuantity: { $sum: '$quantity' },
        rentalDays: { $sum: '$rentalDays' },
        revenue: { $sum: '$rentalAmount' }
      }
    },
    { $sort: { rentals: -1, revenue: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: Equipment.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'equipment'
      }
    },
    { $unwind: '$equipment' },
    {
      $project: {
        _id: 0,
        equipmentId: '$equipment._id',
        name: '$equipment.name',
        category: '$equipment.category',
        rentals: 1,
        rentedQuantity: 1,
        rentalDays: 1,
        revenue: 1
      }
    }
  ]);

  res.status(200).json({ status: 'success', results: data.length, data: { equipment: data } });
});

exports.utilizationRate = catchAsync(async (req, res) => {
  const scope = await getScope(req);
  const endDate = req.query.endDate ? new Date(req.query.endDate) : new Date();
  const startDate = req.query.startDate
    ? new Date(req.query.startDate)
    : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate >= endDate) {
    return res.status(400).json({
      status: 'fail',
      message: 'Please provide a valid startDate and endDate'
    });
  }

  // getScope() filters bookings by their `equipment` field; Equipment itself
  // is filtered by its `manager` field, so it needs its own filter.
  const equipmentFilter = req.user.role === 'admin' ? {} : { manager: req.user._id };
  const equipment = await Equipment.find({
    ...equipmentFilter,
    active: true
  }).select('_id name quantity');

  const periodDays = Math.max(
    Math.ceil((endDate.setHours(0, 0, 0, 0) - startDate.setHours(0, 0, 0, 0)) / (24 * 60 * 60 * 1000)),
    1
  );

  const equipmentIds = equipment.map((item) => item._id);
  const rentals = await Booking.aggregate([
    {
      $match: {
        equipment: { $in: equipmentIds },
        status: { $in: ['active', 'returned', 'closed'] },
        startDate: { $lt: endDate },
        endDate: { $gt: startDate }
      }
    },
    {
      $group: {
        _id: '$equipment',
        bookedQuantityDays: {
          $sum: {
            $multiply: [
              '$quantity',
              {
                $divide: [
                  {
                    $subtract: [
                      { $cond: [{ $lt: ['$endDate', endDate] }, '$endDate', endDate] },
                      { $cond: [{ $gt: ['$startDate', startDate] }, '$startDate', startDate] }
                    ]
                  },
                  24 * 60 * 60 * 1000
                ]
              }
            ]
          }
        }
      }
    }
  ]);

  const utilization = equipment.map((item) => {
    const record = rentals.find((rental) => rental._id.toString() === item._id.toString());
    const availableQuantityDays = item.quantity * periodDays;
    const rate = availableQuantityDays
      ? Math.min((record ? record.bookedQuantityDays : 0) / availableQuantityDays * 100, 100)
      : 0;

    return {
      equipmentId: item._id,
      name: item.name,
      quantity: item.quantity,
      utilizationRate: Math.round(rate * 10) / 10
    };
  });

  res.status(200).json({
    status: 'success',
    data: { startDate, endDate, periodDays, equipment: utilization }
  });
});
