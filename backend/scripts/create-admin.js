
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

async function main() {
  const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password, ADMIN_NAME: name = 'Admin' } = process.env;
  if (!email) throw new Error('Set ADMIN_EMAIL');

  const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (rows.length) {
    await pool.query("UPDATE users SET role = 'admin' WHERE id = ?", [rows[0].id]);
    console.log('Existing account promoted to admin (password unchanged)');
    return;
  }
  if (!password || password.length < 12) throw new Error('Set ADMIN_PASSWORD (12+ characters)');
  await pool.query(
    "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'admin')",
    [name, email, await bcrypt.hash(password, 10)]
  );
  console.log('Admin account created');
}

main()
  .catch(err => { console.error(err.message); process.exitCode = 1; })
  .finally(() => pool.end());