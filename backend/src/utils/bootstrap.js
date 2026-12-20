// Database bootstrap shared by the Express server (Docker/local) and scripts/setup-db.js (Vercel).
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

// Adds the 2FA columns to databases created by an older version (init.sql only runs on a brand-new database).
async function migrate() {
  await pool.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_enabled BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_method VARCHAR(10) CHECK (twofa_method IN ('totp', 'email'));
    ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_secret TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_pending_secret TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_last_step BIGINT;
    ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;`);
}

// Photos of the 16 sample cars (files in frontend/public/cars, credits in CREDITS.md).
// Only fills EMPTY image_url values, so photos set by an admin are never overwritten.
const SAMPLE_PHOTOS = [
  ['BMW', 'M3 Competition', '/cars/1.jpg'],
  ['BMW', 'X5 xDrive40i', '/cars/2.jpg'],
  ['Mercedes-Benz', 'E 300', '/cars/3.jpg'],
  ['Mercedes-Benz', 'G 63 AMG', '/cars/4.jpg'],
  ['Toyota', 'Camry XSE', '/cars/5.jpg'],
  ['Toyota', 'RAV4 Hybrid XSE', '/cars/6.jpg'],
  ['Lexus', 'RX 350h', '/cars/7.jpg'],
  ['Lexus', 'LC 500', '/cars/8.jpg'],
  ['Audi', 'A6 Prestige', '/cars/9.jpg'],
  ['Audi', 'RS 6 Avant', '/cars/10.jpg'],
  ['Porsche', '911 Carrera S', '/cars/11.jpg'],
  ['Porsche', 'Taycan 4S', '/cars/12.jpg'],
  ['Tesla', 'Model 3 Long Range', '/cars/13.jpg'],
  ['Tesla', 'Model Y Performance', '/cars/14.jpg'],
  ['Changan', 'UNI-K', '/cars/15.jpg'],
  ['Changan', 'CS75 Plus', '/cars/16.jpg'],
];
async function fillSamplePhotos() {
  for (const [brand, model, url] of SAMPLE_PHOTOS) {
    await pool.query(
      `UPDATE cars SET image_url = $3 WHERE brand = $1 AND model = $2 AND (image_url IS NULL OR image_url = '')`,
      [brand, model, url]);
  }
}

// Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD (if set).
async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  const { rowCount } = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (rowCount) {
    await pool.query(`UPDATE users SET role = 'admin', is_verified = TRUE WHERE email = $1`, [email]);
    return;
  }
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, is_verified) VALUES ($1, $2, $3, 'admin', TRUE)`,
    [process.env.ADMIN_NAME || 'Administrator', email, hash]);
  console.log(`Admin account created: ${email}`);
}

module.exports = { migrate, ensureAdmin, fillSamplePhotos };
