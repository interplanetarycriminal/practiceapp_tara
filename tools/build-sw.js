#!/usr/bin/env node
'use strict';
/* tools/build-sw.js: the service worker and the "save for offline" lists.
 *
 *   node tools/build-sw.js            write app/data/offline.json and sw.js
 *   node tools/build-sw.js --check    write nothing; exit 1 when either is out of step
 *
 * CORE is what the worker fetches on install: the app itself, the library's shell, the drawing engine and
 * three.js. The worker's VERSION is a hash of every byte of it, so any change to any of them is a new
 * version, and nothing else is. Deterministic, no dependencies, no network.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');
const QUIET = process.argv.includes('--quiet');
const abs = (p) => path.join(ROOT, p);
const read = (p) => fs.readFileSync(abs(p));
const sha = (b, n) => crypto.createHash('sha256').update(b).digest('hex').slice(0, n || 10);
const die = (m) => { console.error('build-sw: ' + m); process.exit(1); };

/* every file under a folder, sorted, as site paths */
function walk(dir, test) {
  const out = [];
  const go = (d) => {
    if (!fs.existsSync(abs(d))) return;
    for (const e of fs.readdirSync(abs(d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (e.name.startsWith('.') || e.name === '__pycache__') continue;
      const p = d + '/' + e.name;
      if (e.isDirectory()) go(p); else if (!test || test(p)) out.push(p);
    }
  };
  go(dir);
  return out;
}
/* files that are for building or trying things out, never asked for by the app */
const OFFSTAGE = /(^|\/)(dev\.html|dev\.js|build-[\w-]+\.js|check\.py|[\w-]+\.test\.js|[\w.-]+\.md)$/;
const live = (p) => !OFFSTAGE.test(p);

/* ---------------------------------------------------------------- the lists */
const OFFLINE = 'app/data/offline.json';
const CORE = [
  'index.html', 'library.html', 'manifest.json',
  ...walk('app', (p) => live(p) && /\.(js|mjs|css|html|svg|woff2)$/.test(p)),
  'app/data/line.json', 'app/bench/index.json', OFFLINE,
  'src/brand/tokens.css', 'src/brand/fonts.css', 'src/brand/components.css',
  ...walk('src/brand/fonts', (p) => /\.woff2$/.test(p)),
  ...walk('shell'), ...walk('shared', live), ...walk('icons'),
  'objects/vendor/three.js', 'intuition/engine.js', 'intuition/node-film.js'
].filter((p, i, a) => a.indexOf(p) === i && (p === OFFLINE || fs.existsSync(abs(p))));

const manifest = JSON.parse(/window\.__MANIFEST=(\[[\s\S]*?\]);/.exec(read('library.html').toString())[1]);
const ASSETS = [...new Set(manifest.map((m) => m.file))].sort();
const inCore = new Set(CORE);
const rest = (list) => list.filter((p) => !inCore.has(p));

const GROUPS = [
  { id: 'ideas', label: 'Every idea', about: 'the 215 ideas with their films, cases, questions and 3D models',
    files: rest([...walk('app/data', (p) => p.endsWith('.json')), ...walk('app/keepsakes'), ...walk('intuition', live), ...walk('objects', live)]) },
  { id: 'library', label: 'The library', about: 'study packs, demos, cases, the concept map, the sprint and the drill questions',
    files: rest([...ASSETS, ...walk('vendor/fonts', (p) => p.endsWith('.css') || p.endsWith('.woff2')), ...walk('vendor/highlight', (p) => p.endsWith('.js')),
      ...walk('vendor/three-r128', (p) => p.endsWith('.js')), ...walk('vendor/three-0.160', (p) => p.endsWith('.js'))]) },
  { id: 'build', label: 'Python for Build', about: 'Python itself, numpy, einops and every exercise',
    files: rest([...walk('vendor/pyodide', (p) => live(p) && !/licences\//.test(p)), ...walk('app/bench', live)]) },
  { id: 'lab', label: 'The Lab and its model', about: 'GPT-2 small, the twelve tools, neuron notes and saved results. The SAE dictionaries stay a download of their own.',
    files: rest([...walk('lab', (p) => live(p) && !/^lab\/(bench\/(?!specs\/)|checks|precompute|data\/sae|model\/LICENSE)/.test(p))]) }
];
const offline = { version: 1, note: 'Built by tools/build-sw.js. Do not edit by hand.',
  groups: GROUPS.map((g) => {
    const files = g.files.map((p) => { const b = read(p); return [p, b.length, sha(b)]; });
    return { id: g.id, label: g.label, about: g.about, bytes: files.reduce((n, f) => n + f[1], 0), files };
  }) };
const offlineText = '{"version":1,"note":' + JSON.stringify(offline.note) + ',"groups":[\n' +
  offline.groups.map((g) => { const { files, ...head } = g; return JSON.stringify(head).slice(0, -1) + ',"files":[\n' + files.map((f) => JSON.stringify(f)).join(',\n') + ']}'; }).join(',\n') + '\n]}\n';
JSON.parse(offlineText);

/* ---------------------------------------------------------------- the worker */
const tpl = read('tools/sw.tpl.js').toString();
const h = crypto.createHash('sha256').update(tpl);
for (const p of CORE) h.update(p).update('\0').update(p === OFFLINE ? offlineText : read(p));
for (const a of ASSETS) h.update(a);
const VERSION = h.digest('hex').slice(0, 12);
const VENDOR = sha([...walk('vendor'), ...walk('objects/vendor')].map((p) => p + sha(read(p))).join('\n'));
let sw = tpl;
for (const [mark, val] of [['__VERSION__', VERSION], ['__VENDOR__', VENDOR], ['__CORE__', JSON.stringify(CORE, null, 1)], ['__ASSETS__', JSON.stringify(ASSETS, null, 1)]]) {
  if (sw.split(mark).length !== 2) die('tools/sw.tpl.js must carry ' + mark + ' exactly once');
  sw = sw.replace(mark, () => val);
}
new vm.Script(sw, { filename: 'sw.js' });

/* ---------------------------------------------------------------- write, or compare */
const out = [[OFFLINE, offlineText], ['sw.js', sw]];
const stale = out.filter(([p, t]) => !fs.existsSync(abs(p)) || read(p).toString() !== t).map(([p]) => p);
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
if (CHECK) {
  if (stale.length) { console.error('build-sw --check: out of step: ' + stale.join(', ') + '. Run node tools/build.js'); process.exit(1); }
  if (!QUIET) console.log('build-sw --check: sw.js and ' + OFFLINE + ' are in step (version ' + VERSION + ')');
} else {
  for (const [p, t] of out) if (stale.includes(p)) { fs.mkdirSync(path.dirname(abs(p)), { recursive: true }); fs.writeFileSync(abs(p), t); }
  if (!QUIET) {
    console.log('build-sw: version ' + VERSION + ', ' + CORE.length + ' core files, ' + mb(CORE.reduce((n, p) => n + fs.statSync(abs(p)).size, 0)));
    for (const g of offline.groups) console.log('  offline ' + g.id.padEnd(8) + String(g.files.length).padStart(4) + ' files  ' + mb(g.bytes));
  }
}
