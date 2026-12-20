// One-time database setup for a hosted PostgreSQL (e.g. Neon on Vercel):
//   DATABASE_URL=postgres://... ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/setup-db.js
// Creates the schema + sample cars (only if the database is empty), applies migrations, creates the admin.
const fs = require('fs');
const path = require('path');
const pool = require('../src/config/db');
const { migrate, ensureAdmin } = require('../src/utils/bootstrap');

(async () => {
  const { rows } = await pool.query(`SELECT to_regclass('public.users') AS t`);
  if (!rows[0].t) {
    await pool.query(fs.readFileSync(path.join(__dirname, '../../database/init.sql'), 'utf8'));
    console.log('Schema and sample cars created.');
  } else {
    console.log('Schema already exists, skipping init.sql.');
  }
  await migrate();
  await ensureAdmin();
  console.log('Database is ready.');
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
