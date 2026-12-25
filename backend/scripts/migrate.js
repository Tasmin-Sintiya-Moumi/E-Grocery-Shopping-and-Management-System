
async function columnExists(pool, table, column) {
  const [r] = await pool.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?`,
    [table, column]
  );
  return r.length > 0;
}

async function tableExists(pool, table) {
  const [r] = await pool.query(
    'SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?',
    [table]
  );
  return r.length > 0;
}

async function addColumn(pool, table, column, ddl, log) {
  if (await columnExists(pool, table, column)) return false;
  await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN ${ddl}`);
  log(`  + ${table}.${column}`);
  return true;
}


async function bootstrapBase(pool, log) {
  if (await tableExists(pool, 'users')) return;
  const fs = require('fs');
  const path = require('path');
  const sql = fs.readFileSync(path.join(__dirname, '..', 'database.sql'), 'utf8')
    .replace(/--[^\n]*/g, '')
    .split(';')
    .map((x) => x.trim())
    .filter((x) => x && !/^(CREATE DATABASE|USE)\b/i.test(x));
  for (const stmt of sql) await pool.query(stmt);
  log('  + created base tables and sample products');
}

async function migrate(pool, log = console.log) {
  await bootstrapBase(pool, log);
 
  await addColumn(pool, 'users', 'email_verified', 'email_verified TINYINT(1) NOT NULL DEFAULT 1', log);
  await addColumn(pool, 'users', 'notify_email', 'notify_email TINYINT(1) NOT NULL DEFAULT 0', log);
  if (!(await tableExists(pool, 'email_otps'))) {
    await pool.query(`
      CREATE TABLE email_otps (
        user_id INT PRIMARY KEY,
        code_hash CHAR(64) NOT NULL,
        expires_at DATETIME NOT NULL,
        attempts INT NOT NULL DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`);
    log('  + table email_otps');
  }
  await addColumn(pool, 'orders', 'payment_status', "payment_status ENUM('unpaid','paid','refund_due') NOT NULL DEFAULT 'unpaid'", log);

  
  const [[col]] = await pool.query(
    `SELECT column_type AS t FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = 'orders' AND column_name = 'payment_status'`
  );
  if (col && !/refund_due/.test(col.t || col.T)) {
    await pool.query("ALTER TABLE orders MODIFY payment_status ENUM('unpaid','paid','refund_due') NOT NULL DEFAULT 'unpaid'");
    log('  ~ orders.payment_status now allows refund_due');
  }



  await addColumn(pool, 'orders', 'payment_method', "payment_method ENUM('cod','online') NOT NULL DEFAULT 'online'", log);
  await addColumn(pool, 'orders', 'pay_attempts', 'pay_attempts INT NOT NULL DEFAULT 0', log);
}

module.exports = { migrate };

if (require.main === module) {
  require('dotenv').config();
  const pool = require('../config/db');
  migrate(pool)
    .then(() => { console.log('Database is up to date.'); return pool.end(); })
    .catch((e) => { console.error('Migration failed:', e.message); process.exit(1); });
}