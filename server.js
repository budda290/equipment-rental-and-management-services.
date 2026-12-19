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

const { getDatabaseConfig } = require('./utils/db');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'replace-with-a-long-random-secret') {
  console.error('Missing required JWT configuration');
  process.exit(1);
}

let dbConfig;
try {
  dbConfig = getDatabaseConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const startServer = async () => {
  try {
    await mongoose.connect(dbConfig.uri, { dbName: dbConfig.dbName });
    console.log(`MongoDB connected (${dbConfig.dbName})`);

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
