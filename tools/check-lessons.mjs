#!/usr/bin/env node
/* tools/check-lessons.mjs: does every lesson hold together? No browser needed.
 *   node tools/check-lessons.mjs [--code]     --code prints every code block as JSON, to run elsewhere
 * Checks that no step starts already done, that "Show me" really finishes it, that text stays short,
 * that code fits the panel, and that every idea a lesson points at exists. */
import fs from 'node:fs';
const { LESSONS, PRIMERS, load } = await import('../app/lessons/index.js');
const ids = new Set(JSON.parse(fs.readFileSync(new URL('../app/data/line.json', import.meta.url))).ideas.map((x) => x.id));
const TONES = ['yellow', 'coral', 'green', 'sky', 'lilac'], bad = [], blocks = [], words = (t) => String(t).replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length;
const val = (v, S) => (typeof v === 'function' ? v(S) : v);
function step(where, b, base, plain) {
  const S = { ...structuredClone(base), ...structuredClone(b.set || {}) }, say = (t) => bad.push(`${where} "${b.h}": ${t}`);
  if (plain && words(b.p) > 62) say(`${words(b.p)} words before the move`);
  if (b.code) { const c = b.code(S); blocks.push([where, b.h, c]); if (plain) say('code in a Plain lesson'); long(where, c); }
  let end = S;
  if (b.pick) { if (b.pick.a.length < 2) say('needs at least two answers'); }
  else {
    if (!b.done) return say('no done()');
    if (b.done(S)) say('starts already done');
    if (b.solve) end = { ...S, ...val(b.solve, S) }; else for (let i = 0; i < 6 && !b.done(end); i++) for (const [, fn] of b.acts || []) end = { ...end, ...fn(end) };
    if (!b.done(end)) say('"Show me" or its buttons do not finish it');
  }
  const after = val(b.after, end); if (!after) say('nothing said afterwards'); else if (plain && words(after) > 66) say(`${words(after)} words afterwards`);
}
function long(where, c) { for (const l of c.split('\n')) if (l.replace(/\s{2,}#.*/, '').length > 54) bad.push(`${where}: code line too long: ${l.trim()}`); }
for (const id in LESSONS) {
  const m = await load(id); if (!ids.has(id)) bad.push(`${id}: not an idea`);
  const P = m.play; if (!TONES.includes(m.tone) || P.tone !== m.tone) bad.push(`${id}: its instrument and its ground need the same tone, one of ${TONES.join(', ')}`);
  if (typeof P.mount !== 'function') bad.push(`${id}: the instrument has no mount()`); if (words(P.h) > 9) bad.push(`${id}: "${P.h}" is long for a first line`); if (words(P.lede) > 28) bad.push(`${id}: ${words(P.lede)} words before their hands are on it`);
  for (const k of ['use', 'nail']) if (!m.real?.[k]) bad.push(`${id}: real.${k} is missing`); if (!/^https:/.test(m.real?.src?.[1])) bad.push(`${id}: the finding needs its source`);
  const t = m.use; for (const l of t.aim.leans || []) if (!PRIMERS[l] && !ids.has(l)) bad.push(`${id}: leans on ${l}, which does not exist`);
  [...t.beats, t.challenge].forEach((b) => step(`${id} use`, b, m.state, false)); if (!t.keep.today) bad.push(`${id}: nothing to use today`);
  if (m.nail.builds.length !== 3) bad.push(`${id}: Expert needs three builds`);
  for (const g of m.nail.builds) { blocks.push([id, g.name, g.code]); long(id, g.code); } blocks.push([id, 'prove', m.nail.prove]); long(id, m.nail.prove);
  for (const n of m.nail.next) if (!ids.has(n)) bad.push(`${id}: next ${n} does not exist`);
}
for (const k in PRIMERS) PRIMERS[k].beats.forEach((b) => step('refresher ' + k, b, PRIMERS[k].state, true));
if (process.argv.includes('--code')) console.log(JSON.stringify(blocks));
else if (bad.length) { console.error(bad.join('\n')); process.exit(1); } else console.log(`${Object.keys(LESSONS).length} lessons and ${Object.keys(PRIMERS).length} refreshers hold together`);
