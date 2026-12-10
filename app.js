const express = require('express');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');

const AppError = require('./utils/AppError');
const globalErrorHandler = require('./middlewares/error');
const swaggerSpec = require('./utils/swagger');

const app = express();

app.use(helmet());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

app.use((req, res, next) => {
  const sanitize = (value) => {
    if (typeof value === 'string') {
      return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;');
    }
    if (Array.isArray(value)) return value.map(sanitize);
    if (!value || typeof value !== 'object') return value;

    return Object.keys(value).reduce((safe, key) => {
      const safeKey = key.replace(/^[$]/, '').replaceAll('.', '_');
      safe[safeKey] = sanitize(value[key]);
      return safe;
    }, {});
  };

  if (req.body && typeof req.body === 'object') req.body = sanitize(req.body);
  if (req.params && typeof req.params === 'object') {
    Object.assign(req.params, sanitize(req.params));
  }

  next();
});

const limiter = rateLimit({
  max: 100,
  windowMs: 15 * 60 * 1000,
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api', limiter);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

const healthRouter = require('./routes/healthRoutes');
const authRouter = require('./routes/authRoutes');
const equipmentRouter = require('./routes/equipmentRoutes');
const bookingRouter = require('./routes/bookingRoutes');
const maintenanceRouter = require('./routes/maintenanceRoutes');
const reviewRouter = require('./routes/reviewRoutes');
const analyticsRouter = require('./routes/analyticsRoutes');
const notificationRouter = require('./routes/notificationRoutes');

app.use('/api/v1/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/equipment', equipmentRouter);
app.use('/api/v1/bookings', bookingRouter);
app.use('/api/v1', maintenanceRouter);
app.use('/api/v1', reviewRouter);
app.use('/api/v1', analyticsRouter);
app.use('/api/v1', notificationRouter);

app.all('/{*splat}', (req, res, next) => {
  next(new AppError(`Cannot find ${req.originalUrl} on this server`, 404));
});

app.use(globalErrorHandler);

module.exports = app;
