// Smoke tests. Start the stack first (docker compose up --build), then run: npm test
// Set API_URL if the API is not at http://localhost:5000
const test = require('node:test');
const assert = require('node:assert');

const API = process.env.API_URL || 'http://localhost:5000/api';
const get = (path, headers = {}) => fetch(API + path, { headers });
const post = (path, body) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('health check', async () => {
  assert.strictEqual((await get('/health')).status, 200);
});

test('GET /cars returns at least 12 seeded cars', async () => {
  const body = await (await get('/cars?limit=100')).json();
  assert.ok(body.total >= 12, `expected >= 12 cars, got ${body.total}`);
});

test('filters and sorting work', async () => {
  const body = await (await get('/cars?brand=Porsche&sort=price_desc')).json();
  assert.ok(body.data.length >= 1);
  assert.ok(body.data.every((c) => c.brand === 'Porsche'));
  const prices = body.data.map((c) => c.price);
  assert.deepStrictEqual(prices, [...prices].sort((a, b) => b - a));
});

test('unknown car returns 404', async () => {
  assert.strictEqual((await get('/cars/999999')).status, 404);
});

test('protected routes require a token', async () => {
  for (const path of ['/auth/me', '/favorites', '/inquiries/mine', '/admin/stats']) {
    assert.strictEqual((await get(path)).status, 401, path);
  }
});

test('creating a car without a token is rejected', async () => {
  assert.strictEqual((await post('/cars', { brand: 'X' })).status, 401);
});

test('login with wrong credentials fails', async () => {
  assert.strictEqual((await post('/auth/login', { email: 'nobody@example.com', password: 'wrongpass123' })).status, 401);
});

test('registration validates input', async () => {
  const res = await post('/auth/register', { full_name: 'A', email: 'not-an-email', password: '123' });
  assert.strictEqual(res.status, 400);
});
