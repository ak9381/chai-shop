'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadFees, cardFeePaise } = require('../src/fees');

// The maths is tested on a fixed table, not on config/fees.json, so a config push is not covered
// by these tests. That gap is the point of the config scenario in SCENARIOS.md.
const TABLE = {
  entries_key: 'fees',
  fees: [
    { name: 'visa', percent: 2, fixed_paise: 0, currency: 'INR' },
    { name: 'amex', percent: 3, fixed_paise: 200, currency: 'INR' },
  ],
};

test('card fee is a percent plus a fixed part, rounded up', () => {
  assert.equal(cardFeePaise(TABLE, 'visa', 10000), 200);
  assert.equal(cardFeePaise(TABLE, 'amex', 10001), 301 + 200);
});

test('unknown card network is refused', () => {
  assert.throws(() => cardFeePaise(TABLE, 'diners', 100), /no fee/);
});

test('config/fees.json is readable JSON with a fee list', () => {
  const fees = loadFees();
  assert.ok(Array.isArray(fees[fees.entries_key]));
});
