const express = require('express');
const morgan = require('morgan');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');

const AppError = require('./utils/AppError');
const globalErrorHandler = require('./middlewares/error');
const swaggerSpec = require('./utils/swagger');

const app = express();

app.use(helmet());

const allowedOrigins = (process.env.CLIENT_URL || process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new AppError('Origin is not allowed by CORS', 403));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

app.use((req, res, next) => {
  const containsUnsafeMongoKey = (value) => {
    if (!value || typeof value !== 'object') return false;
    return Object.keys(value).some((key) => {
      if (key.startsWith('$') || key.includes('.')) return true;
      return containsUnsafeMongoKey(value[key]);
    });
  };

  if (containsUnsafeMongoKey(req.body) || containsUnsafeMongoKey(req.query)) {
    return next(new AppError('Invalid request data', 400));
  }
  next();
});

const limiter = rateLimit({
  max: process.env.NODE_ENV === 'development' ? 1000 : 100,
  windowMs: 15 * 60 * 1000,
  standardHeaders: true,
  legacyHeaders: false,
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
