const express = require('express');
const pool = require('../config/db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { TRANSITIONS, cancelOrder, round2 } = require('../utils/orders');

const router = express.Router();
const mail = require('../utils/mail');
router.use(requireAuth);

const onlinePaymentAvailable = () => !!process.env.SSL_STORE_ID;
const MIN_ONLINE_AMOUNT = 10; // SSLCommerz minimum

router.post('/checkout', async (req, res) => {
  const address = String(req.body.shipping_address || '').trim();
  const method = req.body.payment_method === 'cod' ? 'cod' : req.body.payment_method === 'online' ? 'online' : null;

  if (address.length < 5 || address.length > 255) {
    return res.status(400).json({ message: 'Please enter a full shipping address (5-255 characters)' });
  }
  if (!method) return res.status(400).json({ message: 'Choose a payment method: cod or online' });
  if (method === 'online' && !onlinePaymentAvailable()) {
    return res.status(400).json({ message: 'Online payment is not available right now. Please choose cash on delivery.' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [cartItems] = await connection.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.price, p.stock
       FROM cart_items ci JOIN products p ON ci.product_id = p.id
       WHERE ci.user_id = ? FOR UPDATE`,
      [req.user.id]
    );

    if (cartItems.length === 0) {
      await connection.rollback();
      return res.status(400).json({ message: 'Your cart is empty' });
    }

    for (const item of cartItems) {
      if (item.stock < item.quantity) {
        await connection.rollback();
        return res.status(409).json({ message: `Not enough stock for ${item.name}` });
      }
    }

    const total = round2(cartItems.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0));
    if (method === 'online' && total < MIN_ONLINE_AMOUNT) {
      await connection.rollback();
      return res.status(400).json({ message: `Online payment needs a total of at least BDT ${MIN_ONLINE_AMOUNT}. Choose cash on delivery.` });
    }

    const [orderResult] = await connection.query(
      'INSERT INTO orders (user_id, total_amount, shipping_address, status, payment_method) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, total, address, 'pending', method]
    );
    const orderId = orderResult.insertId;

    for (const item of cartItems) {
      await connection.query(
        `INSERT INTO order_items (order_id, product_id, product_name, price, quantity)
         VALUES (?, ?, ?, ?, ?)`,
        [orderId, item.product_id, item.name, item.price, item.quantity]
      );
      // The "stock >= ?" guard means stock can never go negative, even under a race.
      const [upd] = await connection.query(
        'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?',
        [item.quantity, item.product_id, item.quantity]
      );
      if (upd.affectedRows === 0) {
        await connection.rollback();
        return res.status(409).json({ message: `Not enough stock for ${item.name}` });
      }
    }

    await connection.query('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);
    await connection.commit();

    if (method === 'cod') mail.notifyOrder(orderId, `We received your order #${orderId}. You will pay on delivery.`);
    res.status(201).json({ message: 'Order placed', order_id: orderId, total, payment_method: method });
  } catch (err) {
    await connection.rollback().catch(() => {});
    console.error(err);
    res.status(500).json({ message: 'Checkout failed' });
  } finally {
    connection.release();
  }
});

router.get('/', async (req, res) => {
  const [orders] = await pool.query(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
    [req.user.id]
  );
  res.json(orders);
});

router.get('/all', requireRole('admin', 'seller'), async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const sql = isAdmin
      ? `SELECT o.*, u.name AS buyer_name, u.email AS buyer_email, 1 AS can_update
         FROM orders o JOIN users u ON o.user_id = u.id
         ORDER BY o.created_at DESC`
      : `SELECT o.id, o.status, o.shipping_address, o.created_at, o.payment_method, o.payment_status,
           u.name AS buyer_name, u.email AS buyer_email,
           SUM(IF(p.seller_id = ?, oi.price * oi.quantity, 0)) AS total_amount,
           SUM(IF(p.seller_id <=> ?, 0, 1)) = 0 AS can_update
         FROM orders o
         JOIN users u ON o.user_id = u.id
         JOIN order_items oi ON oi.order_id = o.id
         LEFT JOIN products p ON p.id = oi.product_id
         GROUP BY o.id, u.name, u.email
         HAVING SUM(p.seller_id <=> ?) > 0
         ORDER BY o.created_at DESC`;
    const [orders] = await pool.query(sql, isAdmin ? [] : [req.user.id, req.user.id, req.user.id]);
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
});

router.post('/:id/cancel', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [req.params.id]);
    const order = rows[0];
    if (!order) { await conn.rollback(); return res.status(404).json({ message: 'Order not found' }); }
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && order.user_id !== req.user.id) { await conn.rollback(); return res.status(403).json({ message: 'Forbidden' }); }
    const allowed = isAdmin ? ['pending', 'processing'] : ['pending'];
    if (!allowed.includes(order.status)) {
      await conn.rollback();
      return res.status(409).json({ message: `An order that is ${order.status} cannot be cancelled` });
    }
    await cancelOrder(conn, order.id);
    await conn.commit();
    mail.notifyOrder(order.id, 'Your order was cancelled.');
    res.json({ message: 'Order cancelled' });
  } catch (err) {
    await conn.rollback().catch(() => {});
    console.error(err);
    res.status(500).json({ message: 'Could not cancel the order' });
  } finally {
    conn.release();
  }
});

