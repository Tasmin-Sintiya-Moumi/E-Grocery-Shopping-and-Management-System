const express = require('express');
const pool = require('../config/db');
const mail = require('../utils/mail');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(express.urlencoded({ extended: false }));

const host = () => process.env.SSL_LIVE === 'true' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
const creds = () => ({ store_id: process.env.SSL_STORE_ID, store_passwd: process.env.SSL_STORE_PASSWORD });

async function markPaid(p) {
  const id = Number(String(p.tran_id).replace('EG-', ''));
  if (!['VALID', 'VALIDATED'].includes(p.status) || !id) return false;
  const [[order]] = await pool.query('SELECT total_amount FROM orders WHERE id = ?', [id]);
  if (!order || p.currency_type !== 'BDT' || Number(p.currency_amount) !== Number(order.total_amount)) return false;
  const [r] = await pool.query(
    `UPDATE orders SET payment_status = 'paid', status = IF(status = 'pending', 'processing', status)
     WHERE id = ? AND payment_status = 'unpaid'`, [id]);
  if (r.affectedRows) await mail.notifyOrder(id, `Payment received for order #${id}.`);
  return true;
}

router.post('/init/:orderId', requireAuth, async (req, res) => {
  try {
    const [[o]] = await pool.query(
      `SELECT o.*, u.name, u.email, u.phone FROM orders o JOIN users u ON u.id = o.user_id
       WHERE o.id = ? AND o.user_id = ? AND o.payment_status = 'unpaid' AND o.status <> 'cancelled'`,
      [req.params.orderId, req.user.id]);
    if (!o) return res.status(404).json({ message: 'No payable order found' });
    const back = `${process.env.API_URL}/api/payments`;
    const r = await fetch(`${host()}/gwprocess/v4/api.php`, {
      method: 'POST',
      body: new URLSearchParams({
        ...creds(), total_amount: o.total_amount, currency: 'BDT', tran_id: `EG-${o.id}`,
        success_url: `${back}/success`, fail_url: `${back}/fail`, cancel_url: `${back}/fail`, ipn_url: `${back}/ipn`,
        cus_name: o.name, cus_email: o.email, cus_phone: o.phone || '01700000000',
        cus_add1: o.shipping_address || 'N/A', cus_city: 'N/A', cus_country: 'Bangladesh',
        shipping_method: 'NO', product_name: 'Groceries', product_category: 'Grocery', product_profile: 'general'
      })
    });
    const data = await r.json();
    if (!data.GatewayPageURL) return res.status(502).json({ message: 'Payment gateway unavailable' });
    res.json({ url: data.GatewayPageURL });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not start payment' });
  }
});

async function verify(valId) {
  const q = new URLSearchParams({ ...creds(), val_id: valId, format: 'json' });
  const r = await fetch(`${host()}/validator/api/validationserverAPI.php?${q}`);
  return markPaid(await r.json());
}
const done = (res, result) => res.redirect(303, `${process.env.FRONTEND_URL}/orders.html?payment=${result}`);

router.post('/success', async (req, res) => {
  try { done(res, await verify(req.body.val_id) ? 'success' : 'pending'); }
  catch (err) { console.error(err); done(res, 'pending'); }
});
router.post('/fail', (req, res) => done(res, 'failed'));
router.post('/ipn', async (req, res) => {
  try { await verify(req.body.val_id); res.sendStatus(200); }
  catch (err) { console.error(err); res.sendStatus(500); }
});

module.exports = { router, markPaid, host, creds };