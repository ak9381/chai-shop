'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sdk = require('chai-pay-sdk');
const { checkout, receiptTime } = require('../src/checkout');

test('checkout charges the card total plus the card fee', () => {
  sdk.resetCharges();
  const out = checkout({ lines: [{ id: 'masala', qty: 1 }], card: 'mastercard' });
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

test('the receipt prints shop time (IST)', () => {
  assert.equal(receiptTime(new Date('2026-12-04T13:12:00Z')), '4 Dec 2026, 6:42 pm');
});

test('every card fee in config/fees.json is a number', () => {
  const { loadFees } = require('../src/fees');
  for (const row of loadFees().fees) {
    assert.equal(typeof row.percent, 'number', `${row.name}.percent`);
    assert.equal(typeof row.fixed_paise, 'number', `${row.name}.fixed_paise`);
  }
});
