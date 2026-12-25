
const TRANSITIONS = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
};

const round2 = (n) => Math.round(Number(n) * 100) / 100;


async function cancelOrder(conn, orderId) {
  const [rows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [orderId]);
  const order = rows[0];
  if (!order || order.status === 'cancelled') return false;

  const [items] = await conn.query(
    'SELECT product_id, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL',
    [orderId]
  );
  for (const it of items) {
    await conn.query('UPDATE products SET stock = stock + ? WHERE id = ?', [it.quantity, it.product_id]);
  }
  const refund = order.payment_status === 'paid' && order.payment_method === 'online';
  await conn.query(
    "UPDATE orders SET status = 'cancelled', payment_status = ? WHERE id = ?",
    [refund ? 'refund_due' : order.payment_status, orderId]
  );
  return true;
}

module.exports = { TRANSITIONS, cancelOrder, round2 };