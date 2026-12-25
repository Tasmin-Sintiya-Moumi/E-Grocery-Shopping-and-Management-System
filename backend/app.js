const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const categoryRoutes = require('./routes/categories');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const uploadRoutes = require('./routes/upload');
const cache = require('./utils/cache');
const pool = require('./config/db');

const app = express();
app.set('trust proxy', 1); 

app.use(cors());
app.use(express.json({ limit: '100kb' }));


app.use((req, res, next) => {
  if (req.method !== 'GET') { res.on('finish', () => cache.clear()); return next(); }
  if (!/^\/api\/(products|categories)/.test(req.path)) return next();
  const hit = cache.get(req.originalUrl);
  if (hit) return res.json(hit);
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200) cache.set(req.originalUrl, body);
    return json(body);
  };
  next();
});
app.get('/health', (req, res) => res.send('ok'));
app.get('/health/db', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.send('ok');
  } catch (err) {
    res.status(503).send('database unreachable');
  }
});

app.use('/api/payments', require('./routes/payments').router);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/upload', uploadRoutes);

app.get('/', (req, res) => res.send('Grocery E-Commerce API is running'));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong' });
});

module.exports = app;