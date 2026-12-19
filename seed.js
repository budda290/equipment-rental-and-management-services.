const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, 'config.env') });

const User = require('./models/User');
const Equipment = require('./models/Equipment');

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
};

seedEquipment()
  .then(() => mongoose.disconnect())
  .catch(async (error) => {
    console.error(error.message);
    await mongoose.disconnect();
    process.exit(1);
  });
