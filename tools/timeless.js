#!/usr/bin/env node
'use strict';
/* tools/timeless.js: keeps the long-form library free of any one cohort's calendar, city or people,
 * and keeps its code snippets our own.
 *
 *   node tools/timeless.js                 apply the reviewed edits, re-encode what changed
 *   node tools/timeless.js --list [file]   also print (or write) every single change, before -> after
 *   node tools/timeless.js --check         write nothing; exit 1 if an edit is still to be made, or if
 *                                          a forbidden date, city or name is left anywhere
 *
 * The library's text lives in assets/<name>.<sha256-10>.gz, one gzip file per payload, listed in
 * window.__MANIFEST inside classic.html (and copied into library.html by build-shell.js). For each
 * payload this script: decodes it, applies the edits below, and, only if the text changed, encodes it
 * again (gzip -9, no timestamp, fixed OS byte), names it by its new hash, updates classic.html (and
 * library.html when it is there) and removes the file it replaced. Safe to run twice: a second run
 * finds nothing to do and writes nothing.
 *
 * The edits:
 *   tools/timeless/rules.js        wording: dates, places, people, one learner's machine
 *   tools/timeless/currency.json   facts that have changed since the library was written
 *   tools/timeless/snippets.js     code blocks rewritten in our own way (found by short anchors)
 *   tools/timeless/payloads/<key>  whole payloads kept as plain source (edit these by hand)
 *
 * Node >= 18, no dependencies, no network.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const LIST = args.includes('--list');
const LIST_FILE = LIST && args[args.indexOf('--list') + 1] && !args[args.indexOf('--list') + 1].startsWith('--')
  ? args[args.indexOf('--list') + 1] : null;
const abs = (r) => path.join(ROOT, r);
const die = (m) => { console.error('\ntimeless: FATAL: ' + m + '\n'); process.exit(1); };
const sha10 = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);

const rules = require('./timeless/rules.js');
const snippets = require('./timeless/snippets.js');
const PAYLOADS = path.join(__dirname, 'timeless', 'payloads');

const DOC = 'classic.html';
const MANIFEST_RE = /(<script>window\.__MANIFEST=)(\[[\s\S]*?\])(;)/;
if (!fs.existsSync(abs(DOC))) die(DOC + ' is missing: it carries the payload list');
const docText = fs.readFileSync(abs(DOC), 'utf8');
const mm = MANIFEST_RE.exec(docText);
if (!mm) die(DOC + ' carries no window.__MANIFEST');
const manifest = JSON.parse(mm[2]);

function gzip(text) {
  const b = zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
  b[4] = b[5] = b[6] = b[7] = 0;   /* no timestamp */
  b[9] = 255;                      /* "unknown OS", the same on every machine */
  return b;
}

