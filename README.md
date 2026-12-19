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

- `DATABASE`: persistent MongoDB connection string. `<PASSWORD>` is replaced by `DATABASE_PASSWORD` and `<DB_NAME>` by the database name. A local server works too, e.g. `mongodb://127.0.0.1:27017`
- `DATABASE_PASSWORD`: MongoDB password (only needed when `DATABASE` contains `<PASSWORD>`)
- `DATABASE_NAME_DEVELOPMENT` / `DATABASE_NAME_PRODUCTION`: database names
- `JWT_SECRET`: a long random secret
- `JWT_EXPIRES_IN`: JWT lifetime, such as `90d`
- `CLIENT_URL`: primary frontend origin; may also be a comma-separated list
- `CORS_ORIGINS`: extra comma-separated frontend origins (combined with `CLIENT_URL`; defaults to `http://localhost:5173` when both are empty)
- `MANAGER_NAME` / `MANAGER_EMAIL` / `MANAGER_PASSWORD`: optional, used only by `npm run seed` to create the first manager
- `FRONTEND_RESET_URL`: frontend password-reset route; the reset token is appended

The API reads JWTs from the `Authorization: Bearer <token>` header. It does not use cookies or require `cookie-parser`.

Email variables are optional for development only when email features are not exercised. Development uses the `MAILTRAP_*` settings and production the `BREVO_*` settings. If the username is left empty, the API sends without logging in, which suits a local mail catcher such as Mailpit.

## Run

```bash
npm run dev
npm start
```

Swagger UI is available at `http://localhost:3000/api-docs`.

Data is stored in the persistent MongoDB database from `config.env`; nothing is kept in memory.

## Demo Seed

```bash
npm run seed
```

The seed is safe to run more than once:

- If `MANAGER_EMAIL` and `MANAGER_PASSWORD` are set in your local `config.env`, it creates that manager account only if the email does not exist yet. An existing account is never changed.
- It then upserts 50 demo equipment records for the first manager.
- It also creates 3 demo customers (`demo.sara@example.com`, `demo.omar@example.com`, `demo.mona@example.com`, password `DemoPass123` or `DEMO_PASSWORD`) and 11 bookings covering every status (pending, approved, active, overdue, returned, closed, cancelled), a review for each returned or closed booking, 4 maintenance records and 4 damage reports. Existing records are never changed. Never seed a database that holds real data.

Seeding is disabled in production. Put real manager credentials only in your own untracked `config.env`, never in the repository.

## Tests

```bash
npm test
```

- `tests/api.test.js`: CORS, NoSQL-operator rejection, 404, and filter building.
- `tests/email.test.js`: sends real emails to a local test SMTP server and checks the booking-approved email, the password-reset link (used end to end), and rental alerts.
- `tests/integration.test.js`: runs the API against a real MongoDB server: signup/login, role checks, ownership checks, booking validation, overbooking, price filters, and the full booking lifecycle with a failing email server.

By default the integration tests start a throwaway MongoDB with `mongodb-memory-server` (downloaded on first run), so they never touch your real database. To use an existing MongoDB server instead, set `TEST_MONGODB_URI`, e.g. `TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test`. A database named `equipment_rental_integration_test` is created and dropped.

## Frontend

The React (Vite) frontend lives in `frontend/`.

```bash
cd frontend
npm ci
cp .env.example .env   # set VITE_API_URL if the API is not on http://localhost:3000/api/v1
npm run dev            # http://localhost:5173
```

`VITE_API_URL` is read at build time; only `VITE_*` variables reach the browser, so never put secrets there.

## Continuous Integration

`.github/workflows/ci.yml` runs `npm test` for the backend and `npm run lint` + `npm run build` for the frontend on every pull request and push to `main`.

## API Overview

- `/api/v1/auth`: signup, login, password reset, and authenticated user
- `/api/v1/equipment`: equipment CRUD and filtering
- `/api/v1/bookings`: booking lifecycle and customer/manager views
- `/api/v1/maintenance`: maintenance scheduling
- `/api/v1/damage-reports`: damage reporting and resolution
- `/api/v1/reviews`: equipment reviews
- `/api/v1/analytics`: manager/admin analytics
- `/api/v1/notifications`: notifications
