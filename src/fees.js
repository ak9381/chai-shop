'use strict';

const fs = require('node:fs');
const path = require('node:path');

const FEES_PATH = path.join(__dirname, '..', 'config', 'fees.json');

function loadFees(file = FEES_PATH) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// The card fee for one network, in paise, rounded up. table is the parsed config/fees.json.
// No validation here on purpose: the fee table is trusted config, which is exactly why a bad
// push of it is dangerous (see SCENARIOS.md, config/card-fee-typo).
function cardFeePaise(table, network, amountPaise) {
  const entry = (table[table.entries_key || 'fees'] || []).find((row) => row.name === network);
  if (!entry) throw new Error(`no fee for card network: ${network}`);
  return Math.ceil((amountPaise * entry.percent) / 100) + entry.fixed_paise;
}

module.exports = { loadFees, cardFeePaise, FEES_PATH };
