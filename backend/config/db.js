const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'grocery_db',
  port: process.env.DB_PORT || 3060,
    ssl: process.env.DB_SSL === 'true'
    ? (process.env.DB_CA ? { ca: process.env.DB_CA } : { rejectUnauthorized: false })
    : undefined,
  enableKeepAlive: true,
  waitForConnections: true,  
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool;
