require('dotenv').config();
const pool = require('../config/db');
const { markPaid, host, creds } = require('../routes/payments');

async function main() {
  const [orders] = await pool.query(
    "SELECT id FROM orders WHERE payment_status = 'unpaid' AND created_at > NOW() - INTERVAL 7 DAY");
  for (const { id } of orders) {
    const q = new URLSearchParams({ ...creds(), tran_id: `EG-${id}`, format: 'json' });
    const data = await (await fetch(`${host()}/validator/api/merchantTransIDvalidationAPI.php?${q}`)).json();
    for (const p of data.element || []) {
      if (await markPaid(p)) { console.log(`Order ${id} reconciled`); break; }
    }
  }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());