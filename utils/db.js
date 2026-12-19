// Builds the persistent MongoDB connection settings from config.env.
// Used by server.js and seed.js so both connect to the same database.

const getDatabaseName = () =>
  process.env.NODE_ENV === 'production'
    ? process.env.DATABASE_NAME_PRODUCTION
    : process.env.DATABASE_NAME_DEVELOPMENT;

const getDatabaseConfig = () => {
  const dbName = getDatabaseName();
  const configured = (process.env.DATABASE || '').trim();

  if (!configured || !dbName) {
    throw new Error(
      'Missing required database configuration (DATABASE and DATABASE_NAME_DEVELOPMENT/PRODUCTION)'
    );
  }

  let uri = configured;

  if (uri.includes('<PASSWORD>')) {
    if (!process.env.DATABASE_PASSWORD) {
      throw new Error('DATABASE contains <PASSWORD> but DATABASE_PASSWORD is empty');
    }
    uri = uri.replace('<PASSWORD>', encodeURIComponent(process.env.DATABASE_PASSWORD));
  }

  uri = uri.replace('<DB_NAME>', dbName);

  // Any placeholder left (e.g. <username>, <cluster>) means config.env was not filled in.
  if (/<[^>]+>/.test(uri)) {
    throw new Error('Incomplete database configuration: replace all placeholders in DATABASE');
  }

  // dbName is passed to mongoose.connect, so the URI works with or without a path.
  return { uri, dbName };
};

module.exports = { getDatabaseConfig, getDatabaseName };
