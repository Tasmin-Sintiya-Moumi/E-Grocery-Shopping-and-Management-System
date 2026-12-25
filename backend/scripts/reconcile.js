// Manual run: npm run reconcile
require('dotenv').config();
const pool = require('../config/db');
const { reconcile } = require('../utils/reconcile');

reconcile()
  .then((s) => console.log('Reconcile result:', JSON.stringify(s)))
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());