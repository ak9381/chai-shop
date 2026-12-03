'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../src/server');

async function withServer(fn) {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('serves the menu and the page', async () => {
  await withServer(async (base) => {
    const menu = await (await fetch(`${base}/api/menu`)).json();
    assert.ok(menu.menu.length > 0);
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Chai Shop/);
  });
});

test('checkout places an order', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/checkout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lines: [{ id: 'ginger', qty: 2 }], card: 'visa' }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'placed');
    assert.equal(body.totalPaise, 7000);
  });
});

test('checkout refuses a broken cart', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/checkout`, { method: 'POST', body: '{"lines":[]}' });
    assert.equal(res.status, 400);
  });
});

test('unknown paths are 404', async () => {
  await withServer(async (base) => {
    assert.equal((await fetch(`${base}/../etc/passwd`)).status, 404);
    assert.equal((await fetch(`${base}/nope`)).status, 404);
  });
});
