'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sdk = require('chai-pay-sdk');
const { checkout } = require('../src/checkout');

test('checkout charges the card total plus the card fee', () => {
  sdk.resetCharges();
  const out = checkout({ lines: [{ id: 'masala', qty: 1 }], card: 'visa' });
  assert.equal(out.status, 'paid');
  assert.equal(out.subtotalPaise, 4000);
  assert.equal(out.cardFeePaise, 80);
  assert.equal(out.totalPaise, 4080);
  const charges = sdk.listCharges();
  assert.equal(charges.length, 1);
  assert.equal(charges[0].amountPaise, 4080);
  assert.equal(charges[0].test, true);
});

test('checkout refuses an unknown card', () => {
  assert.throws(() => checkout({ lines: [{ id: 'masala', qty: 1 }], card: 'diners' }), /unsupported card/);
});
