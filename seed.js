const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, 'config.env') });

const User = require('./models/User');
const Equipment = require('./models/Equipment');
const Booking = require('./models/Booking');
const Review = require('./models/Review');
const Maintenance = require('./models/Maintenance');
const DamageReport = require('./models/DamageReport');

const { getDatabaseConfig } = require('./utils/db');

const categories = [
  'construction',
  'power-tools',
  'gardening',
  'events',
  'vehicles',
  'audio-visual',
  'other'
];

const equipmentNames = [
  'Professional Drill',
  'Concrete Mixer',
  'Electric Saw',
  'Garden Tractor',
  'Heavy-Duty Generator',
  'Portable Air Compressor',
  'Lawn Mower',
  'Pressure Washer',
  'Scissor Lift',
  'LED Lighting Kit'
];

// Idempotent manager bootstrap: creates the manager from config.env only if
// that email does not exist yet. Running the seed again never duplicates it
// and never overwrites an existing password. Credentials live only in the
// untracked config.env, never in the repository.
const ensureManager = async () => {
  const { MANAGER_NAME, MANAGER_EMAIL, MANAGER_PASSWORD } = process.env;
  if (!MANAGER_EMAIL || !MANAGER_PASSWORD) {
    console.log('MANAGER_EMAIL / MANAGER_PASSWORD not set: skipping manager bootstrap');
    return;
  }

  const existing = await User.findOne({ email: MANAGER_EMAIL.toLowerCase().trim() });
  if (existing) {
    console.log(`Manager bootstrap: ${existing.email} already exists (role: ${existing.role}), left unchanged`);
    return;
  }

  await User.create({
    name: MANAGER_NAME || 'Equipment Manager',
    email: MANAGER_EMAIL,
    password: MANAGER_PASSWORD,
    role: 'manager'
  });
  console.log(`Manager bootstrap: created ${MANAGER_EMAIL.toLowerCase().trim()}`);
};

const DAY_MS = 24 * 60 * 60 * 1000;
const utcToday = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

// One review per returned/closed demo booking (a booking can be reviewed once).
const seedDemoReviews = async (customers) => {
  const comments = [
    ['Worked perfectly and was easy to pick up.', 5],
    ['Good condition, a little heavy to transport.', 4],
    ['Did the job, but needed cleaning when I got it.', 3],
    ['Great value for the price, would rent again.', 5],
    ['Reliable and the manager was helpful.', 4]
  ];
  const bookings = await Booking.find({
    customer: { $in: customers.map((c) => c._id) },
    status: { $in: ['returned', 'closed'] }
  }).sort('startDate');

  let created = 0;
  const touched = new Set();
  for (let i = 0; i < bookings.length; i += 1) {
    const booking = bookings[i];
    if (await Review.findOne({ booking: booking._id })) continue;
    const [comment, rating] = comments[i % comments.length];
    await Review.create({
      equipment: booking.equipment,
      booking: booking._id,
      user: booking.customer,
      rating,
      comment
    });
    touched.add(booking.equipment.toString());
    created += 1;
  }

  // Keep the equipment rating summary in step with the reviews.
  for (const id of touched) {
    const [stats] = await Review.aggregate([
      { $match: { equipment: new mongoose.Types.ObjectId(id) } },
      { $group: { _id: '$equipment', avg: { $avg: '$rating' }, n: { $sum: 1 } } }
    ]);
    await Equipment.findByIdAndUpdate(id, {
      averageRating: Math.round(stats.avg * 10) / 10,
      ratingsQuantity: stats.n
    });
  }
  console.log(`Demo reviews: ${created} created, ${bookings.length - created} already existed`);
};

// Maintenance records and damage reports on demo equipment not used by the bookings.
const seedDemoMaintenance = async (manager, customers) => {
  const equipment = await Equipment.find({
    manager: manager._id,
    availabilityStatus: 'available',
    name: /^Demo Seed /
  }).sort('name').skip(8).limit(6);
  if (equipment.length < 6) return;

  const today = utcToday();
  const day = (offset) => new Date(today.getTime() + offset * DAY_MS);

  const maintenance = [
    ['Demo: Annual service', 'scheduled', 10, 11, 120],
    ['Demo: Replace worn parts', 'in-progress', -1, 1, 340],
    ['Demo: Safety inspection', 'completed', -20, -19, 80],
    ['Demo: Calibration (cancelled)', 'cancelled', 5, 6, 0]
  ];
  let mCreated = 0;
  for (let i = 0; i < maintenance.length; i += 1) {
    const [title, status, start, end, cost] = maintenance[i];
    if (await Maintenance.findOne({ title, manager: manager._id })) continue;
    const record = {
      equipment: equipment[i]._id,
      manager: manager._id,
      title,
      description: 'Demo maintenance record created by the seed script.',
      startDate: day(start),
      endDate: day(end),
      status,
      cost
    };
    if (status === 'completed') record.completedAt = day(end);
    if (status === 'cancelled') record.cancelledAt = today;
    await Maintenance.create(record);
    mCreated += 1;
  }

  const damages = [
    ['Demo: Scratched casing', 'minor', 'reported', 0],
    ['Demo: Motor overheating', 'moderate', 'investigating', 0],
    ['Demo: Broken handle', 'moderate', 'repairing', 60],
    ['Demo: Cracked housing', 'severe', 'resolved', 450]
  ];
  let dCreated = 0;
  for (let i = 0; i < damages.length; i += 1) {
    const [title, severity, status, repairCost] = damages[i];
    if (await DamageReport.findOne({ title })) continue;
    const record = {
      equipment: equipment[(i + 2) % equipment.length]._id,
      reportedBy: i % 2 === 0 ? manager._id : customers[0]._id,
      title,
      description: 'Demo damage report created by the seed script.',
      severity,
      status,
      repairCost
    };
    if (status === 'resolved') record.resolvedAt = today;
    await DamageReport.create(record);
    dCreated += 1;
  }
  console.log(`Demo maintenance: ${mCreated} created; damage reports: ${dCreated} created`);
};

