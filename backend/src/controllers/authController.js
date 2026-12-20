// Registration, e-mail verification, login with 2FA (OTP by e-mail), current user.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const HttpError = require('../utils/httpError');
const asyncHandler = require('../utils/asyncHandler');
const { sendMail } = require('../utils/mailer');
const { authenticator } = require('otplib');
const QRCode = require('qrcode');
const { encrypt, decrypt } = require('../utils/crypto');

authenticator.options = { window: 1 }; // accept the previous/next 30-second code (clock drift)

const publicUser = (u) => ({
  id: u.id, full_name: u.full_name, email: u.email, role: u.role,
  is_verified: u.is_verified, created_at: u.created_at,
  twofa_enabled: !!u.twofa_enabled, twofa_method: u.twofa_enabled ? u.twofa_method : null,
});

const signAccessToken = (user) =>
  jwt.sign({ id: user.id, purpose: 'access' }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });

async function sendVerificationEmail(user) {
  // The verification link contains a signed JWT that is valid for 24 hours
  const token = jwt.sign({ id: user.id, purpose: 'verify' }, process.env.JWT_SECRET, { expiresIn: '24h' });
  const link = `${process.env.CLIENT_URL}/verify-email?token=${token}`;
  await sendMail({
    to: user.email,
    subject: 'CarShop: confirm your e-mail',
    text: `Hello ${user.full_name}, confirm your account: ${link}`,
    html: `<div style="font-family:Arial,sans-serif">
      <h2>Welcome to CarShop, ${user.full_name}!</h2>
      <p>Click the button to activate your account (link valid for 24 hours):</p>
      <p><a href="${link}" style="background:#e10600;color:#fff;padding:12px 24px;text-decoration:none;border-radius:4px">Verify my e-mail</a></p>
      <p style="color:#777;font-size:12px">If the button does not work, open: ${link}</p></div>`,
  });
}

