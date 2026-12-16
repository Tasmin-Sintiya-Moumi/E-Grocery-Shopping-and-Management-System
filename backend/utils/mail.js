const pool = require('../config/db');
async function sendMail(to, subject, text) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: { email: process.env.MAIL_FROM }, to: [{ email: to }], subject, textContent: text })
  });
  if (!res.ok) throw new Error(`Email failed (${res.status})`);
}

async function notifyOrder(orderId, message) {
  try {
    const [rows] = await pool.query(
      'SELECT u.email FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ? AND u.notify_email = 1', [orderId]);
    if (rows.length) await sendMail(rows[0].email, `Order #${orderId}`, message);
  } catch (err) { console.error(err.message); }
}
module.exports = { sendMail, notifyOrder };