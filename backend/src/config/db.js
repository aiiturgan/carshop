// PostgreSQL connection pool. All settings come from environment variables.
const { Pool, types } = require('pg');

// NUMERIC columns (price) come back as numbers instead of strings
types.setTypeParser(1700, (v) => parseFloat(v));

// Hosted databases (Neon, Supabase...) give one DATABASE_URL and require SSL.
// Docker / local development keep using the separate DB_* variables.
// CARSHOP_DATABASE_URL (a Neon store connected with the prefix "CARSHOP") wins over DATABASE_URL.
const databaseUrl = process.env.CARSHOP_DATABASE_URL || process.env.DATABASE_URL;
const config = databaseUrl
  ? { connectionString: databaseUrl, ssl: { rejectUnauthorized: false }, max: 5 }
  : {
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    };
const pool = new Pool(config);

module.exports = pool;
