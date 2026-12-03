'use strict';

const { findItem } = require('./menu');

const MAX_QTY = 20;

// lines: [{ id, qty }]. Returns { lines: [{ id, name, qty, pricePaise, linePaise }], totalPaise }.
// Throws on unknown items or silly quantities, so checkout never prices a broken cart.
function priceCart(lines) {
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new Error('cart is empty');
  }
  const priced = lines.map((line) => {
    const item = findItem(line && line.id);
    if (!item) throw new Error(`unknown item: ${line && line.id}`);
    const qty = Number(line.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      throw new Error(`bad quantity for ${item.id}: ${line.qty}`);
    }
    return { id: item.id, name: item.name, qty, pricePaise: item.pricePaise, linePaise: qty * item.pricePaise };
  });
  const totalPaise = priced.reduce((sum, line) => sum + line.linePaise, 0);
  return { lines: priced, totalPaise };
}

function formatRupees(paise) {
  return `Rs ${(paise / 100).toFixed(2)}`;
}

module.exports = { priceCart, formatRupees, MAX_QTY };