router.get('/:id', async (req, res) => {
  const [orders] = await pool.query('SELECT * FROM orders WHERE id = ?', [req.params.id]);
  if (orders.length === 0) return res.status(404).json({ message: 'Order not found' });

  if (req.user.role !== 'admin' && orders[0].user_id !== req.user.id) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const [items] = await pool.query('SELECT * FROM order_items WHERE order_id = ?', [req.params.id]);
  res.json({ ...orders[0], items });
});

router.put('/:id/status', requireRole('admin', 'seller'), async (req, res) => {
  const { status } = req.body;
  if (!Object.keys(TRANSITIONS).includes(status)) return res.status(400).json({ message: 'Invalid status' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT * FROM orders WHERE id = ? FOR UPDATE', [req.params.id]);
    const order = rows[0];
    if (!order) { await conn.rollback(); return res.status(404).json({ message: 'Order not found' }); }

    if (req.user.role !== 'admin') {
      const [items] = await conn.query(
        `SELECT p.seller_id FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`,
        [req.params.id]
      );
      if (items.length === 0 || items.some(i => i.seller_id !== req.user.id)) {
        await conn.rollback();
        return res.status(403).json({ message: 'You can only update orders made up entirely of your products' });
      }
    }

    if (status === order.status) { await conn.rollback(); return res.json({ message: 'Order status updated' }); }
    if (!TRANSITIONS[order.status].includes(status)) {
      await conn.rollback();
      return res.status(409).json({ message: `An order that is ${order.status} cannot become ${status}` });
    }
    if (order.payment_method === 'online' && order.payment_status !== 'paid' && status !== 'cancelled') {
      await conn.rollback();
      return res.status(409).json({ message: 'This online order has not been paid yet' });
    }

    if (status === 'cancelled') {
      await cancelOrder(conn, order.id);
    } else {
      const markPaid = status === 'delivered' && order.payment_method === 'cod';
      await conn.query(
        `UPDATE orders SET status = ?${markPaid ? ", payment_status = 'paid'" : ''} WHERE id = ?`,
        [status, order.id]
      );
    }
    await conn.commit();
    mail.notifyOrder(order.id, `Your order is now: ${status}.`);
    res.json({ message: 'Order status updated' });
  } catch (err) {
    await conn.rollback().catch(() => {});
    console.error(err);
    res.status(500).json({ message: 'Failed to update status' });
  } finally {
    conn.release();
  }
});

module.exports = router;