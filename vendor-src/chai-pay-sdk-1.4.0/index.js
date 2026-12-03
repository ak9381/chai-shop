'use strict';

// chai-pay-sdk: a FAKE payment SDK for the Chai Shop demo. It talks to no payment provider.
// charge() only records a pretend charge in memory and returns it.
const crypto = require('node:crypto');

const charges = [];

function charge({ amountPaise, currency = 'INR', card = 'visa', reference = '' } = {}) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error('amountPaise must be a positive whole number');
  if (currency !== 'INR') throw new Error(`unsupported currency: ${currency}`);
  const record = {
    id: 'ch_test_' + crypto.randomBytes(6).toString('hex'),
    status: 'succeeded',
    amountPaise,
    currency,
    card,
    reference: String(reference).slice(0, 64),
    test: true,
  };
  charges.push(record);
  return record;
}

function listCharges() {
  return charges.slice();
}

function resetCharges() {
  charges.length = 0;
}

module.exports = { charge, listCharges, resetCharges, version: require('./package.json').version };