/* ---- wording: ordered [regex, replacement] pairs. Long base64 runs (the sprint's wheel) are left alone. */
const BLOB = /[A-Za-z0-9+/=\\]{240,}/g;
const log = [];
function applyRules(key, text, list) {
  const parts = [];
  let at = 0, m;
  BLOB.lastIndex = 0;
  while ((m = BLOB.exec(text))) { parts.push([text.slice(at, m.index), true], [m[0], false]); at = m.index + m[0].length; }
  parts.push([text.slice(at), true]);
  return parts.map(([t, edit]) => {
    if (!edit) return t;
    for (const [re, to] of list) {
      const rx = typeof re === 'string' ? new RegExp(re.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : re;
      if (!rx.global) die('rule without the g flag: ' + rx);
      t = t.replace(rx, (...a) => {
        const named = typeof a[a.length - 1] === 'object' ? 1 : 0;
        const src = a[a.length - 1 - named], off = a[a.length - 2 - named], whole = a[0];
        const out = typeof to === 'function' ? to(...a) : to.replace(/\$(\d)/g, (w, d) => (a[Number(d)] == null ? '' : a[Number(d)]));
        if (out !== whole) {
          const l = src.slice(Math.max(0, off - 45), off), r = src.slice(off + whole.length, off + whole.length + 45);
          log.push([key, one(l + whole + r), one(l + out + r)]);
        }
        return out;
      });
    }
    return t;
  }).join('');
}
const one = (s) => s.replace(/\s+/g, ' ');

function edit(key, text) {
  const src = path.join(PAYLOADS, key.replace(/:/g, '__') + (rules.ext(key)));
  if (fs.existsSync(src)) {
    const next = fs.readFileSync(src, 'utf8');
    if (next !== text) log.push([key, '(whole payload)', 'from ' + path.relative(ROOT, src)]);
    return next;
  }
  text = applyRules(key, text, rules.forKey(key));
  for (const s of snippets) {
    if (s.key !== key) continue;
    text = snippet(key, text, s);
  }
  return text;
}

/* One snippet, as tools/timeless/snippets.js describes them. */
function snippet(key, text, s) {
  if (s.swap) return applyRules(key, text, s.swap);
  let at = 0, n = 0;
  if (s.after) {
    at = text.indexOf(s.after);
    if (at < 0) die(key + ': snippet start not found: ' + JSON.stringify(s.after));
  }
  for (;;) {
    let i = text.indexOf(s.from, at);
    if (i < 0) break;
    if (n++ < (s.skip || 0)) { at = i + 1; continue; }
    i += s.from.length;
    const j = text.indexOf(s.to, i);
    if (j < 0) die(key + ': no ' + JSON.stringify(s.to) + ' after ' + JSON.stringify(s.from));
    if (j - i > 6000) die(key + ': the block after ' + JSON.stringify(s.from) + ' runs for ' + (j - i) + ' characters, more than expected');
    if (text.slice(i, j) !== s.with) log.push([key, '(the block after "' + one(s.from).slice(-70) + '")', one(s.with).slice(0, 200)]);
    text = text.slice(0, i) + s.with + text.slice(j);
    at = i + s.with.length + s.to.length;
    if (!s.all) break;
  }
  if (n <= (s.skip || 0)) die(key + ': snippet anchor not found: ' + JSON.stringify(s.from));
  if (!s.all && !s.after && text.indexOf(s.from, at) >= 0) die(key + ': snippet anchor is not unique: ' + JSON.stringify(s.from));
  return text;
}

let changed = 0, problems = 0;
const dead = [], writes = [];   /* nothing is written until every payload has passed */
const bad = (m) => { problems++; console.error('timeless: ' + m); };
for (const rec of manifest) {
  if (!fs.existsSync(abs(rec.file))) die('payload ' + rec.key + ' points at ' + rec.file + ', which is not on disk');
  const buf = fs.readFileSync(abs(rec.file));
  const was = zlib.gunzipSync(buf).toString('utf8');
  const now = edit(rec.key, was);
  const kind = rec.kind;
  if (now !== was && kind === 'json') { try { JSON.parse(now); } catch (e) { die(rec.key + ' is no longer valid JSON: ' + e.message); } }
  const left = rules.leftovers(rec.key, now);
  if (left.length) bad(rec.key + ' still says:\n  ' + left.slice(0, 8).join('\n  '));
  if (now === was) continue;
  changed++;
  if (CHECK) { bad(rec.key + ' has edits to make'); continue; }
  const out = gzip(now);
  const file = rec.file.replace(/\.[0-9a-f]{10}\.gz$/, '.' + sha10(out) + '.gz');
  writes.push([file, out]);
  if (file !== rec.file) dead.push(rec.file);
  rec.file = file;
  rec.raw = Buffer.byteLength(now); rec.gz = out.length; rec.enc = Math.ceil(out.length / 3) * 4;
}

/* the hashed files outside assets/ that also carry the wording (V1's own bundle) */
for (const f of rules.files) {
  const names = fs.readdirSync(abs(f.dir)).filter((n) => f.name.test(n));
  if (names.length !== 1) die('expected one ' + f.dir + '/' + f.name + ', found ' + names.length);
  const was = fs.readFileSync(abs(f.dir + '/' + names[0]), 'utf8');
  const now = applyRules(f.dir + '/' + names[0], was, f.rules);
  const left = rules.leftovers(f.dir, now);
  if (left.length) bad(f.dir + '/' + names[0] + ' still says:\n  ' + left.slice(0, 8).join('\n  '));
  if (now === was) continue;
  changed++;
  if (CHECK) { bad(f.dir + '/' + names[0] + ' has edits to make'); continue; }
  const file = f.dir + '/' + names[0].replace(/\.[0-9a-f]{10}\./, '.' + sha10(Buffer.from(now)) + '.');
  writes.push([file, now]);
  dead.push(f.dir + '/' + names[0]);
  f.was = f.dir + '/' + names[0]; f.now = file;
}

if (!CHECK && !problems) {
  for (const [f, data] of writes) fs.writeFileSync(abs(f), data);
  for (const doc of [DOC, 'library.html']) {
    if (!fs.existsSync(abs(doc))) continue;
    const t = fs.readFileSync(abs(doc), 'utf8');
    let n = t.replace(MANIFEST_RE, (w, a, b, c) => a + JSON.stringify(manifest) + c);
    if (doc === DOC) {
      for (const f of rules.files) if (f.now) n = n.split(f.was).join(f.now);
      n = applyRules(DOC, n, rules.classicDoc);
    }
    if (n !== t) fs.writeFileSync(abs(doc), n);
  }
  for (const f of dead) fs.rmSync(abs(f), { force: true });
  /* files under assets/ that no manifest names any more */
  const keep = new Set(manifest.map((m) => m.file));
  for (const n of fs.readdirSync(abs('assets'))) if (/\.gz$/.test(n) && !keep.has('assets/' + n)) fs.rmSync(abs('assets/' + n));
}

if (LIST) {
  const lines = log.map(([k, a, b]) => k + '\n  - ' + a + '\n  + ' + b);
  if (LIST_FILE) { fs.writeFileSync(LIST_FILE, lines.join('\n') + '\n'); console.log('timeless: ' + log.length + ' changes listed in ' + LIST_FILE); }
  else console.log(lines.join('\n'));
}
if (problems) {
  console.error('timeless' + (CHECK ? ' --check' : '') + ': ' + problems + ' problem' + (problems > 1 ? 's' : '') + (CHECK ? '' : ', so nothing was written'));
  process.exit(1);
}
console.log('timeless' + (CHECK ? ' --check' : '') + ': ' + manifest.length + ' payloads, ' + changed + ' changed, nothing dated left');
