const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, 'config.env') });

const User = require('./models/User');
const Equipment = require('./models/Equipment');
const Booking = require('./models/Booking');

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
