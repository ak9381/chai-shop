'use strict';

const { priceCart } = require('./cart');

// main has no online payments: an order is priced and paid at the counter.
function checkout(body) {
  const priced = priceCart(body && body.lines);
  return {
    status: 'placed',
    payment: 'pay at the counter',
    lines: priced.lines,
    totalPaise: priced.totalPaise,
  };
}

module.exports = { checkout };
