/* ledger.mjs: read the records, check their shape, find their quotes. No network. FORMAT.md describes a record. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

export const RECHECK = { settled: 730, current: 182, contested: 91, emerging: 91 };
const DAY = 864e5;
const DEFAULTS = { claims: 'freshness/claims', batch: 8, after: '', read_first: [], label: 'freshness' };
const FIELDS = ['id', 'claim', 'standing', 'checked', 'sources', 'used_in', 'replaces', 'watch', 'recheck_days'];
const SOURCE_FIELDS = ['url', 'says', 'expect', 'bump', 'known_gone'];

/* the project is the nearest folder upwards that holds freshness/config.json */
export function findRoot(from = process.cwd()) {
  for (let d = path.resolve(from); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'freshness/config.json'))) return d;
    if (d === path.dirname(d)) return null;
  }
}

export function loadConfig(root) {
  return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(path.join(root, 'freshness/config.json'), 'utf8')) };
}

/* every record, each with `file`, the ledger file it came from; plus what is wrong with them */
export function loadClaims(root, config) {
  const dir = path.join(root, config.claims), claims = [], errors = [];
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const ids = new Map();
  for (const f of files) {
    let list;
    try { list = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { errors.push(`${f}: not valid JSON (${e.message})`); continue; }
    if (!Array.isArray(list)) { errors.push(`${f}: must be an array of records`); continue; }
    for (const [i, c] of list.entries()) {
      const where = `${f}: ${c && c.id ? c.id : 'record ' + (i + 1)}`;
      const wrong = shape(c);
      if (c && c.id && ids.has(c.id)) wrong.push(`the id is already used in ${ids.get(c.id)}`);
      if (wrong.length) { errors.push(...wrong.map((w) => `${where}: ${w}`)); continue; }
      ids.set(c.id, f);
      claims.push({ ...c, file: f });
    }
  }
  return { claims, errors };
}

const text = (v) => typeof v === 'string' && v.trim() !== '';
function shape(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return ['is not a record'];
  const out = [];
  for (const k of Object.keys(c)) if (!FIELDS.includes(k)) out.push(`unknown field "${k}"`);
  if (!text(c.id) || !/^[a-z0-9][a-z0-9-]*$/.test(c.id)) out.push('id must be lower-case letters, digits and dashes');
  if (!text(c.claim)) out.push('claim is missing');
  if (!Object.hasOwn(RECHECK, c.standing ?? '')) out.push(`standing must be one of ${Object.keys(RECHECK).join(', ')}`);
  if (!text(c.checked) || !/^\d{4}-\d\d-\d\d(T[\d:.]+Z)?$/.test(c.checked) || Number.isNaN(checkedAt(c))) out.push('checked must be a date like 2026-01-31');
  else if (Date.parse(c.checked) > Date.now() + DAY) out.push('checked is in the future');
  if (c.recheck_days !== undefined && !(c.recheck_days > 0)) out.push('recheck_days must be a number above 0');
  if (!Array.isArray(c.sources) || !c.sources.length) out.push('needs at least one source');
  else for (const s of c.sources) {
    if (!s || !URL.canParse(s.url) || !/^https?:/.test(s.url)) { out.push(`source url is not a link: ${s && s.url}`); continue; }
    for (const k of Object.keys(s)) if (!SOURCE_FIELDS.includes(k)) out.push(`unknown field "${k}" on source ${s.url}`);
    if (s.bump !== undefined && !['breaking', 'minor', 'any'].includes(s.bump)) out.push(`bump must be breaking, minor or any on ${s.url}`);
  }
  if (!Array.isArray(c.used_in)) out.push('used_in must be a list');
  else for (const u of c.used_in) {
    if (!u || !text(u.file)) out.push('every used_in entry needs a file');
    else if (path.isAbsolute(u.file) || u.file.split('/').includes('..')) out.push(`used_in file must be a path inside the project: ${u.file}`);
  }
  if (c.watch !== undefined && !Array.isArray(c.watch)) out.push('watch must be a list');
  else for (const w of c.watch || []) if (!w || !text(w.arxiv) || !(w.over >= 0)) out.push('a watch needs "arxiv" (a search) and "over" (a number)');
  return out;
}

/* a plain date means "some time that day", so only what happens after that day counts as newer */
export function checkedAt(c) {
  return c.checked.includes('T') ? Date.parse(c.checked) : Date.parse(c.checked + 'T23:59:59Z');
}

/* Records written on one day must not all come due on one day, so each id gets its own fixed stretch, 0.8 to 1.2. */
export function dueAt(c) {
  if (c.recheck_days) return checkedAt(c) + c.recheck_days * DAY;
  const h = crypto.createHash('sha256').update(c.id).digest().readUInt16BE(0) / 65535;
  return checkedAt(c) + RECHECK[c.standing] * (0.8 + 0.4 * h) * DAY;
}

const squash = (s) => s.replace(/\s+/g, ' ').trim();

/* used_in entries whose file is gone, or no longer says what it said */
export function lostQuotes(root, c, cache = new Map()) {
  const out = [];
  for (const u of c.used_in) {
    if (!cache.has(u.file)) cache.set(u.file, readContent(root, u.file));
    const body = cache.get(u.file);
    if (body === null) out.push({ file: u.file, why: 'the file is gone' });
    else if (u.quote) {
      const q = squash(u.quote), inJson = squash(JSON.stringify(u.quote).slice(1, -1));
      if (!body.includes(q) && !body.includes(inJson)) out.push({ file: u.file, why: `the text is no longer there: "${u.quote}"` });
    }
  }
  return out;
}

/* A * in the file name stands for a content hash (assets/week-03.*.gz). Gzipped files are read unpacked. */
function readContent(root, file) {
  let full = path.join(root, file);
  if (path.basename(file).includes('*')) {
    const [head, ...rest] = path.basename(file).split('*');
    const tail = rest.join('*'), dir = path.dirname(full);
    const hit = fs.existsSync(dir) && fs.readdirSync(dir).find((f) => f.startsWith(head) && f.endsWith(tail) && f.length >= head.length + tail.length);
    if (!hit) return null;
    full = path.join(dir, hit);
  }
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  const b = fs.readFileSync(full);
  return squash((full.endsWith('.gz') ? zlib.gunzipSync(b) : b).toString('utf8'));
}

/* set `checked` to now on these ids */
export function markChecked(root, config, ids, now = new Date()) {
  const { claims } = loadClaims(root, config), stamp = now.toISOString().slice(0, 16) + 'Z';
  const missing = ids.filter((id) => !claims.some((c) => c.id === id));
  if (missing.length) throw new Error('no such record: ' + missing.join(', '));
  for (const f of new Set(claims.filter((c) => ids.includes(c.id)).map((c) => c.file))) {
    const p = path.join(root, config.claims, f), list = JSON.parse(fs.readFileSync(p, 'utf8'));
    for (const c of list) if (ids.includes(c.id)) c.checked = stamp;
    fs.writeFileSync(p, JSON.stringify(list, null, 2) + '\n');
  }
  return stamp;
}
