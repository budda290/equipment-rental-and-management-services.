process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-with-sufficient-length';

const request = require('supertest');
const app = require('../app');
const APIFeatures = require('../utils/APIFeatures');

describe('API security and query behavior', () => {
  it('allows configured frontend CORS origins', async () => {
    process.env.NODE_ENV = 'development';
    process.env.CLIENT_URL = 'http://localhost:5173';

    const response = await request(app)
      .options('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('rejects NoSQL operator keys in request bodies', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $ne: null }, password: 'test' });

    expect(response.status).toBe(400);
    expect(response.body.status).toBe('fail');
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const response = await request(app).get('/not-a-route');
    expect(response.status).toBe(404);
    expect(response.body.status).toBe('fail');
  });

  it('builds nested MongoDB operator filters', () => {
    const find = jest.fn(() => 'filtered-query');
    const features = new APIFeatures({ find }, { dailyRate: { lte: '100' } });
    features.filter();

    expect(find).toHaveBeenCalledWith({ dailyRate: { $lte: '100' } });
  });
});
