const test = require('node:test');
const assert = require('node:assert');
const pool = require('../config/db');
const mail = require('../utils/mail');
const { markPaid } = require('../routes/payments');

mail.notifyOrder = async () => {};
pool.query = async sql => sql.startsWith('SELECT') ? [[{ total_amount: '100.00' }]] : [{ affectedRows: 1 }];
const good = { status: 'VALID', tran_id: 'EG-1', currency_type: 'BDT', currency_amount: '100.00' };

test('matching payment is accepted', async () => assert.equal(await markPaid(good), true));
test('wrong amount, currency or status is rejected', async () => {
  for (const bad of [{ currency_amount: '1.00' }, { currency_type: 'USD' }, { status: 'FAILED' }]) {
    assert.equal(await markPaid({ ...good, ...bad }), false);
  }
});