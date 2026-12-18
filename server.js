const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, 'config.env') });

process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION! Shutting down...');
  console.error(err.name, err.message);
  process.exit(1);
});

const app = require('./app');

const databaseName =
  process.env.NODE_ENV === 'production'
    ? process.env.DATABASE_NAME_PRODUCTION
    : process.env.DATABASE_NAME_DEVELOPMENT;

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'replace-with-a-long-random-secret') {
  console.error('Missing required JWT configuration');
  process.exit(1);
}

if (!process.env.DATABASE || !process.env.DATABASE_PASSWORD || !databaseName) {
  console.error('Missing required database configuration');
  process.exit(1);
}

const configuredDatabase = process.env.DATABASE.trim();
if (
  configuredDatabase.includes('<PASSWORD>') ||
  configuredDatabase.includes('<DB_NAME>') ||
  configuredDatabase.includes('<cluster>')
) {
  console.error(
    'Incomplete database configuration: replace all placeholders in DATABASE'
  );
  process.exit(1);
}

let DB = configuredDatabase;

if (DB.includes('<PASSWORD>')) {
  DB = DB.replace('<PASSWORD>', encodeURIComponent(process.env.DATABASE_PASSWORD));
}

if (DB.includes('<DB_NAME>')) {
  DB = DB.replace('<DB_NAME>', databaseName);
}

if (DB.includes('/?')) {
  DB = DB.replace('/?', `/${databaseName}?`);
}

const startServer = async () => {
  try {
    await mongoose.connect(DB);
    console.log(`MongoDB connected (${process.env.NODE_ENV} database)`);

    const port = process.env.PORT || 3000;
    const server = app.listen(port, () => {
      console.log(`API running on port ${port}...`);
    });

    process.on('unhandledRejection', (err) => {
      console.error('UNHANDLED REJECTION! Shutting down...');
      console.error(err.name, err.message);
      server.close(() => process.exit(1));
    });

    process.on('SIGTERM', () => {
      server.close(async () => {
        try {
          await mongoose.connection.close();
        } catch (err) {
          console.error('Error closing MongoDB connection:', err.message);
        } finally {
          process.exit(0);
        }
      });

      setTimeout(() => process.exit(1), 10_000).unref();
    });
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  }
};

startServer();
