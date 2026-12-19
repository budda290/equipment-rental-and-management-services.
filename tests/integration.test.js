// Integration tests against a real MongoDB server.
//
// By default an isolated throwaway mongod is started with mongodb-memory-server,
// so these tests never touch the development or production database.
// To run them against another MongoDB server instead, set TEST_MONGODB_URI
// (a dedicated test database is used and dropped at the end).

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-with-sufficient-length';
process.env.JWT_EXPIRES_IN = '1h';
// Point email at a port where nothing listens, so every email send fails.
process.env.MAILTRAP_HOST = '127.0.0.1';
process.env.MAILTRAP_PORT = '9';
process.env.EMAIL_FROM = 'noreply@example.com';

const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');

const app = require('../app');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');

jest.setTimeout(60_000);

let mongoServer;
const tokenFor = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
const auth = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });

const todayUTC = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
};
const isoDay = (offsetDays) =>
  new Date(todayUTC().getTime() + offsetDays * 86_400_000).toISOString().slice(0, 10);

let manager;
let otherManager;
let customer;
let otherCustomer;
let equipment;

beforeAll(async () => {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongoServer = await MongoMemoryServer.create();
    uri = mongoServer.getUri();
  }
  await mongoose.connect(uri, {
    dbName: 'equipment_rental_integration_test',
    // Jest's module sandbox cannot run the driver's dynamic `import('os')`,
    // so hand it the os module directly. Not needed outside Jest.
    runtimeAdapters: { os: require('os') }
  });
  await mongoose.connection.dropDatabase();
  await Promise.all([User.init(), Equipment.init(), Booking.init()]);

  [manager, otherManager, customer, otherCustomer] = await User.create([
    { name: 'Manager One', email: 'manager1@example.com', password: 'Password123', role: 'manager' },
    { name: 'Manager Two', email: 'manager2@example.com', password: 'Password123', role: 'manager' },
    { name: 'Customer One', email: 'customer1@example.com', password: 'Password123' },
    { name: 'Customer Two', email: 'customer2@example.com', password: 'Password123' }
  ]);

  equipment = await Equipment.create({
    name: 'Test Concrete Mixer',
    description: 'Mixer used by the integration tests',
    category: 'construction',
    dailyRate: 50,
    deposit: 100,
    quantity: 2,
    manager: manager._id
  });
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (mongoServer) await mongoServer.stop();
});

