'use strict';

// Packs the release artefact by hand: a .tgz whose top folder is package/, holding package.json,
// package-lock.json (npm pack leaves the lockfile out, and Ship Gate reads it), the app source,
// the Dockerfile (CI builds the image from these unpacked bytes) and any local file: tarball the
// lockfile points at. Byte-for-byte repeatable on one OS: sorted names, fixed mtime, owner 0,
// gzip header without a time. Prints the path and sha256.
//
//   node tools/pack-artefact.js [out.tgz]      (default: release/chai-shop.tgz)
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'release', 'chai-shop.tgz'));
const INCLUDE = ['package.json', 'package-lock.json', 'Dockerfile', 'src', 'public', 'config', 'scripts', '.github/workflows'];
const MAX_BYTES = 5 * 1024 * 1024; // Ship Gate's cap for a tarball artefact; above it, bind by digest.

function walk(rel, out) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) return;
  const stat = fs.statSync(abs);
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(abs).sort()) walk(path.posix.join(rel, name), out);
  } else if (stat.isFile()) {
    out.push(rel);
  }
}

function localTarballs() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const specs = Object.values({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies });
  return specs.filter((s) => typeof s === 'string' && s.startsWith('file:') && s.endsWith('.tgz')).map((s) => path.posix.normalize(s.slice(5)));
}

function header(name, size) {
  const h = Buffer.alloc(512);
  if (Buffer.byteLength(name) > 100) throw new Error(`path too long for a plain tar header: ${name}`);
  h.write(name, 0);
  h.write('0000644\0', 100);
  h.write('0000000\0', 108);
  h.write('0000000\0', 116);
  h.write(size.toString(8).padStart(11, '0') + '\0', 124);
  h.write('00000000000\0', 136); // mtime 0
  h.write('        ', 148); // checksum placeholder
  h.write('0', 156);
  h.write('ustar\0', 257);
  h.write('00', 263);
  let sum = 0;
  for (const byte of h) sum += byte;
  h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  return h;
}

const files = [];
for (const rel of INCLUDE) walk(rel, files);
for (const rel of localTarballs()) {
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`file: dependency outside the repo: ${rel}`);
  files.push(rel);
}
if (!files.includes('package-lock.json')) throw new Error('package-lock.json is missing; the gate needs it');

const parts = [];
for (const rel of [...new Set(files)].sort()) {
  const data = fs.readFileSync(path.join(ROOT, rel));
  parts.push(header(`package/${rel}`, data.length), data, Buffer.alloc((512 - (data.length % 512)) % 512));
}
parts.push(Buffer.alloc(1024));
const gz = zlib.gzipSync(Buffer.concat(parts), { level: 9 });
gz[9] = 255; // gzip OS byte: "unknown" on every platform, so the bytes do not depend on the OS
if (gz.length > MAX_BYTES) throw new Error(`artefact is ${gz.length} bytes, over the 5 MB cap; bind a sha256 digest instead`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, gz);
const sha = crypto.createHash('sha256').update(gz).digest('hex');
console.log(`${path.relative(process.cwd(), OUT)} ${gz.length} bytes, ${files.length} files, sha256 ${sha}`);
