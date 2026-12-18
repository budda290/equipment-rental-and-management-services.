# Equipment Rental and Management Services

Backend API for equipment inventory, bookings, authentication, maintenance, damage reports, reviews, analytics, and notifications.

## Requirements

- Node.js 18 or newer
- MongoDB or MongoDB Atlas
- npm

## Installation

```bash
npm install
cp config.env.example config.env
```

Set real values in `config.env`. Never commit `config.env` or credentials.

## Configuration

Required variables:

- `DATABASE`: MongoDB connection template containing `<PASSWORD>` and optionally `<DB_NAME>`
- `DATABASE_PASSWORD`: MongoDB password
- `DATABASE_NAME_DEVELOPMENT` / `DATABASE_NAME_PRODUCTION`: database names
- `JWT_SECRET`: a long random secret
- `JWT_EXPIRES_IN`: JWT lifetime, such as `90d`
- `CLIENT_URL`: primary frontend origin; may also be a comma-separated list
- `CORS_ORIGINS`: fallback comma-separated frontend origins
- `FRONTEND_RESET_URL`: frontend password-reset route; the reset token is appended

The API reads JWTs from the `Authorization: Bearer <token>` header. It does not use cookies or require `cookie-parser`.

Email variables are optional for development only when email features are not exercised.

## Run

```bash
npm run dev
npm start
```

Swagger UI is available at `http://localhost:3000/api-docs`.

## Demo Seed

Create a manager account first, assign that account the `manager` role, then run:

```bash
npm run seed
```

Seeding is disabled in production and uses reproducible upserts for demo equipment.

## Tests

```bash
npm test
```

## API Overview

- `/api/v1/auth`: signup, login, password reset, and authenticated user
- `/api/v1/equipment`: equipment CRUD and filtering
- `/api/v1/bookings`: booking lifecycle and customer/manager views
- `/api/v1/maintenance`: maintenance scheduling
- `/api/v1/damage-reports`: damage reporting and resolution
- `/api/v1/reviews`: equipment reviews
- `/api/v1/analytics`: manager/admin analytics
- `/api/v1/notifications`: notifications
