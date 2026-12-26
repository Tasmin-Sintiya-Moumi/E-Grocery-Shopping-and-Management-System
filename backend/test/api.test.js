process.env.JWT_SECRET = 'test-secret';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const mail = require('../utils/mail');
mail.sendMail = async () => {};

const roles = { 1: 'admin', 2: 'seller', 3: 'buyer' };
let log = [], handler = () => [[]];
pool.query = async (sql, params) => {
  log.push({ sql, params });
  if (sql.startsWith('SELECT role')) return [[{ role: roles[params[0]] }]];
  return handler(sql, params);
};
const app = express();
app.use(express.json());
app.use('/api/products', require('../routes/products'));
app.use('/api/auth', require('../routes/auth'));

async function call(method, path, { id, body } = {}) {
  const server = app.listen(0);
  const headers = { 'Content-Type': 'application/json' };
  if (id) headers.Authorization = 'Bearer ' + jwt.sign({ id }, 'test-secret');
  const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
    method, headers, body: body && JSON.stringify(body)
  });
  server.close();
  return res.status;
}
const owner = seller_id => (sql) => sql.startsWith('SELECT * FROM products') ? [[{ id: 5, seller_id }]] : [{ affectedRows: 1 }];

test('seller cannot edit or delete another seller\'s product', async () => {
  handler = owner(7);
  assert.equal(await call('PUT', '/products/5', { id: 2, body: { price: 1 } }), 403);
  assert.equal(await call('DELETE', '/products/5', { id: 2 }), 403);
});
test('seller can edit and delete their own product; admin can edit any', async () => {
  handler = owner(2);
  assert.equal(await call('PUT', '/products/5', { id: 2, body: { price: 1 } }), 200);
  assert.equal(await call('DELETE', '/products/5', { id: 2 }), 200);
  handler = owner(7);
  assert.equal(await call('PUT', '/products/5', { id: 1, body: { price: 1 } }), 200);
});
test('buyer cannot create products', async () => {
  assert.equal(await call('POST', '/products', { id: 3, body: { name: 'x', price: 1 } }), 403);
});
test('public signup can never create an admin', async () => {
  log = [];
  handler = sql => sql.startsWith('SELECT id') ? [[]] : [{ insertId: 11 }];
  assert.equal(await call('POST', '/auth/register', { body: { name: 'Ann', email: 'a@a.com', password: 'secret123', role: 'admin' } }), 201);  
  const insert = log.find(l => l.sql.startsWith('INSERT INTO users'));
  assert.equal(insert.params[3], 'buyer');
});
test('unverified users cannot log in', async () => {
  const password = await bcrypt.hash('secret1', 4);
  handler = () => [[{ id: 9, email: 'a@a.com', password, role: 'buyer', email_verified: 0 }]];
  assert.equal(await call('POST', '/auth/login', { body: { email: 'a@a.com', password: 'secret1' } }), 403);
});
test('email code: right code passes, wrong code, no attempts left and unknown user fail', async () => {
  const hash = c => crypto.createHmac('sha256', 'test-secret').update(String(c)).digest('hex');
  const run = (user, used, stored) => {
    handler = sql => sql.startsWith('SELECT id') ? [user ? [{ id: 9 }] : []]
      : sql.startsWith('UPDATE email_otps') ? [{ affectedRows: used }]
      : sql.startsWith('SELECT code_hash') ? [[{ code_hash: stored }]] : [{ affectedRows: 1 }];
  };
  run(true, 1, hash(123456));
  assert.equal(await call('POST', '/auth/verify', { body: { email: 'a@a.com', code: '123456' } }), 200);
  assert.equal(await call('POST', '/auth/verify', { body: { email: 'a@a.com', code: '000000' } }), 400);
  run(true, 0, hash(123456));
  assert.equal(await call('POST', '/auth/verify', { body: { email: 'a@a.com', code: '123456' } }), 400);
  run(false, 1, hash(123456));
  assert.equal(await call('POST', '/auth/verify', { body: { email: 'x@a.com', code: '123456' } }), 400);
});