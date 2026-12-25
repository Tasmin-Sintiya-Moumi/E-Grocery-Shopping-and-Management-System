
const mysql = require('mysql2/promise');
require('dotenv').config();

function sslOptions() {
  if (process.env.DB_SSL !== 'true') return undefined;
  if (process.env.DB_CA) return { ca: process.env.DB_CA, minVersion: 'TLSv1.2' };
  if (process.env.DB_SSL_INSECURE === 'true') return { rejectUnauthorized: false };
  return { minVersion: 'TLSv1.2', rejectUnauthorized: true };
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'grocery_db',
<<<<<<< HEAD
  port: process.env.DB_PORT || 3306,
    ssl: process.env.DB_SSL === 'true'
    ? (process.env.DB_CA ? { ca: process.env.DB_CA } : { rejectUnauthorized: false })
    : undefined,
=======
  port: Number(process.env.DB_PORT) || 3306,
  ssl: sslOptions(),
>>>>>>> 8bc9440 (fix)
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL) || 10,
  queueLimit: 0
});

module.exports = pool;