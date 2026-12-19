// Email tests against a local SMTP server (smtp-server), so real messages are
// sent and inspected without any external mail account.

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-with-sufficient-length';
process.env.EMAIL_FROM = 'noreply@example.com';
process.env.MAILTRAP_HOST = '127.0.0.1';
delete process.env.FRONTEND_RESET_URL;

const { SMTPServer } = require('smtp-server');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../app');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');

jest.setTimeout(60_000);

let mongoServer;
let smtp;
const inbox = [];

const auth = (user) => ({
  Authorization: `Bearer ${jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' })}`
});
const isoDay = (offset) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return new Date(d.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
};
const waitForMail = async (count) => {
  for (let i = 0; i < 50 && inbox.length < count; i += 1) {
    await new Promise((r) => setTimeout(r, 50));
  }
};

let manager;
let customer;
let equipment;

beforeAll(async () => {
  smtp = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS'],
    onAuth(authData, session, cb) { cb(null, { user: authData.username }); },
    onData(stream, session, cb) {
      let raw = '';
      stream.on('data', (chunk) => { raw += chunk.toString(); });
      stream.on('end', () => {
        inbox.push({ to: session.envelope.rcptTo.map((r) => r.address), raw });
        cb();
      });
    }
  });
  await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));
  process.env.MAILTRAP_PORT = String(smtp.server.address().port);

  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongoServer = await MongoMemoryServer.create();
    uri = mongoServer.getUri();
  }
  await mongoose.connect(uri, {
    dbName: 'equipment_rental_email_test',
    runtimeAdapters: { os: require('os') }
  });
  await mongoose.connection.dropDatabase();
  await Promise.all([User.init(), Equipment.init(), Booking.init()]);

  [manager, customer] = await User.create([
    { name: 'Manager', email: 'manager@example.com', password: 'Password123', role: 'manager' },
    { name: 'Mail Customer', email: 'mail.customer@example.com', password: 'Password123' }
  ]);
  equipment = await Equipment.create({
    name: 'Generator', description: 'Email test item', category: 'construction',
    dailyRate: 30, deposit: 50, quantity: 5, manager: manager._id
  });
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (mongoServer) await mongoServer.stop();
  await new Promise((resolve) => smtp.close(resolve));
});

beforeEach(() => { inbox.length = 0; });

it('approving a booking emails the customer and reports emailSent: true', async () => {
  const created = await request(app).post('/api/v1/bookings').set(auth(customer))
    .send({ equipmentId: equipment._id.toString(), startDate: isoDay(1), endDate: isoDay(3) });
  const id = created.body.data.booking._id;

  const approved = await request(app).patch(`/api/v1/bookings/${id}/approve`).set(auth(manager));
  expect(approved.status).toBe(200);
  expect(approved.body.emailSent).toBe(true);

  await waitForMail(1);
  expect(inbox).toHaveLength(1);
  expect(inbox[0].to).toEqual(['mail.customer@example.com']);
  expect(inbox[0].raw).toMatch(/Subject: Your booking has been approved/);
  expect(inbox[0].raw).toContain(id);
});

it('forgot password emails a working reset link', async () => {
  const res = await request(app).post('/api/v1/auth/forgotPassword')
    .send({ email: 'mail.customer@example.com' });
  expect(res.status).toBe(200);

  await waitForMail(1);
  const match = inbox[0].raw.replace(/=\r?\n/g, '').match(/resetPassword\/([a-f0-9]{64})/);
  expect(match).not.toBeNull();

  const reset = await request(app).patch(`/api/v1/auth/resetPassword/${match[1]}`)
    .send({ password: 'NewPassword123', passwordConfirm: 'NewPassword123' });
  expect(reset.status).toBe(200);

  const login = await request(app).post('/api/v1/auth/login')
    .send({ email: 'mail.customer@example.com', password: 'NewPassword123' });
  expect(login.status).toBe(200);

  // The same token cannot be used twice.
  const again = await request(app).patch(`/api/v1/auth/resetPassword/${match[1]}`)
    .send({ password: 'Another12345', passwordConfirm: 'Another12345' });
  expect(again.status).toBe(400);
});

it('rental alerts email due-soon and overdue customers', async () => {
  const base = {
    equipment: equipment._id, customer: customer._id, manager: manager._id,
    quantity: 1, rentalDays: 2, dailyRate: 30, deposit: 50, rentalAmount: 60, totalAmount: 110,
    status: 'active'
  };
  await Booking.create([
    { ...base, startDate: new Date(isoDay(-1)), endDate: new Date(isoDay(1)) },
    { ...base, startDate: new Date(isoDay(-5)), endDate: new Date(isoDay(-2)) }
  ]);

  const res = await request(app).post('/api/v1/notifications/rental-alerts').set(auth(manager));
  expect(res.status).toBe(200);
  expect(res.body.data).toEqual({ dueSent: 1, overdueSent: 1 });

  await waitForMail(2);
  const subjects = inbox.map((m) => m.raw.match(/Subject: (.*)/)[1].trim()).sort();
  expect(subjects).toEqual(['Equipment return reminder', 'Overdue equipment alert']);
});
