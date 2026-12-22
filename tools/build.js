#!/usr/bin/env node
'use strict';
/* tools/build.js: builds everything that is generated, in order.
 *
 *   node tools/build.js            build
 *   node tools/build.js --check    change nothing; exit 1 when anything on disk is out of step
 *
 * 1 timeless     assets/*.gz, classic.html   the reading, cleaned of dates (tools/timeless.js)
 * 2 bench index  app/bench/index.json        from app/bench/ex/*.json (app/bench/build-index.js)
 * 3 line         app/data/line.json, q/, case/   the path (tools/build-line.js)
 * 4 library      library.html, next.html, shell/   (tools/build-shell.js)
 * 5 worker       app/data/offline.json, sw.js   (tools/build-sw.js), last: it hashes all the others
 *
 * Run it after any change to the site, before you publish: it is what gives the worker a new version, and so
 * what tells installed copies that there is something new. Node 18 or newer, nothing to install.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');
for (const a of process.argv.slice(2)) if (a !== '--check') { console.error('unknown option ' + a); process.exit(2); }

const run = (file, args) => spawnSync(process.execPath, [file].concat(args || []), { stdio: 'inherit' }).status === 0;
const at = (p) => path.join(ROOT, p);

/* A step with no --check of its own: run a copy of it in a scratch folder that points at the real inputs,
   then compare what it wrote. */
function compare(script, outputs) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tara-check-'));
  try {
    const own = new Set(['tools', '.git', ...outputs.map((o) => o.split('/')[0])]);
    for (const e of fs.readdirSync(ROOT)) if (!own.has(e)) fs.symlinkSync(at(e), path.join(tmp, e));
    fs.mkdirSync(path.join(tmp, 'tools'));
    fs.copyFileSync(at(script), path.join(tmp, script));
    fs.cpSync(at('app'), path.join(tmp, 'app'), { recursive: true });
    if (!run(path.join(tmp, script))) return false;
    const files = (dir) => (fs.statSync(dir).isDirectory() ? fs.readdirSync(dir).map((f) => path.join(dir, f)) : [dir]);
    const off = [];
    for (const o of outputs) {
      const a = new Map(files(at(o)).map((f) => [path.basename(f), fs.readFileSync(f)]));
      const b = new Map(files(path.join(tmp, o)).map((f) => [path.basename(f), fs.readFileSync(f)]));
      for (const k of new Set([...a.keys(), ...b.keys()])) if (!a.has(k) || !b.has(k) || !a.get(k).equals(b.get(k))) off.push(o + (o.endsWith(k) ? '' : '/' + k));
    }
    if (off.length) console.error('  out of step: ' + off.join(', '));
    return !off.length;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

const STEPS = [
  ['timeless', () => run(at('tools/timeless.js'), CHECK ? ['--check'] : [])],
  ['bench index', () => {
    const f = 'app/bench/build-index.js';
    if (!fs.existsSync(at(f))) return true;
    return run(at(f), CHECK ? ['--check'] : []);
  }],
  ['line', () => (CHECK ? compare('tools/build-line.js', ['app/data/line.json', 'app/data/q', 'app/data/case', 'app/data/guess.json']) : run(at('tools/build-line.js')))],
  ['library', () => run(at('tools/build-shell.js'), CHECK ? ['--check'] : [])],
  ['worker', () => run(at('tools/build-sw.js'), CHECK ? ['--check'] : [])]
];
const bad = [];
for (const [name, step] of STEPS) {
  if (step()) continue;
  bad.push(name);
  if (!CHECK) break;                    // a later step would build on a broken one
}
if (bad.length) { console.error('\nbuild' + (CHECK ? ' --check' : '') + ': ' + bad.join(', ') + (CHECK ? ' out of step. Run node tools/build.js' : ' failed')); process.exit(1); }
console.log('\nbuild' + (CHECK ? ' --check: everything is in step' : ': done'));
