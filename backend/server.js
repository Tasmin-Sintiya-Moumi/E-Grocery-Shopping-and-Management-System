require('dotenv').config();
const app = require('./app');
const pool = require('./config/db');
const { migrate } = require('./scripts/migrate');

const PORT = process.env.PORT 

async function start() {
  
  for (let attempt = 1; ; attempt++) {
    try {
      await migrate(pool);
      break;
    } catch (err) {
      console.error(`Database not ready (attempt ${attempt}/5): ${err.message}`);
      if (attempt >= 5) process.exit(1);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }

  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

  
  if (process.env.SSL_STORE_ID && process.env.NODE_ENV !== 'test') {
    const { reconcile } = require('./utils/reconcile');
    setInterval(() => {
      reconcile()
        .then((s) => { if (s.marked_paid || s.orders_cancelled || s.errors.length) console.log('reconcile:', JSON.stringify(s)); })
        .catch((e) => console.error('reconcile failed:', e.message));
    }, 10 * 60 * 1000).unref();
  }
}

start();