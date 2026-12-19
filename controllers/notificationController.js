const Booking = require('../models/Booking');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Email = require('../utils/Email');
const catchAsync = require('../utils/catchAsync');

exports.sendRentalAlerts = catchAsync(async (req, res) => {
  const scope = req.user.role === 'admin'
    ? {}
    : { manager: req.user._id };

  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);

  const dueSoon = new Date(now);
  dueSoon.setUTCDate(dueSoon.getUTCDate() + 1);

  const dueBookings = await Booking.find({
    ...scope,
    status: 'active',
    endDate: { $gte: now, $lte: dueSoon }
  }).populate('customer');

  const overdueBookings = await Booking.find({
    ...scope,
    status: 'active',
    endDate: { $lt: now }
  }).populate('customer');

  let dueSent = 0;
  let overdueSent = 0;

  for (const booking of dueBookings) {
    if (!booking.customer) continue;
    try {
      await new Email(booking.customer).sendDueDateReminder(booking);
      dueSent += 1;
    } catch (error) {
      console.error('Due-date email failed:', error.message);
    }
  }

  for (const booking of overdueBookings) {
    if (!booking.customer) continue;
    try {
      await new Email(booking.customer).sendOverdueAlert(booking);
      overdueSent += 1;
    } catch (error) {
      console.error('Overdue email failed:', error.message);
    }
  }

  res.status(200).json({
    status: 'success',
    data: { dueSent, overdueSent }
  });
});