// Demo customers and bookings in every status, so the customer and manager
// screens and the analytics have data. Safe to run again: customers are
// matched by email, bookings by (customer, equipment, start date), and an
// existing record is never changed. Dates are relative to today.
const seedDemoBookings = async (manager) => {
  const demoPassword = process.env.DEMO_PASSWORD || 'DemoPass123';
  const customers = [];
  for (const [name, email] of [
    ['Demo Customer Sara', 'demo.sara@example.com'],
    ['Demo Customer Omar', 'demo.omar@example.com'],
    ['Demo Customer Mona', 'demo.mona@example.com']
  ]) {
    let user = await User.findOne({ email });
    if (!user) user = await User.create({ name, email, password: demoPassword });
    customers.push(user);
  }

  const equipment = await Equipment.find({
    manager: manager._id,
    availabilityStatus: 'available',
    name: /^Demo Seed /
  }).sort('name').limit(8);
  if (equipment.length < 8) {
    console.log('Not enough demo equipment for demo bookings, skipping');
    return;
  }

  const today = utcToday();
  const day = (offset) => new Date(today.getTime() + offset * DAY_MS);

  // [status, start offset, end offset, quantity]
  const plan = [
    ['pending', 3, 5, 1],
    ['pending', 7, 10, 1],
    ['approved', 1, 4, 1],
    ['active', -2, 2, 1],
    ['active', -6, -1, 1], // overdue
    ['returned', -10, -7, 1],
    ['closed', -20, -15, 1],
    ['closed', -30, -25, 1],
    ['closed', -45, -40, 2],
    ['returned', -14, -12, 1],
    ['cancelled', 12, 14, 1]
  ];

  let created = 0;
  for (let i = 0; i < plan.length; i += 1) {
    const [status, startOffset, endOffset, quantity] = plan[i];
    const item = equipment[i % equipment.length];
    const customer = customers[i % customers.length];
    const startDate = day(startOffset);
    const endDate = day(endOffset);

    const exists = await Booking.findOne({ customer: customer._id, equipment: item._id, startDate });
    if (exists) continue;

    const rentalDays = Math.max(Math.round((endDate - startDate) / DAY_MS), 1);
    const rentalAmount = rentalDays * item.dailyRate * quantity;
    const record = {
      equipment: item._id,
      customer: customer._id,
      manager: manager._id,
      startDate,
      endDate,
      quantity,
      rentalDays,
      dailyRate: item.dailyRate,
      deposit: item.deposit,
      rentalAmount,
      totalAmount: rentalAmount + item.deposit * quantity,
      status
    };
    if (['approved', 'active', 'returned', 'closed'].includes(status)) record.approvedAt = day(startOffset - 1);
    if (['active', 'returned', 'closed'].includes(status)) record.activatedAt = startDate;
    if (['returned', 'closed'].includes(status)) record.returnedAt = endDate;
    if (status === 'closed') record.closedAt = endDate;
    if (status === 'cancelled') {
      record.cancelledAt = today;
      record.cancellationReason = 'Demo cancellation';
    }
    await Booking.create(record);
    created += 1;
  }
  console.log(`Demo bookings: ${created} created, ${plan.length - created} already existed`);

  await seedDemoReviews(customers);
  await seedDemoMaintenance(manager, customers);
  console.log(`Demo customers (password ${process.env.DEMO_PASSWORD ? 'from DEMO_PASSWORD' : 'DemoPass123'}): ${customers.map((c) => c.email).join(', ')}`);
};

const seedEquipment = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seeding is disabled in production');
  }

  const { uri, dbName } = getDatabaseConfig();
  await mongoose.connect(uri, { dbName });

  await ensureManager();

  const manager = await User.findOne({ role: 'manager' });
  if (!manager) {
    throw new Error(
      'No manager account found. Set MANAGER_NAME, MANAGER_EMAIL and MANAGER_PASSWORD in config.env, or change a user role to manager, then run the seed again'
    );
  }

  const records = Array.from({ length: 50 }, (_, index) => {
    const baseName = equipmentNames[index % equipmentNames.length];
    const category = categories[index % categories.length];

    return {
      name: `Demo Seed ${baseName} ${index + 1}`,
      description: `Reliable ${baseName.toLowerCase()} available for rental.`,
      category,
      specifications: {
        brand: 'Demo Brand',
        model: `MODEL-${String(index + 1).padStart(3, '0')}`,
        condition: 'Good'
      },
      images: [],
      dailyRate: 20 + ((index * 7) % 180),
      deposit: 100 + ((index * 25) % 500),
      quantity: 1 + (index % 5),
      availabilityStatus: index % 10 === 0 ? 'maintenance' : 'available',
      active: true,
      manager: manager._id
    };
  });

  for (const record of records) {
    await Equipment.updateOne(
      { name: record.name, manager: record.manager },
      { $set: record },
      { upsert: true }
    );
  }
  console.log(`Seeded or updated 50 reproducible demo equipment records for manager ${manager.email}`);

  await seedDemoBookings(manager);
};

seedEquipment()
  .then(() => mongoose.disconnect())
  .catch(async (error) => {
    console.error(error.message);
    await mongoose.disconnect();
    process.exit(1);
  });
