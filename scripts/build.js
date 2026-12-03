'use strict';

// Build: copy the static page to dist/, bake the menu into dist/menu.json, check the fee table parses.
const fs = require('node:fs');
const path = require('node:path');
const { MENU } = require('../src/menu');
const { loadFees } = require('../src/fees');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
for (const name of fs.readdirSync(path.join(root, 'public'))) {
  fs.copyFileSync(path.join(root, 'public', name), path.join(dist, name));
}
fs.writeFileSync(path.join(dist, 'menu.json'), JSON.stringify({ menu: MENU }, null, 2) + '\n');
const fees = loadFees();
console.log(`built dist/: ${fs.readdirSync(dist).length} files, ${MENU.length} teas, ${fees[fees.entries_key].length} card fee rows`);
