const mysql = require('mysql2/promise');
require('dotenv').config();

function sslOptions() {
  if (process.env.DB_SSL !== 'true') return undefined;
  if (process.env.DB_CA) return { ca: process.env.DB_CA, minVersion: 'TLSv1.2' };
  if (process.env.DB_SSL_INSECURE === 'true') return { rejectUnauthorized: false };
  return { minVersion: 'TLSv1.2', rejectUnauthorized: true };
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'gateway01.ap-northeast-1.prod.aws.tidbcloud.com',
  user: process.env.DB_USER || '4Dcjmoef4pz8gVa.root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'grocery_db',
  port: Number(process.env.DB_PORT) || 4000,
  ssl: sslOptions(),
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_POOL) || 10,
  queueLimit: 0
});

module.exports = pool;