const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false, // Supabase requires SSL; this avoids self-signed cert errors in dev
  },
});
console.log('DB URL:', process.env.DATABASE_URL);  


// Test connection once when module loads
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error(' Database connection failed:', err.message);
  } else {
    console.log(' Connected to Supabase PostgreSQL at:', res.rows[0].now);
  }
});

module.exports = pool;