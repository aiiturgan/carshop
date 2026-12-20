// Vercel serverless entry: the existing Express app. /api/* is rewritten here (see vercel.json).
// On the first request of a cold instance the database is prepared (idempotent):
// schema + sample cars if the DB is empty, migrations, and the admin account from ADMIN_EMAIL/ADMIN_PASSWORD.
const fs = require('fs');
const path = require('path');
const app = require('../backend/src/app');
const pool = require('../backend/src/config/db');
const { migrate, ensureAdmin } = require('../backend/src/utils/bootstrap');

let ready;
function prepareDatabase() {
  if (!ready) {
    ready = (async () => {
      const { rows } = await pool.query(`SELECT to_regclass('public.users') AS t`);
      if (!rows[0].t) {
        await pool.query(fs.readFileSync(path.join(__dirname, '../database/init.sql'), 'utf8'));
      }
      await migrate();
      await ensureAdmin();
    })().catch((err) => { ready = null; throw err; }); // retry on the next request if it failed
  }
  return ready;
}

// TEMPORARY read-only diagnostics (table/column names and row counts only). Removed after use.
async function diag(req, res) {
  if (!process.env.DIAG_TOKEN || req.headers['x-diag-token'] !== process.env.DIAG_TOKEN) return res.status(404).end();
  const t = await pool.query(`SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1,2`);
  const out = [];
  for (const r of t.rows) {
    const cols = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 ORDER BY ordinal_position`, [r.table_schema, r.table_name]);
    const n = await pool.query(`SELECT COUNT(*)::int AS n FROM "${r.table_schema}"."${r.table_name}"`);
    out.push({ schema: r.table_schema, table: r.table_name, rows: n.rows[0].n, columns: cols.rows.map((c) => c.column_name) });
  }
  res.json(out);
}

module.exports = async (req, res) => {
  if (req.url.startsWith('/api/_diag')) return diag(req, res).catch((e) => res.status(500).json({ error: e.message }));
  if (req.url.startsWith('/api/health')) return app(req, res); // health check does not need the database
  try {
    await prepareDatabase();
  } catch (err) {
    console.error('Database is not ready:', err.message);
    return res.status(503).json({ message: 'Database is not available. Check DATABASE_URL.' });
  }
  return app(req, res);
};