// POST /api/auth/register
exports.register = asyncHandler(async (req, res) => {
  const { full_name, email, password } = req.body;
  const exists = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (exists.rowCount) throw new HttpError(409, 'An account with this e-mail already exists');

  const password_hash = await bcrypt.hash(password, 12);
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING *`,
    [full_name, email, password_hash]
  );
  try {
    await sendVerificationEmail(rows[0]);
  } catch (err) {
    console.error('Verification e-mail failed:', err.message);
    await pool.query('DELETE FROM users WHERE id = $1', [rows[0].id]); // do not keep an account nobody can activate
    throw new HttpError(502, 'Could not send the verification e-mail. Check the SMTP settings and try again.');
  }
  res.status(201).json({ message: 'Account created. Check your Gmail inbox and click the verification link.' });
});

// GET /api/auth/verify-email?token=...
exports.verifyEmail = asyncHandler(async (req, res) => {
  let payload;
  try {
    payload = jwt.verify(req.query.token, process.env.JWT_SECRET);
  } catch {
    throw new HttpError(400, 'The verification link is invalid or has expired');
  }
  if (payload.purpose !== 'verify') throw new HttpError(400, 'Invalid verification link');
  const { rowCount } = await pool.query('UPDATE users SET is_verified = TRUE WHERE id = $1', [payload.id]);
  if (!rowCount) throw new HttpError(404, 'Account not found');
  res.json({ message: 'E-mail verified. You can log in now.' });
});

// POST /api/auth/resend-verification
exports.resendVerification = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [req.body.email]);
  if (rows[0] && !rows[0].is_verified) {
    try { await sendVerificationEmail(rows[0]); } catch (e) { throw new HttpError(502, 'Could not send e-mail'); }
  }
  // Same answer either way, so nobody can discover which e-mails are registered
  res.json({ message: 'If the account exists and is not verified, a new link has been sent.' });
});

// Creates and e-mails a random 6-digit code; stores only its bcrypt hash (5 minutes, one use)
async function issueEmailCode(user, subject) {
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0'); // cryptographically secure
  const otp_hash = await bcrypt.hash(code, 10);                        // store only the hash
  await pool.query('DELETE FROM otp WHERE user_id = $1 OR expires_at < NOW()', [user.id]);
  const { rows } = await pool.query(
    `INSERT INTO otp (user_id, otp_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '5 minutes') RETURNING id`,
    [user.id, otp_hash]
  );
  try {
    await sendMail({
      to: user.email,
      subject,
      text: `Your CarShop verification code is ${code}. It expires in 5 minutes.`,
      html: `<div style="font-family:Arial,sans-serif"><h2>Your verification code</h2>
        <p style="font-size:32px;letter-spacing:8px;font-weight:bold">${code}</p>
        <p>The code expires in 5 minutes. If this was not you, change your password.</p></div>`,
    });
  } catch (err) {
    console.error('OTP e-mail failed:', err.message);
    await pool.query('DELETE FROM otp WHERE user_id = $1', [user.id]);
    throw new HttpError(502, 'Could not send the verification code. Check the SMTP settings.');
  }
  return rows[0].id;
}

// Checks a 6-digit code against an otp row (attempt limit + one-time use)
async function checkEmailCode(otpRow, code) {
  if (otpRow.attempts >= 5) {
    await pool.query('DELETE FROM otp WHERE id = $1', [otpRow.id]);
    throw new HttpError(429, 'Too many wrong attempts. Please log in again.');
  }
  if (!(await bcrypt.compare(code, otpRow.otp_hash))) {
    await pool.query('UPDATE otp SET attempts = attempts + 1 WHERE id = $1', [otpRow.id]);
    throw new HttpError(401, 'Wrong code');
  }
}

// TOTP check with replay protection: a code from an already used 30-second step is rejected
async function checkTotp(user, secret, code) {
  const delta = authenticator.checkDelta(code, secret);
  if (delta === null) return false;
  const step = Math.floor(Date.now() / 30000) + delta;
  const { rowCount } = await pool.query(
    'UPDATE users SET twofa_last_step = $1 WHERE id = $2 AND (twofa_last_step IS NULL OR twofa_last_step < $1)',
    [step, user.id]
  );
  return rowCount === 1;
}

// POST /api/auth/login
//   2FA off -> returns the JWT immediately.
//   2FA on  -> step 1 of 2: password is correct, returns a short-lived "pending" token; a code is needed next.
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Invalid e-mail or password');
  if (!user.is_verified) {
    throw new HttpError(403, 'Please verify your e-mail first (check your Gmail)', 'NOT_VERIFIED');
  }
  if (!user.twofa_enabled) {
    return res.json({ twoFactorRequired: false, token: signAccessToken(user), user: publicUser(user) });
  }

  let otpId;
  if (user.twofa_method === 'email') {
    otpId = await issueEmailCode(user, 'CarShop: your login code');
  } else {
    await pool.query('DELETE FROM otp WHERE user_id = $1 OR expires_at < NOW()', [user.id]);
    const r = await pool.query(
      `INSERT INTO otp (user_id, otp_hash, expires_at) VALUES ($1, 'totp', NOW() + INTERVAL '5 minutes') RETURNING id`,
      [user.id]);
    otpId = r.rows[0].id; // only used to count wrong attempts
  }
  const pending_token = jwt.sign({ id: user.id, otp: otpId, purpose: '2fa' }, process.env.JWT_SECRET, { expiresIn: '5m' });
  res.json({
    twoFactorRequired: true,
    method: user.twofa_method,
    pending_token,
    message: user.twofa_method === 'email'
      ? 'A 6-digit code was sent to your e-mail.'
      : 'Enter the 6-digit code from your authenticator app.',
  });
});

// POST /api/auth/verify-otp  { pending_token, code } -> step 2 of 2FA: check the code, return the JWT
exports.verifyOtp = asyncHandler(async (req, res) => {
  const { pending_token, code } = req.body;
  let payload;
  try { payload = jwt.verify(pending_token, process.env.JWT_SECRET); }
  catch { throw new HttpError(401, 'The login session expired. Please log in again.'); }
  if (payload.purpose !== '2fa') throw new HttpError(401, 'Invalid token');

  const { rows: users } = await pool.query('SELECT * FROM users WHERE id = $1', [payload.id]);
  const user = users[0];
  if (!user || !user.twofa_enabled) throw new HttpError(401, 'Invalid or expired code');
  const { rows } = await pool.query(
    'SELECT * FROM otp WHERE id = $1 AND user_id = $2 AND expires_at > NOW()', [payload.otp, user.id]);
  const otp = rows[0];
  if (!otp) throw new HttpError(401, 'The code expired or was not requested. Please log in again.');

  if (user.twofa_method === 'email') {
    await checkEmailCode(otp, code);
  } else {
    if (otp.attempts >= 5) {
      await pool.query('DELETE FROM otp WHERE id = $1', [otp.id]);
      throw new HttpError(429, 'Too many wrong attempts. Please log in again.');
    }
    if (!(await checkTotp(user, decrypt(user.twofa_secret), code))) {
      await pool.query('UPDATE otp SET attempts = attempts + 1 WHERE id = $1', [otp.id]);
      throw new HttpError(401, 'Wrong code');
    }
  }
  await pool.query('DELETE FROM otp WHERE user_id = $1', [user.id]); // one-time use
  res.json({ token: signAccessToken(user), user: publicUser(user) });
});

// ---------- 2FA management (logged-in user) ----------

// POST /api/auth/2fa/setup  { method: 'totp' | 'email' }
exports.twofaSetup = asyncHandler(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  const user = rows[0];
  if (user.twofa_enabled) throw new HttpError(400, 'Two-factor authentication is already enabled. Disable it first to change the method.');

  if (req.body.method === 'email') {
    await issueEmailCode(user, 'CarShop: confirm two-factor authentication');
    return res.json({ method: 'email', message: 'A 6-digit code was sent to your e-mail.' });
  }
  const secret = authenticator.generateSecret();
  await pool.query('UPDATE users SET twofa_pending_secret = $1 WHERE id = $2', [encrypt(secret), user.id]);
  const otpauth = authenticator.keyuri(user.email, 'CarShop', secret);
  res.json({ method: 'totp', secret, otpauth, qr: await QRCode.toDataURL(otpauth) });
});

// POST /api/auth/2fa/enable  { method, code } -> confirms the first code and switches 2FA on
exports.twofaEnable = asyncHandler(async (req, res) => {
  const { method, code } = req.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  const user = rows[0];
  if (user.twofa_enabled) throw new HttpError(400, 'Two-factor authentication is already enabled');

  if (method === 'email') {
    const r = await pool.query('SELECT * FROM otp WHERE user_id = $1 AND expires_at > NOW() ORDER BY id DESC LIMIT 1', [user.id]);
    if (!r.rows[0]) throw new HttpError(400, 'The code expired. Start the setup again.');
    await checkEmailCode(r.rows[0], code);
    await pool.query('DELETE FROM otp WHERE user_id = $1', [user.id]);
    await pool.query(`UPDATE users SET twofa_enabled = TRUE, twofa_method = 'email', twofa_secret = NULL, twofa_pending_secret = NULL WHERE id = $1`, [user.id]);
  } else {
    if (!user.twofa_pending_secret) throw new HttpError(400, 'Start the setup first');
    const secret = decrypt(user.twofa_pending_secret);
    if (!(await checkTotp(user, secret, code))) throw new HttpError(401, 'Wrong code. Check the time on your phone and try again.');
    await pool.query(`UPDATE users SET twofa_enabled = TRUE, twofa_method = 'totp', twofa_secret = $1, twofa_pending_secret = NULL WHERE id = $2`, [encrypt(secret), user.id]);
  }
  const fresh = await pool.query('SELECT * FROM users WHERE id = $1', [user.id]);
  res.json({ message: 'Two-factor authentication is now enabled.', user: publicUser(fresh.rows[0]) });
});

// POST /api/auth/2fa/disable  { password, code? } -> password required; authenticator users also need a current code
exports.twofaDisable = asyncHandler(async (req, res) => {
  const { password, code } = req.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  const user = rows[0];
  if (!user.twofa_enabled) throw new HttpError(400, 'Two-factor authentication is not enabled');
  if (!(await bcrypt.compare(password, user.password_hash))) throw new HttpError(400, 'Password is incorrect');
  if (user.twofa_method === 'totp' && !(code && (await checkTotp(user, decrypt(user.twofa_secret), code)))) {
    throw new HttpError(401, 'Enter a valid code from your authenticator app');
  }
  await pool.query(`UPDATE users SET twofa_enabled = FALSE, twofa_method = NULL, twofa_secret = NULL, twofa_pending_secret = NULL WHERE id = $1`, [user.id]);
  const fresh = await pool.query('SELECT * FROM users WHERE id = $1', [user.id]);
  res.json({ message: 'Two-factor authentication is disabled.', user: publicUser(fresh.rows[0]) });
});

// GET /api/auth/me
exports.me = (req, res) => res.json({ user: req.user });
