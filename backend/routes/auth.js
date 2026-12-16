const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
require('dotenv').config();

const router = express.Router();
const crypto = require('crypto');
const mail = require('../utils/mail');
const hashCode = code => crypto.createHmac('sha256', process.env.JWT_SECRET).update(String(code)).digest('hex');

async function sendOtp(userId, email) {
  const code = crypto.randomInt(100000, 1000000);
  await pool.query(
    `REPLACE INTO email_otps (user_id, code_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
    [userId, hashCode(code)]);
  await mail.sendMail(email, 'Your verification code', `Your code is ${code}. It expires in 10 minutes.`);
}

router.post('/verify', async (req, res) => {
  try {
    const { email, code } = req.body;
    const [[user]] = await pool.query('SELECT id FROM users WHERE email = ? AND email_verified = 0', [email]);
    const bad = () => res.status(400).json({ message: 'Invalid or expired code' });
    if (!user) return bad();
    const [used] = await pool.query(
      'UPDATE email_otps SET attempts = attempts + 1 WHERE user_id = ? AND attempts < 5 AND expires_at > NOW()', [user.id]);
    if (!used.affectedRows) return bad();
    const [[otp]] = await pool.query('SELECT code_hash FROM email_otps WHERE user_id = ?', [user.id]);
    if (otp.code_hash !== hashCode(code)) return bad();
    await pool.query('UPDATE users SET email_verified = 1 WHERE id = ?', [user.id]);
    await pool.query('DELETE FROM email_otps WHERE user_id = ?', [user.id]);
    res.json({ message: 'Email verified. You can now log in.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Verification failed' });
  }
});

router.post('/resend', async (req, res) => {
  try {
    const [[user]] = await pool.query(
      `SELECT u.id, u.email FROM users u LEFT JOIN email_otps o ON o.user_id = u.id
       WHERE u.email = ? AND u.email_verified = 0
       AND (o.expires_at IS NULL OR o.expires_at < DATE_ADD(NOW(), INTERVAL 9 MINUTE))`, [req.body.email]);
    if (user) await sendOtp(user.id, user.email);
    res.json({ message: 'If the account needs it, a code was sent (once per minute).' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not send code' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, phone, address } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const safeRole = ['buyer', 'seller'].includes(role) ? role : 'buyer'; // never let client become admin

    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role, phone, address) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, hashed, safeRole, phone || null, address || null]
    );

    await pool.query('UPDATE users SET email_verified = 0, notify_email = ? WHERE id = ?',
    [req.body.notify ? 1 : 0, result.insertId]);
    await sendOtp(result.insertId, email).catch(err => console.error(err.message));

    res.status(201).json({ message: 'Check your email for the code', needsVerification: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during registration' });
  }
});


router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.email_verified) {           
      return res.status(403).json({ message: 'Please verify your email first' });
    } 
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error during login' });
  }
});

module.exports = router;
