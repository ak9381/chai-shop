'use strict';

// TEST: injected fault to show the mid-rollout alert (SCENARIOS.md, row 7). These tests pin the
// fault down: it is reachable, it hits only Kashmiri kahwa, and every other item still pays.
const test = require('node:test');
const assert = require('node:assert/strict');
const { route } = require('../src/server');
const { TEST_FAULT_ITEM } = require('../src/checkout');

const order = async (id) => route('POST', '/api/checkout', async () => ({ lines: [{ id, qty: 1 }], card: 'visa' }));

test('TEST: the injected fault fails checkout for Kashmiri kahwa only', async () => {
  assert.equal(TEST_FAULT_ITEM, 'kashmiri');
  const bad = await order('kashmiri');
  assert.equal(bad.status, 400);
  assert.match(JSON.parse(bad.body).error, /^TEST: injected fault/);
  for (const id of ['masala', 'ginger', 'elaichi', 'lemon']) {
    assert.equal((await order(id)).status, 200, id);
  }
});
