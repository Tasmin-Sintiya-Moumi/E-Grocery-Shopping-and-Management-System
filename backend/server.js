const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const categoryRoutes = require('./routes/categories');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const uploadRoutes = require('./routes/upload');

const app = express();

app.use(cors());
app.use(express.json());
const cache = new Map();
app.use((req, res, next) => {
  if (req.method !== 'GET') { res.on('finish', () => cache.clear()); return next(); }
  if (!/^\/api\/(products|categories)/.test(req.path)) return next();
  const hit = cache.get(req.originalUrl);
  if (hit && hit.until > Date.now()) return res.json(hit.body);
  const json = res.json.bind(res);
  res.json = body => {
    if (res.statusCode === 200 && cache.size < 200) cache.set(req.originalUrl, { body, until: Date.now() + 60000 });
    return json(body);
  };
  next();
});
app.get('/health', (req, res) => res.send('ok'));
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

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));