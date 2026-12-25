const crypto = require('crypto');
const express = require('express');
const pool = require('../config/db');
const mail = require('../utils/mail');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(express.urlencoded({ extended: false }));

const host = () => process.env.SSL_LIVE === 'true' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
const creds = () => ({ store_id: process.env.SSL_STORE_ID, store_passwd: process.env.SSL_STORE_PASSWORD });
const MIN_AMOUNT = 10;

async function markPaid(p) {
  const m = /^EG-(\d+)(?:-\d+)?$/.exec(String(p.tran_id || ''));
  if (!m || !['VALID', 'VALIDATED'].includes(p.status)) return false;
  const id = Number(m[1]);
  const [[order]] = await pool.query('SELECT total_amount, status FROM orders WHERE id = ?', [id]);
  const paidAmount = p.currency_amount ?? p.amount;
  if (!order || p.currency_type !== 'BDT' || Number(paidAmount) !== Number(order.total_amount)) return false;

  if (order.status === 'cancelled') {
    await pool.query("UPDATE orders SET payment_status = 'refund_due' WHERE id = ? AND payment_status = 'unpaid'", [id]);
    return 'refund';
  }
  const [r] = await pool.query(
    `UPDATE orders SET payment_status = 'paid', status = IF(status = 'pending', 'processing', status)
     WHERE id = ? AND payment_status = 'unpaid'`, [id]);
  if (r.affectedRows) await mail.notifyOrder(id, `Payment received for order #${id}.`);
  return true;
}

router.get('/config', (req, res) => res.json({ online: !!process.env.SSL_STORE_ID }));

router.post('/init/:orderId', requireAuth, async (req, res) => {
  if (!process.env.SSL_STORE_ID) return res.status(400).json({ message: 'Online payment is not available right now' });
  if (!process.env.API_URL) {
    console.error('API_URL is not set; the payment gateway needs it for its return addresses');
    return res.status(500).json({ message: 'Payment is not configured on the server' });
  }
  const conn = await pool.getConnection();
  try {
    const [[o]] = await conn.query(
      `SELECT o.*, u.name, u.email, u.phone FROM orders o JOIN users u ON u.id = o.user_id
       WHERE o.id = ? AND o.user_id = ? AND o.payment_method = 'online'
         AND o.payment_status = 'unpaid' AND o.status = 'pending'`,
      [req.params.orderId, req.user.id]);
    if (!o) return res.status(404).json({ message: 'No payable order found' });
    if (Number(o.total_amount) < MIN_AMOUNT) {
      return res.status(400).json({ message: `Online payment needs a total of at least BDT ${MIN_AMOUNT}` });
    }

    await conn.query('UPDATE orders SET pay_attempts = LAST_INSERT_ID(pay_attempts + 1) WHERE id = ?', [o.id]);
    const [[{ attempt }]] = await conn.query('SELECT LAST_INSERT_ID() AS attempt');
    const tranId = `EG-${o.id}-${attempt}`;

    const back = `${process.env.API_URL}/api/payments`;
    const r = await fetch(`${host()}/gwprocess/v4/api.php`, {
      method: 'POST',
      body: new URLSearchParams({
        ...creds(), total_amount: o.total_amount, currency: 'BDT', tran_id: tranId,
        success_url: `${back}/success`, fail_url: `${back}/fail`, cancel_url: `${back}/cancel`, ipn_url: `${back}/ipn`,
        cus_name: o.name, cus_email: o.email, cus_phone: o.phone || '01700000000',
        cus_add1: o.shipping_address || 'N/A', cus_city: 'N/A', cus_country: 'Bangladesh',
        shipping_method: 'NO', product_name: 'Groceries', product_category: 'Grocery', product_profile: 'general'
      }),
      signal: AbortSignal.timeout(20000)
    });
    const data = await r.json();
    if (!data.GatewayPageURL) return res.status(502).json({ message: 'Payment gateway unavailable' });
    res.json({ url: data.GatewayPageURL });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not start payment' });
  } finally {
    conn.release();
  }
});

async function verify(valId) {
  if (!valId) return false;
  const q = new URLSearchParams({ ...creds(), val_id: valId, format: 'json' });
  const r = await fetch(`${host()}/validator/api/validationserverAPI.php?${q}`, { signal: AbortSignal.timeout(20000) });
  return markPaid(await r.json());
}
const done = (res, result) => res.redirect(303, `${process.env.FRONTEND_URL}/orders.html?payment=${result}`);

router.post('/success', async (req, res) => {
  try {
    const r = await verify(req.body.val_id);
    done(res, r === 'refund' ? 'refund' : r ? 'success' : 'pending');
  } catch (err) { console.error(err); done(res, 'pending'); }
});
router.post('/fail', (req, res) => done(res, 'failed'));
router.post('/cancel', (req, res) => done(res, 'cancelled'));
router.post('/ipn', async (req, res) => {
  try { await verify(req.body.val_id); res.sendStatus(200); }
  catch (err) { console.error(err); res.sendStatus(500); }
});

function adminOrCron(req, res, next) {
  const secret = process.env.CRON_SECRET;
  const sent = String(req.headers['x-cron-secret'] || '');
  if (secret && sent.length === secret.length && crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(secret))) {
    return next();
  }
  return requireAuth(req, res, (err) => (err ? next(err) : requireRole('admin')(req, res, next)));
}
router.post('/reconcile', adminOrCron, async (req, res) => {
  try {
    res.json(await require('../utils/reconcile').reconcile());
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Reconcile failed' });
  }
});

module.exports = { router, markPaid, host, creds };