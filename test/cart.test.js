'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { priceCart, formatRupees } = require('../src/cart');
const { MENU } = require('../src/menu');

test('menu has teas with whole-paise prices', () => {
  assert.ok(MENU.length >= 3);
  for (const item of MENU) assert.ok(Number.isInteger(item.pricePaise) && item.pricePaise > 0);
});

test('prices a cart', () => {
  const out = priceCart([{ id: 'masala', qty: 2 }, { id: 'lemon', qty: 1 }]);
  assert.equal(out.totalPaise, 2 * 4000 + 3000);
  assert.equal(out.lines[0].name, 'Masala chai');
});

test('refuses unknown items, bad quantities and empty carts', () => {
  assert.throws(() => priceCart([]), /empty/);
  assert.throws(() => priceCart([{ id: 'coffee', qty: 1 }]), /unknown item/);
  assert.throws(() => priceCart([{ id: 'masala', qty: 0 }]), /bad quantity/);
  assert.throws(() => priceCart([{ id: 'masala', qty: 1.5 }]), /bad quantity/);
  assert.throws(() => priceCart([{ id: 'masala', qty: 99 }]), /bad quantity/);
});

test('formats rupees', () => {
  assert.equal(formatRupees(4050), 'Rs 40.50');
});
