// Role checks with a stubbed database (no MySQL needed)
const test = require('node:test');
const assert = require('node:assert');
const express = require('express');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

process.env.JWT_SECRET = 'test-secret';
const roles = { 1: 'admin', 2: 'seller', 3: 'buyer' };
let itemSellers = [];
pool.query = async (sql, params) => {
  if (sql.startsWith('SELECT role')) return [roles[params[0]] ? [{ role: roles[params[0]] }] : []];
  if (sql.startsWith('SELECT p.seller_id')) return [itemSellers.map(seller_id => ({ seller_id }))];
  if (sql.startsWith('UPDATE')) return [{ affectedRows: 1 }];
  return [[]];
};

const app = express();
app.use(express.json());
app.use('/api/orders', require('../routes/orders'));

async function call(method, path, id, body) {
  const server = app.listen(0);
  const token = jwt.sign({ id, role: 'admin' }, 'test-secret'); // role in token must be ignored
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/orders${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
  });
  server.close();
  return res.status;
}
const ship = id => call('PUT', '/5/status', id, { status: 'shipped' });

test('buyer cannot list all orders, even with a stale admin token', async () => {
  assert.equal(await call('GET', '/all', 3), 403);
});
test('seller and admin can list orders', async () => {
  assert.equal(await call('GET', '/all', 2), 200);
  assert.equal(await call('GET', '/all', 1), 200);
});
test('deleted account is rejected', async () => {
  assert.equal(await call('GET', '/all', 99), 401);
});
test('seller can update only orders that are entirely theirs', async () => {
  itemSellers = [2, 2]; assert.equal(await ship(2), 200);
  itemSellers = [2, 7]; assert.equal(await ship(2), 403);
  itemSellers = [null]; assert.equal(await ship(2), 403);
});
test('admin can update any order', async () => {
  itemSellers = [7]; assert.equal(await ship(1), 200);
});