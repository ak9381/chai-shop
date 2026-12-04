'use strict';

// Routes are tested as a function, without opening a socket, so the tests also pass in a sandbox
// with the network cut.
const test = require('node:test');
const assert = require('node:assert/strict');
const { route } = require('../src/server');

const call = async (method, pathname, body) => {
  const out = await route(method, pathname, async () => body);
  return { status: out.status, text: out.body, json: () => JSON.parse(out.body) };
};

test('serves the menu and the page', async () => {
  const menu = (await call('GET', '/api/menu')).json();
  assert.ok(menu.menu.length > 0);
  const page = await call('GET', '/');
  assert.equal(page.status, 200);
  assert.match(page.text, /Chai Shop/);
});

test('checkout places an order', async () => {
  const res = await call('POST', '/api/checkout', { lines: [{ id: 'ginger', qty: 2 }], card: 'mastercard' });
  assert.equal(res.status, 200);
  const body = res.json();
  assert.equal(body.status, 'paid');
  assert.equal(body.totalPaise, 7140); // 7000 + 2% mastercard fee
});

test('checkout refuses a broken cart', async () => {
  assert.equal((await call('POST', '/api/checkout', { lines: [] })).status, 400);
});

test('/version answers even without a gated build', async () => {
  const res = await call('GET', '/version');
  assert.equal(res.status, 200);
  assert.equal(typeof res.json().digest, 'string');
});

test('unknown paths are 404', async () => {
  assert.equal((await call('GET', '/../etc/passwd')).status, 404);
  assert.equal((await call('GET', '/nope')).status, 404);
});
