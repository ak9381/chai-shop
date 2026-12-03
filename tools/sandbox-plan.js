'use strict';

// Works out what the Ship Gate sandbox should try, by comparing this checkout's dependencies with
// a base ref (default origin/main):
//   - a new or changed registry dependency  -> name@exact-version from the lockfile
//   - a new or changed file: tarball        -> the tarball's absolute path (the sandbox accepts it)
// It also writes a sandbox project folder: this checkout's files with the BASE package.json and
// package-lock.json, so the sandbox sees the package as new and runs its install scripts.
// Writes `packages` and `project_dir` to $GITHUB_OUTPUT when that is set.
//
//   node tools/sandbox-plan.js [--base origin/main] [--out <dir>]
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const BASE = opt('--base', 'origin/main');
const OUT = path.resolve(opt('--out', path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'shipgate-base')));
const SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies'];

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
function atBase(file) {
  try {
    return git('show', `${BASE}:${file}`);
  } catch {
    return null; // not on the base ref
  }
}
const deps = (pkg) => Object.assign({}, ...SECTIONS.map((s) => (pkg && pkg[s]) || {}));
const lockVersion = (lock, name) => (((lock && lock.packages) || {})[`node_modules/${name}`] || {}).version || '';

const headPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const headLock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
const baseText = atBase('package.json');
const baseLockText = atBase('package-lock.json');
const basePkg = baseText ? JSON.parse(baseText) : {};
const baseLock = baseLockText ? JSON.parse(baseLockText) : {};

const packages = [];
const before = deps(basePkg);
for (const [name, spec] of Object.entries(deps(headPkg)).sort()) {
  const changed = before[name] !== spec || lockVersion(baseLock, name) !== lockVersion(headLock, name);
  if (!changed) continue;
  if (spec.startsWith('file:')) {
    const local = path.resolve(ROOT, spec.slice(5));
    if (!local.startsWith(ROOT + path.sep)) throw new Error(`file: dependency outside the repo: ${spec}`);
    packages.push(local);
  } else {
    const version = lockVersion(headLock, name);
    if (!version) throw new Error(`${name} is not pinned in package-lock.json; fail closed`);
    packages.push(`${name}@${version}`);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
execFileSync('/bin/sh', ['-c', 'git archive --format=tar HEAD | tar -x -C "$0"', OUT], { cwd: ROOT });
fs.rmSync(path.join(OUT, '.github'), { recursive: true, force: true });
const basePkgOut = baseText || JSON.stringify({ ...headPkg, ...Object.fromEntries(SECTIONS.map((s) => [s, {}])) }, null, 2) + '\n';
fs.writeFileSync(path.join(OUT, 'package.json'), basePkgOut);
if (baseLockText) fs.writeFileSync(path.join(OUT, 'package-lock.json'), baseLockText);
else fs.rmSync(path.join(OUT, 'package-lock.json'), { force: true });

console.log(`base ref: ${BASE}${baseText ? '' : ' (no package.json there; every dependency counts as new)'}`);
console.log(packages.length ? `new or changed packages:\n  ${packages.join('\n  ')}` : 'no new or changed packages; the sandbox step is skipped');
console.log(`sandbox project folder: ${OUT}`);
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `packages=${packages.join(' ')}\nproject_dir=${OUT}\n`);
}
