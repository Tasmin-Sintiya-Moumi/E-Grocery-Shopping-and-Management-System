const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
require('dotenv').config();

const router = express.Router();
const crypto = require('crypto');
const mail = require('../utils/mail');
const rateLimit = require('../middleware/rateLimit');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const normEmail = (e) => String(e || '').trim().toLowerCase();
const byIpAndEmail = (req) => `${req.ip}|${normEmail(req.body && req.body.email)}`;
const limit = (name, def) => Number(process.env[name] || def);

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: limit('LOGIN_MAX', 10), key: byIpAndEmail, message: 'Too many login attempts. Try again in 15 minutes.' });
const verifyLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: limit('VERIFY_MAX', 10), key: byIpAndEmail, message: 'Too many attempts. Try again in 15 minutes.' });
const resendLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: limit('RESEND_MAX', 3), key: byIpAndEmail, message: 'Too many code requests. Try again later.' });
const registerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: limit('REGISTER_MAX', 20), message: 'Too many sign-ups from this address. Try again later.' });
const hashCode = code => crypto.createHmac('sha256', process.env.JWT_SECRET).update(String(code)).digest('hex');

async function sendOtp(userId, email) {
  const code = crypto.randomInt(100000, 1000000);
  await pool.query(
    `REPLACE INTO email_otps (user_id, code_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
    [userId, hashCode(code)]);
  await mail.sendMail(email, 'Your verification code', `Your code is ${code}. It expires in 10 minutes.`);
}

router.post('/verify', verifyLimiter, async (req, res) => {
  try {
    const email = normEmail(req.body.email);
    const code = req.body.code;
    const [[user]] = await pool.query('SELECT id FROM users WHERE email = ? AND email_verified = 0', [email]);
    const bad = () => res.status(400).json({ message: 'Invalid or expired code' });
    if (!user) return bad();
    const [used] = await pool.query(
      'UPDATE email_otps SET attempts = attempts + 1 WHERE user_id = ? AND attempts < 5 AND expires_at > NOW()', [user.id]);
    if (!used.affectedRows) return bad();
    const [[otp]] = await pool.query('SELECT code_hash FROM email_otps WHERE user_id = ?', [user.id]);
    const given = Buffer.from(hashCode(String(code || '')));
    const stored = Buffer.from(otp.code_hash);
    if (given.length !== stored.length || !crypto.timingSafeEqual(given, stored)) return bad();
    await pool.query('UPDATE users SET email_verified = 1 WHERE id = ?', [user.id]);
    await pool.query('DELETE FROM email_otps WHERE user_id = ?', [user.id]);
    res.json({ message: 'Email verified. You can now log in.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Verification failed' });
  }
});

router.post('/resend', resendLimiter, async (req, res) => {
  try {
    const [[user]] = await pool.query(
      `SELECT u.id, u.email FROM users u LEFT JOIN email_otps o ON o.user_id = u.id
       WHERE u.email = ? AND u.email_verified = 0
       AND (o.expires_at IS NULL OR o.expires_at < DATE_ADD(NOW(), INTERVAL 9 MINUTE))`, [normEmail(req.body.email)]);
    if (user) await sendOtp(user.id, user.email);
    res.json({ message: 'If the account needs it, a code was sent (once per minute).' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not send code' });
  }
});

router.post('/register', registerLimiter, async (req, res) => {
  try {
    const { name, password, role, phone, address } = req.body;
    const email = normEmail(req.body.email);

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' });
    }
    if (String(name).trim().length < 2 || String(name).length > 100) {
      return res.status(400).json({ message: 'Name must be 2-100 characters' });
    }
    if (!EMAIL_RE.test(email) || email.length > 150) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
      return res.status(400).json({ message: 'Password must be 8-72 characters' });
    }
    if ((phone && String(phone).length > 20) || (address && String(address).length > 255)) {
      return res.status(400).json({ message: 'Phone or address is too long' });
    }

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const safeRole = ['buyer', 'seller'].includes(role) ? role : 'buyer'; 

    const mailOn = !!(process.env.BREVO_API_KEY && process.env.MAIL_FROM);
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role, phone, address, email_verified, notify_email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [String(name).trim(), email, hashed, safeRole, phone || null, address || null, mailOn ? 0 : 1, mailOn && req.body.notify ? 1 : 0]
    );

    if (!mailOn) {
      return res.status(201).json({ message: 'Account created. You can log in now.', needsVerification: false });
    }
    await sendOtp(result.insertId, email).catch(err => console.error(err.message));

    res.status(201).json({ message: 'Check your email for the code', needsVerification: true });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Email already registered' });
    console.error(err);
    res.status(500).json({ message: 'Server error during registration' });
  }
});


router.post('/login', loginLimiter, async (req, res) => {
  try {
    const email = normEmail(req.body.email);
    const password = req.body.password;
    if (!email || !password || typeof password !== 'string') {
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