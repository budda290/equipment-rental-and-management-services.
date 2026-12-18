const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, 'config.env') });

const User = require('./models/User');
const Equipment = require('./models/Equipment');

const databaseName =
  process.env.NODE_ENV === 'production'
    ? process.env.DATABASE_NAME_PRODUCTION
    : process.env.DATABASE_NAME_DEVELOPMENT;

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

const seedEquipment = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seeding is disabled in production');
  }

  if (!process.env.DATABASE || !process.env.DATABASE_PASSWORD || !databaseName) {
    throw new Error('Missing required database configuration');
  }

  let DB = process.env.DATABASE
    .replace('<PASSWORD>', encodeURIComponent(process.env.DATABASE_PASSWORD))
    .replace('<DB_NAME>', databaseName);

  if (DB.includes('/?')) {
    DB = DB.replace('/?', `/${databaseName}?`);
  }

  await mongoose.connect(DB);

  const manager = await User.findOne({ role: 'manager' });
  if (!manager) {
    throw new Error('Create a manager account or change a user role to manager before seeding');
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
