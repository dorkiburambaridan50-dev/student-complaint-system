const { Pool } = require('pg'); // 'pg' is the PostgreSQL client for Node.js
require('dotenv').config();    // Loads variables from .env into process.env

// A Pool manages multiple reusable database connections instead of opening a new one every time
const pool = new Pool({
  connectionString: process.env.SUPABASE_URL,
  ssl: {
    rejectUnauthorized: false, // Supabase requires SSL; this avoids self-signed cert errors in dev
  },
});

// Test connection once when module loads
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error(' Database connection failed:', err.message);
  } else {
    console.log(' Connected to Supabase PostgreSQL at:', res.rows[0].now);
  }
});

module.exports = pool;