require('dotenv').config();
const pool = require('./config/db');

// Fail fast if a required secret is missing (we never hardcode secrets)
for (const key of ['JWT_SECRET', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'CLIENT_URL']) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
}
const app = require('./app');
const { migrate, ensureAdmin, fillSamplePhotos } = require('./utils/bootstrap');

async function connectWithRetry(tries = 20) {
  for (let i = 1; i <= tries; i++) {
    try { await pool.query('SELECT 1'); return; }
    catch (err) {
      console.log(`Waiting for PostgreSQL (${i}/${tries}): ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error('Could not connect to PostgreSQL');
}

(async () => {
  await connectWithRetry();
  await migrate();
  await fillSamplePhotos();
  await ensureAdmin();
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`CarShop API listening on port ${port}`));
})().catch((err) => { console.error(err); process.exit(1); });