describe('Authentication and role checks (server side)', () => {
  it('signup ignores a role sent by the client', async () => {
    const res = await request(app).post('/api/v1/auth/signup').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'Password123',
      passwordConfirm: 'Password123',
      role: 'manager'
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('customer');
    expect(res.body.token).toBeTruthy();
  });

  it('signup rejects mismatched passwords and invalid email', async () => {
    const mismatch = await request(app).post('/api/v1/auth/signup').send({
      name: 'A', email: 'a@example.com', password: 'Password123', passwordConfirm: 'Other123456'
    });
    expect(mismatch.status).toBe(400);

    const badEmail = await request(app).post('/api/v1/auth/signup').send({
      name: 'A', email: 'not-an-email', password: 'Password123', passwordConfirm: 'Password123'
    });
    expect(badEmail.status).toBe(400);
  });

  it('login rejects a wrong password and accepts the right one', async () => {
    const wrong = await request(app).post('/api/v1/auth/login')
      .send({ email: 'customer1@example.com', password: 'WrongPassword' });
    expect(wrong.status).toBe(401);

    const ok = await request(app).post('/api/v1/auth/login')
      .send({ email: 'customer1@example.com', password: 'Password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
  });

  it('/auth/me needs a valid Bearer token', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-real-token')).status).toBe(401);

    const me = await request(app).get('/api/v1/auth/me').set(auth(customer));
    expect(me.status).toBe(200);
  });

  it('customers cannot create equipment, managers can', async () => {
    const body = {
      name: 'Pressure Washer', description: 'Test', category: 'other',
      dailyRate: 10, deposit: 20, quantity: 1
    };
    expect((await request(app).post('/api/v1/equipment').send(body)).status).toBe(401);
    expect((await request(app).post('/api/v1/equipment').set(auth(customer)).send(body)).status).toBe(403);
    const created = await request(app).post('/api/v1/equipment').set(auth(manager)).send(body);
    expect(created.status).toBe(201);
  });

  it('equipment validation rejects bad data', async () => {
    const res = await request(app).post('/api/v1/equipment').set(auth(manager)).send({
      name: 'Bad', description: 'Bad', category: 'not-a-category', dailyRate: 10, deposit: 0, quantity: 1
    });
    expect(res.status).toBe(400);
  });

  it('a manager cannot edit another manager\'s equipment', async () => {
    const res = await request(app).patch(`/api/v1/equipment/${equipment._id}`)
      .set(auth(otherManager)).send({ dailyRate: 1 });
    expect(res.status).toBe(403);
  });

  it('customers are blocked from manager-only booking and analytics routes', async () => {
    expect((await request(app).get('/api/v1/bookings/managed').set(auth(customer))).status).toBe(403);
    expect((await request(app).get('/api/v1/analytics/monthly-revenue').set(auth(customer))).status).toBe(403);
  });
});

describe('Equipment query filters', () => {
  it('supports ?dailyRate[lte]= price filters and blocks $ operators in the query', async () => {
    const cheap = await request(app).get('/api/v1/equipment?dailyRate[lte]=60');
    expect(cheap.status).toBe(200);
    expect(cheap.body.results).toBeGreaterThan(0);
    expect(cheap.body.data.equipment.every((e) => e.dailyRate <= 60)).toBe(true);

    const none = await request(app).get('/api/v1/equipment?dailyRate[lt]=1');
    expect(none.body.results).toBe(0);

    const injected = await request(app).get('/api/v1/equipment?dailyRate[$gt]=0');
    expect(injected.status).toBe(400);
  });
});

describe('Booking validation', () => {
  it('rejects missing fields, bad dates, past dates and bad quantity', async () => {
    const post = (body) => request(app).post('/api/v1/bookings').set(auth(customer)).send(body);
    const id = equipment._id.toString();

    expect((await post({ equipmentId: id })).status).toBe(400);
    expect((await post({ equipmentId: id, startDate: 'nope', endDate: 'nope' })).status).toBe(400);
    expect((await post({ equipmentId: id, startDate: isoDay(3), endDate: isoDay(2) })).status).toBe(400);
    expect((await post({ equipmentId: id, startDate: isoDay(-2), endDate: isoDay(1) })).status).toBe(400);
    expect((await post({ equipmentId: id, startDate: isoDay(1), endDate: isoDay(2), quantity: 0 })).status).toBe(400);
    expect((await post({ equipmentId: id, startDate: isoDay(1), endDate: isoDay(2), quantity: 1.5 })).status).toBe(400);
  });

  it('blocks overbooking past the available quantity', async () => {
    const post = (quantity) => request(app).post('/api/v1/bookings').set(auth(otherCustomer))
      .send({ equipmentId: equipment._id.toString(), startDate: isoDay(10), endDate: isoDay(12), quantity });

    expect((await post(2)).status).toBe(201);
    const over = await post(1);
    expect(over.status).toBe(400);
    expect(over.body.message).toMatch(/Not enough equipment/);
  });

  it('only the owner or the equipment manager can view or cancel a booking', async () => {
    const created = await request(app).post('/api/v1/bookings').set(auth(customer))
      .send({ equipmentId: equipment._id.toString(), startDate: isoDay(20), endDate: isoDay(21) });
    const id = created.body.data.booking._id;

    expect((await request(app).get(`/api/v1/bookings/${id}`).set(auth(otherCustomer))).status).toBe(403);
    expect((await request(app).get(`/api/v1/bookings/${id}`).set(auth(otherManager))).status).toBe(403);
    expect((await request(app).patch(`/api/v1/bookings/${id}/cancel`).set(auth(otherCustomer))).status).toBe(403);
    expect((await request(app).patch(`/api/v1/bookings/${id}/approve`).set(auth(otherManager))).status).toBe(403);
    expect((await request(app).patch(`/api/v1/bookings/${id}/approve`).set(auth(customer))).status).toBe(403);
    expect((await request(app).get(`/api/v1/bookings/${id}`).set(auth(manager))).status).toBe(200);

    const cancelled = await request(app).patch(`/api/v1/bookings/${id}/cancel`).set(auth(customer))
      .send({ reason: 'Plans changed' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.booking.status).toBe('cancelled');
    expect(cancelled.body.data.booking.cancellationReason).toBe('Plans changed');

    // Cancelling again is refused, and a cancel without a body does not crash.
    const again = await request(app).patch(`/api/v1/bookings/${id}/cancel`).set(auth(customer));
    expect(again.status).toBe(400);
  });
});

describe('Booking lifecycle with a failing email server', () => {
  it('book -> approve -> activate -> return -> close, approval succeeds even if email fails', async () => {
    const created = await request(app).post('/api/v1/bookings').set(auth(customer))
      .send({ equipmentId: equipment._id.toString(), startDate: isoDay(0), endDate: isoDay(1) });
    expect(created.status).toBe(201);
    const id = created.body.data.booking._id;
    expect(created.body.data.booking.status).toBe('pending');
    expect(created.body.data.booking.totalAmount).toBe(50 + 100);

    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const approved = await request(app).patch(`/api/v1/bookings/${id}/approve`).set(auth(manager));
    errorSpy.mockRestore();
    expect(approved.status).toBe(200);
    expect(approved.body.data.booking.status).toBe('approved');
    expect(approved.body.emailSent).toBe(false);
    expect((await Booking.findById(id)).status).toBe('approved');

    // A second approve must be refused: the transition already happened.
    expect((await request(app).patch(`/api/v1/bookings/${id}/approve`).set(auth(manager))).status).toBe(400);

    const activated = await request(app).patch(`/api/v1/bookings/${id}/activate`).set(auth(manager));
    expect(activated.status).toBe(200);
    expect(activated.body.data.booking.status).toBe('active');

    // No request body, exactly like the frontend's Return button.
    const returned = await request(app).patch(`/api/v1/bookings/${id}/return`).set(auth(manager));
    expect(returned.status).toBe(200);
    expect(returned.body.data.booking.status).toBe('returned');

    const closed = await request(app).patch(`/api/v1/bookings/${id}/close`).set(auth(manager));
    expect(closed.status).toBe(200);
    expect(closed.body.data.booking.status).toBe('closed');

    const mine = await request(app).get('/api/v1/bookings/my').set(auth(customer));
    expect(mine.body.data.bookings.some((b) => b._id === id && b.status === 'closed')).toBe(true);
  });
});

describe('Analytics and review ratings', () => {
  it('shows a manager their own rentals in most-rented and utilization', async () => {
    const today = todayUTC();
    await Booking.create({
      equipment: equipment._id, customer: customer._id, manager: manager._id,
      startDate: new Date(today.getTime() - 5 * 86_400_000), endDate: new Date(today.getTime() - 3 * 86_400_000),
      quantity: 1, rentalDays: 2, dailyRate: 50, deposit: 100, rentalAmount: 100, totalAmount: 200,
      status: 'closed', returnedAt: new Date(today.getTime() - 3 * 86_400_000)
    });

    const path = '/api/v1/analytics';
    const mostOk = await request(app).get(`${path}/most-rented`).set(auth(manager));
    expect(mostOk.status).toBe(200);
    expect(mostOk.body.data.equipment.some((e) => e.name === 'Test Concrete Mixer')).toBe(true);

    const util = await request(app).get(`${path}/utilization`).set(auth(manager));
    expect(util.status).toBe(200);
    expect(util.body.data.equipment.length).toBeGreaterThan(0);

    // Another manager has no equipment of their own, so sees none of it.
    const other = await request(app).get(`${path}/utilization`).set(auth(otherManager));
    expect(other.body.data.equipment).toHaveLength(0);
  });

  it('unknown URLs are 404 for customers, not 403', async () => {
    const res = await request(app).get('/api/v1/no-such-route').set(auth(customer));
    expect(res.status).toBe(404);
  });

  it('updates the equipment rating after a review is posted', async () => {
    const closed = await Booking.findOne({ customer: customer._id, status: 'closed' });
    const res = await request(app).post('/api/v1/reviews').set(auth(customer)).send({
      equipmentId: equipment._id.toString(), bookingId: closed._id.toString(),
      rating: 4, comment: 'Solid machine, worked well.'
    });
    expect(res.status).toBe(201);
    const updated = await Equipment.findById(equipment._id);
    expect(updated.ratingsQuantity).toBe(1);
    expect(updated.averageRating).toBe(4);
  });
});

describe('Auth rate limit', () => {
  it('/auth/me is not counted against the strict login limit', async () => {
    for (let i = 0; i < 15; i += 1) {
      const res = await request(app).get('/api/v1/auth/me').set(auth(customer));
      expect(res.status).toBe(200);
    }
    const login = await request(app).post('/api/v1/auth/login')
      .send({ email: 'customer1@example.com', password: 'Password123' });
    expect(login.status).toBe(200);
  });
});

describe('Auth rate limit in development', () => {
  it('many logins, failed or not, are never blocked outside production', async () => {
    for (let i = 0; i < 25; i += 1) {
      const bad = await request(app).post('/api/v1/auth/login')
        .send({ email: 'customer1@example.com', password: 'WrongPassword' });
      expect(bad.status).toBe(401);
      const good = await request(app).post('/api/v1/auth/login')
        .send({ email: 'customer1@example.com', password: 'Password123' });
      expect(good.status).toBe(200);
    }
  });
});
