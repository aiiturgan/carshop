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

module.exports = { migrate, ensureAdmin };
