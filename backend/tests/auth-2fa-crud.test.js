// Integration tests: registration, e-mail verification, JWT, CRUD, 2FA (TOTP + e-mail), data isolation.
// Needs the running API and the same DB_* / JWT_SECRET variables the API uses:
//   API_URL (default http://localhost:5000/api), DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET,
//   ADMIN_EMAIL / ADMIN_PASSWORD (the admin created by the API; the admin test is skipped when they are not set)
// The test signs the e-mail verification token itself, so it does not need a real mailbox.
const test = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { authenticator } = require('otplib');
const { Pool } = require('pg');

const API = process.env.API_URL || 'http://localhost:5000/api';
const db = new Pool({
  host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
});
authenticator.options = { window: 1 };

async function call(method, path, body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  return { status: res.status, data };
}

const stamp = Date.now();
const mkUser = (tag) => ({ full_name: `Test ${tag}`, email: `test_${tag}_${stamp}@example.com`, password: 'Password123!' });
const A = mkUser('a');
const B = mkUser('b');

async function registerAndVerify(u) {
  const reg = await call('POST', '/auth/register', u);
  assert.strictEqual(reg.status, 201, JSON.stringify(reg.data));
  const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [u.email]);
  u.id = rows[0].id;
  const token = jwt.sign({ id: u.id, purpose: 'verify' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  assert.strictEqual((await call('GET', `/auth/verify-email?token=${token}`)).status, 200);
}

test.after(async () => {
  await db.query('DELETE FROM users WHERE email LIKE $1', [`test\\_%\\_${stamp}@example.com`]);
  await db.end();
});

test('registration stores a bcrypt hash and the account starts unverified', async () => {
  const reg = await call('POST', '/auth/register', A);
  assert.strictEqual(reg.status, 201);
  const { rows } = await db.query('SELECT password_hash, is_verified FROM users WHERE email = $1', [A.email]);
  assert.strictEqual(rows[0].is_verified, false);
  assert.notStrictEqual(rows[0].password_hash, A.password);
  assert.ok(rows[0].password_hash.startsWith('$2'), 'password must be a bcrypt hash');
  assert.strictEqual((await call('POST', '/auth/register', A)).status, 409, 'duplicate e-mail');
});

test('login is blocked until the e-mail is verified, then returns a JWT', async () => {
  const blocked = await call('POST', '/auth/login', { email: A.email, password: A.password });
  assert.strictEqual(blocked.status, 403);
  assert.strictEqual(blocked.data.code, 'NOT_VERIFIED');

  const bad = await call('GET', '/auth/verify-email?token=garbage');
  assert.strictEqual(bad.status, 400);
  const wrongPurpose = jwt.sign({ id: 1, purpose: 'access' }, process.env.JWT_SECRET);
  assert.strictEqual((await call('GET', `/auth/verify-email?token=${wrongPurpose}`)).status, 400);

  const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [A.email]);
  A.id = rows[0].id;
  const token = jwt.sign({ id: A.id, purpose: 'verify' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  assert.strictEqual((await call('GET', `/auth/verify-email?token=${token}`)).status, 200);

  const login = await call('POST', '/auth/login', { email: A.email, password: A.password });
  assert.strictEqual(login.status, 200);
  assert.strictEqual(login.data.twoFactorRequired, false);
  assert.ok(login.data.token);
  A.token = login.data.token;

  const me = await call('GET', '/auth/me', null, A.token);
  assert.strictEqual(me.status, 200);
  assert.strictEqual(me.data.user.email, A.email);
  assert.strictEqual(me.data.user.twofa_enabled, false);
  assert.strictEqual((await call('GET', '/auth/me', null, 'not.a.token')).status, 401);
});

test('an e-mail verification token cannot be used as an access token', async () => {
  const t = jwt.sign({ id: A.id, purpose: 'verify' }, process.env.JWT_SECRET);
  assert.strictEqual((await call('GET', '/auth/me', null, t)).status, 401);
});

test('CRUD on my own inquiries (create, read, update, delete) hits the database', async () => {
  const created = await call('POST', '/inquiries', { message: 'Is the BMW still available?' }, A.token);
  assert.strictEqual(created.status, 201);
  const id = created.data.id;
  const inDb = await db.query('SELECT message FROM inquiries WHERE id = $1', [id]);
  assert.strictEqual(inDb.rows[0].message, 'Is the BMW still available?');

  const list = await call('GET', '/inquiries/mine', null, A.token);
  assert.ok(list.data.some((i) => i.id === id));

  const upd = await call('PUT', `/inquiries/${id}`, { message: 'Updated: can I test drive it?' }, A.token);
  assert.strictEqual(upd.status, 200);
  assert.strictEqual((await db.query('SELECT message FROM inquiries WHERE id = $1', [id])).rows[0].message, 'Updated: can I test drive it?');
  assert.strictEqual((await call('PUT', `/inquiries/${id}`, { message: 'x' }, A.token)).status, 400, 'validation');

  // another user cannot touch it
  await registerAndVerify(B);
  B.token = (await call('POST', '/auth/login', { email: B.email, password: B.password })).data.token;
  assert.strictEqual((await call('PUT', `/inquiries/${id}`, { message: 'hacked message' }, B.token)).status, 404);
  assert.strictEqual((await call('DELETE', `/inquiries/${id}`, null, B.token)).status, 404);
  assert.strictEqual((await call('GET', '/inquiries/mine', null, B.token)).data.length, 0);

  assert.strictEqual((await call('DELETE', `/inquiries/${id}`, null, A.token)).status, 200);
  assert.strictEqual((await db.query('SELECT 1 FROM inquiries WHERE id = $1', [id])).rowCount, 0);
  assert.strictEqual((await call('DELETE', `/inquiries/${id}`, null, A.token)).status, 404);
  assert.strictEqual((await call('POST', '/inquiries', { message: 'no token here' })).status, 401);
});

test('favorites and profile CRUD; users cannot access other accounts', async () => {
  assert.strictEqual((await call('POST', '/favorites/1', null, A.token)).status, 201);
  assert.ok((await call('GET', '/favorites', null, A.token)).data.some((c) => c.id === 1));
  assert.strictEqual((await call('DELETE', '/favorites/1', null, A.token)).status, 200);

  const upd = await call('PUT', `/users/${A.id}`, { full_name: 'Renamed User' }, A.token);
  assert.strictEqual(upd.data.user.full_name, 'Renamed User');
  assert.strictEqual((await call('GET', `/users/${B.id}`, null, A.token)).status, 403);
  assert.strictEqual((await call('PUT', `/users/${B.id}`, { full_name: 'Hacked' }, A.token)).status, 403);
  assert.strictEqual((await call('DELETE', `/users/${B.id}`, null, A.token)).status, 403);
  assert.strictEqual((await call('GET', '/admin/stats', null, A.token)).status, 403);
});

test('admin can create, update and delete cars; normal users cannot', { skip: !process.env.ADMIN_PASSWORD && 'set ADMIN_EMAIL and ADMIN_PASSWORD' }, async () => {
  const car = { brand: 'TestBrand', model: 'T1', year: 2024, price: 12345, mileage: 10, fuel_type: 'Petrol',
    transmission: 'Manual', engine: '1.0L', body_type: 'Sedan', description: 'test car' };
  assert.strictEqual((await call('POST', '/cars', car, A.token)).status, 403);

  const admin = await call('POST', '/auth/login', {
    email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  assert.strictEqual(admin.status, 200, JSON.stringify(admin.data));
  assert.strictEqual(admin.data.twoFactorRequired, false);
  const t = admin.data.token;

  const created = await call('POST', '/cars', car, t);
  assert.strictEqual(created.status, 201, JSON.stringify(created.data));
  const id = created.data.id;
  assert.strictEqual((await call('PUT', `/cars/${id}`, { ...car, price: 999 }, t)).status, 200);
  assert.strictEqual(Number((await db.query('SELECT price FROM cars WHERE id = $1', [id])).rows[0].price), 999);
  assert.strictEqual((await call('DELETE', `/cars/${id}`, null, t)).status, 200);
  assert.strictEqual((await call('GET', `/cars/${id}`)).status, 404);
});

test('2FA with an authenticator app (TOTP): setup, enable, login, replay protection, disable', async () => {
  // not enabled yet -> cannot enable without setup / with a wrong code
  assert.strictEqual((await call('POST', '/auth/2fa/enable', { method: 'totp', code: '123456' }, A.token)).status, 400);

  const setup = await call('POST', '/auth/2fa/setup', { method: 'totp' }, A.token);
  assert.strictEqual(setup.status, 200);
  assert.ok(setup.data.secret && setup.data.otpauth.startsWith('otpauth://totp/') && setup.data.qr.startsWith('data:image/png'));
  const secret = setup.data.secret;

  // the secret is stored encrypted, not in plain text
  const stored = (await db.query('SELECT twofa_pending_secret FROM users WHERE id = $1', [A.id])).rows[0].twofa_pending_secret;
  assert.ok(stored && !stored.includes(secret));

  assert.strictEqual((await call('POST', '/auth/2fa/enable', { method: 'totp', code: '000000' }, A.token)).status, 401);
  const code1 = authenticator.generate(secret);
  const en = await call('POST', '/auth/2fa/enable', { method: 'totp', code: code1 }, A.token);
  assert.strictEqual(en.status, 200, JSON.stringify(en.data));
  assert.strictEqual(en.data.user.twofa_enabled, true);
  assert.strictEqual(en.data.user.twofa_method, 'totp');
  assert.strictEqual((await call('POST', '/auth/2fa/setup', { method: 'totp' }, A.token)).status, 400, 'already enabled');

  // login now needs the second factor: no JWT after the password step
  const login = await call('POST', '/auth/login', { email: A.email, password: A.password });
  assert.strictEqual(login.data.twoFactorRequired, true);
  assert.strictEqual(login.data.method, 'totp');
  assert.ok(!login.data.token && login.data.pending_token);
  assert.strictEqual((await call('GET', '/auth/me', null, login.data.pending_token)).status, 401, 'pending token is not an access token');

  assert.strictEqual((await call('POST', '/auth/verify-otp', { pending_token: login.data.pending_token, code: '000000' })).status, 401);
  assert.strictEqual((await call('POST', '/auth/verify-otp', { pending_token: 'bad', code: '123456' })).status, 401);

  // code1 was already used when enabling -> replay is rejected
  assert.strictEqual((await call('POST', '/auth/verify-otp', { pending_token: login.data.pending_token, code: code1 })).status, 401);

  // a code from the next 30-second step is accepted (clock drift window)
  authenticator.options = { window: 1, epoch: Date.now() + 30000 };
  const next = authenticator.generate(secret);
  authenticator.options = { window: 1 };
  const ok = await call('POST', '/auth/verify-otp', { pending_token: login.data.pending_token, code: next });
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.data));
  assert.strictEqual((await call('GET', '/auth/me', null, ok.data.token)).status, 200);
  assert.strictEqual((await call('POST', '/auth/verify-otp', { pending_token: login.data.pending_token, code: next })).status, 401, 'second use fails');

  // brute force: 5 wrong guesses lock the login attempt
  const l2 = await call('POST', '/auth/login', { email: A.email, password: A.password });
  for (let i = 0; i < 5; i++) await call('POST', '/auth/verify-otp', { pending_token: l2.data.pending_token, code: '111111' });
  assert.strictEqual((await call('POST', '/auth/verify-otp', { pending_token: l2.data.pending_token, code: authenticator.generate(secret) })).status, 429);

  // disable: needs password + a valid code (time is simulated by resetting the replay counter)
  await db.query('UPDATE users SET twofa_last_step = NULL WHERE id = $1', [A.id]);
  assert.strictEqual((await call('POST', '/auth/2fa/disable', { password: 'wrong-password', code: authenticator.generate(secret) }, ok.data.token)).status, 400);
  assert.strictEqual((await call('POST', '/auth/2fa/disable', { password: A.password }, ok.data.token)).status, 401, 'code required');
  const dis = await call('POST', '/auth/2fa/disable', { password: A.password, code: authenticator.generate(secret) }, ok.data.token);
  assert.strictEqual(dis.status, 200, JSON.stringify(dis.data));
  assert.strictEqual(dis.data.user.twofa_enabled, false);
  const row = (await db.query('SELECT twofa_secret FROM users WHERE id = $1', [A.id])).rows[0];
  assert.strictEqual(row.twofa_secret, null);
  assert.strictEqual((await call('POST', '/auth/login', { email: A.email, password: A.password })).data.twoFactorRequired, false);
});

test('2FA by e-mail code: setup, enable, login, disable', async () => {
  const setup = await call('POST', '/auth/2fa/setup', { method: 'email' }, B.token);
  assert.strictEqual(setup.status, 200);
  // The real code is only e-mailed (and stored as a hash). Replace the hash with a known code for the test.
  const setCode = async (code) => db.query('UPDATE otp SET otp_hash = $1 WHERE user_id = $2', [await bcrypt.hash(code, 4), B.id]);
  await setCode('424242');
  assert.strictEqual((await call('POST', '/auth/2fa/enable', { method: 'email', code: '000000' }, B.token)).status, 401);
  const en = await call('POST', '/auth/2fa/enable', { method: 'email', code: '424242' }, B.token);
  assert.strictEqual(en.status, 200, JSON.stringify(en.data));
  assert.strictEqual(en.data.user.twofa_method, 'email');

  const login = await call('POST', '/auth/login', { email: B.email, password: B.password });
  assert.strictEqual(login.data.twoFactorRequired, true);
  assert.strictEqual(login.data.method, 'email');
  await setCode('135790');
  assert.strictEqual((await call('POST', '/auth/verify-otp', { pending_token: login.data.pending_token, code: '000000' })).status, 401);
  const ok = await call('POST', '/auth/verify-otp', { pending_token: login.data.pending_token, code: '135790' });
  assert.strictEqual(ok.status, 200, JSON.stringify(ok.data));
  assert.strictEqual((await call('POST', '/auth/verify-otp', { pending_token: login.data.pending_token, code: '135790' })).status, 401, 'one-time code');

  assert.strictEqual((await call('POST', '/auth/2fa/disable', { password: B.password }, ok.data.token)).status, 200);
  assert.strictEqual((await call('POST', '/auth/login', { email: B.email, password: B.password })).data.twoFactorRequired, false);
});

test('deleting an account removes the user and their data', async () => {
  assert.strictEqual((await call('DELETE', `/users/${B.id}`, null, B.token)).status, 200);
  assert.strictEqual((await db.query('SELECT 1 FROM users WHERE id = $1', [B.id])).rowCount, 0);
  assert.strictEqual((await call('GET', '/auth/me', null, B.token)).status, 401);
});
