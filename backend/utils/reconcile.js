const pool = require('../config/db');
const { markPaid, host, creds } = require('../routes/payments');
const { cancelOrder } = require('./orders');
const cache = require('./cache');

const WINDOW_MIN = () => Number(process.env.PAYMENT_WINDOW_MIN || 30);


async function reconcile() {
  const summary = { checked: 0, marked_paid: 0, refunds_flagged: 0, orders_cancelled: 0, errors: [] };

  if (process.env.SSL_STORE_ID) {
    const [orders] = await pool.query(
      `SELECT id, pay_attempts FROM orders
       WHERE payment_method = 'online' AND payment_status = 'unpaid' AND status IN ('pending', 'cancelled')
         AND created_at > NOW() - INTERVAL 7 DAY`);
    for (const { id, pay_attempts } of orders) {
      summary.checked++;
      const tranIds = [`EG-${id}`];
      for (let n = 1; n <= pay_attempts; n++) tranIds.push(`EG-${id}-${n}`);
      try {
        outer: for (const tran of tranIds) {
          const q = new URLSearchParams({ ...creds(), tran_id: tran, format: 'json' });
          const r = await fetch(`${host()}/validator/api/merchantTransIDvalidationAPI.php?${q}`, { signal: AbortSignal.timeout(20000) });
          const data = await r.json();
          for (const p of data.element || []) {
            const res = await markPaid(p);
            if (res === true) { summary.marked_paid++; break outer; }
            if (res === 'refund') { summary.refunds_flagged++; break outer; }
          }
        }
      } catch (e) {
        summary.errors.push(`order ${id}: ${e.message}`);
      }
    }
  }

  const [stale] = await pool.query(
    `SELECT id FROM orders
     WHERE payment_method = 'online' AND payment_status = 'unpaid' AND status = 'pending'
       AND created_at < DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
    [WINDOW_MIN()]);
  for (const { id } of stale) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      if (await cancelOrder(conn, id)) summary.orders_cancelled++;
      await conn.commit();
    } catch (e) {
      await conn.rollback().catch(() => {});
      summary.errors.push(`cancel order ${id}: ${e.message}`);
    } finally {
      conn.release();
    }
  }
  if (summary.orders_cancelled) cache.clear();
  return summary;
}

module.exports = { reconcile };