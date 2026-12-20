// Vercel serverless entry: the existing Express app. /api/* is rewritten here (see vercel.json).
// On the first request of a cold instance the database is prepared (idempotent):
// schema + sample cars if the DB is empty, migrations, and the admin account from ADMIN_EMAIL/ADMIN_PASSWORD.
const fs = require('fs');
const path = require('path');
const app = require('../backend/src/app');
const pool = require('../backend/src/config/db');
const { migrate, ensureAdmin, fillSamplePhotos } = require('../backend/src/utils/bootstrap');

let ready;
function prepareDatabase() {
  if (!ready) {
    ready = (async () => {
      const { rows } = await pool.query(`SELECT to_regclass('public.users') AS t`);
      if (rows[0].t) {
        // Safety guard: never touch a database that already holds another application's "users" table.
        const own = await pool.query(
          `SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='is_verified'`);
        if (!own.rowCount) throw new Error('The database already contains a different application (public.users has another structure). Use a separate database for CarShop.');
      } else {
        await pool.query(fs.readFileSync(path.join(__dirname, '../database/init.sql'), 'utf8'));
      }
      await migrate();
      await fillSamplePhotos();
      await ensureAdmin();
    })().catch((err) => { ready = null; throw err; }); // retry on the next request if it failed
  }
  return ready;
}

module.exports = async (req, res) => {
  if (req.url.startsWith('/api/health')) return app(req, res); // health check does not need the database
  try {
    await prepareDatabase();
  } catch (err) {
    console.error('Database is not ready:', err.message);
    return res.status(503).json({ message: 'Database is not available. Check DATABASE_URL.' });
  }
  return app(req, res);
};
