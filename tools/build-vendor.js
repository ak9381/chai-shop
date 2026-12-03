'use strict';

// Packs each vendor-src/<name>-<version>/ folder into vendor/<name>-<version>.tgz with npm pack.
// --ignore-scripts: packing never runs package code. These are TEST packages; see vendor-src/README.md.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'vendor-src');
const OUT = path.join(ROOT, 'vendor');
fs.mkdirSync(OUT, { recursive: true });
for (const name of fs.readdirSync(SRC).sort()) {
  const dir = path.join(SRC, name);
  if (!fs.existsSync(path.join(dir, 'package.json'))) continue;
  const file = execFileSync('npm', ['pack', '--ignore-scripts', '--pack-destination', OUT, dir], { encoding: 'utf8' }).trim().split('\n').pop();
  console.log('vendor/' + file);
}
