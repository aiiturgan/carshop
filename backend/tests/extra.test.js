// Extra tests: password change, resend-verification, input validation of 2FA endpoints, JWT tampering.
// Same environment variables as auth-2fa-crud.test.js.
const test = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const API = process.env.API_URL || 'http://localhost:5000/api';
const db = new Pool({
  host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
});
const call = async (method, path, body, token) => {
  const res = await fetch(API + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  let data = null; try { data = await res.json(); } catch { /* empty */ }
  return { status: res.status, data };
};
const u = { full_name: 'Extra Tester', email: `test_extra_${Date.now()}@example.com`, password: 'OldPassword1!' };
let token; let id;

test.after(async () => { await db.query('DELETE FROM users WHERE email = $1', [u.email]); await db.end(); });

test('setup: register, verify, login', async () => {
  assert.strictEqual((await call('POST', '/auth/register', u)).status, 201);
  id = (await db.query('SELECT id FROM users WHERE email = $1', [u.email])).rows[0].id;
  const v = jwt.sign({ id, purpose: 'verify' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  assert.strictEqual((await call('GET', `/auth/verify-email?token=${v}`)).status, 200);
  token = (await call('POST', '/auth/login', { email: u.email, password: u.password })).data.token;
  assert.ok(token);
});

test('expired verification link is rejected', async () => {
  const old = jwt.sign({ id, purpose: 'verify' }, process.env.JWT_SECRET, { expiresIn: -10 });
  assert.strictEqual((await call('GET', `/auth/verify-email?token=${old}`)).status, 400);
});

test('resend-verification gives the same answer for unknown and known e-mails', async () => {
  const a = await call('POST', '/auth/resend-verification', { email: 'nobody_here@example.com' });
  const b = await call('POST', '/auth/resend-verification', { email: u.email });
  assert.strictEqual(a.status, 200);
  assert.strictEqual(b.status, 200);
  assert.strictEqual(a.data.message, b.data.message);
});

test('password change needs the current password and the new one works', async () => {
  assert.strictEqual((await call('PUT', `/users/${id}`, { password: 'NewPassword2!', current_password: 'wrong' }, token)).status, 400);
  assert.strictEqual((await call('PUT', `/users/${id}`, { password: 'NewPassword2!', current_password: u.password }, token)).status, 200);
  assert.strictEqual((await call('POST', '/auth/login', { email: u.email, password: u.password })).status, 401);
  assert.strictEqual((await call('POST', '/auth/login', { email: u.email, password: 'NewPassword2!' })).status, 200);
});

test('2FA endpoints validate input and need a login', async () => {
  assert.strictEqual((await call('POST', '/auth/2fa/setup', { method: 'sms' }, token)).status, 400);
  assert.strictEqual((await call('POST', '/auth/2fa/setup', { method: 'totp' })).status, 401);
  assert.strictEqual((await call('POST', '/auth/2fa/enable', { method: 'totp', code: 'abc' }, token)).status, 400);
  assert.strictEqual((await call('POST', '/auth/2fa/disable', { password: u.password }, token)).status, 400, 'not enabled');
  assert.strictEqual((await call('POST', '/auth/verify-otp', { code: '123456' })).status, 400, 'pending token missing');
});

test('a token signed with another secret or with "alg: none" is rejected', async () => {
  const forged = jwt.sign({ id, purpose: 'access' }, 'some-other-secret');
  assert.strictEqual((await call('GET', '/auth/me', null, forged)).status, 401);
  const none = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url') + '.' +
    Buffer.from(JSON.stringify({ id, purpose: 'access' })).toString('base64url') + '.';
  assert.strictEqual((await call('GET', '/auth/me', null, none)).status, 401);
});

test('unknown routes return JSON 404 and the car list paginates', async () => {
  assert.strictEqual((await call('GET', '/does-not-exist')).status, 404);
  const p = await call('GET', '/cars?limit=5&page=2');
  assert.strictEqual(p.status, 200);
  assert.ok(p.data.data.length <= 5);
});
