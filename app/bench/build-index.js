#!/usr/bin/env node
/* Validates every app/bench/ex/*.json and writes app/bench/index.json in path order.
   node app/bench/build-index.js [--check]     (--check: say what is off, write nothing) */
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const line = JSON.parse(fs.readFileSync(path.join(HERE, '../data/line.json'), 'utf8'));
const at = new Map(line.ideas.map((x, i) => [x.id, i]));
const KINDS = ['heat', 'bars', 'line', 'image', 'text', 'plane'];
const bad = [];
const soft = [];
const list = [];
const text = (x) => typeof x === 'string' ? x.trim() : Array.isArray(x) ? x.join('\n').trim() : '';

for (const f of fs.readdirSync(path.join(HERE, 'ex')).filter((x) => x.endsWith('.json')).sort()) {
  let e;
  try { e = JSON.parse(fs.readFileSync(path.join(HERE, 'ex', f), 'utf8')); } catch (err) { bad.push(`${f}: not valid JSON (${err.message})`); continue; }
  const no = (m) => bad.push(`${f}: ${m}`);
  if (`${e.id}.json` !== f) no(`id "${e.id}" is not the file name`);
  for (const k of ['title', 'why', 'setup', 'starter', 'solution', 'torch', 'then']) if (!text(e[k])) no(`${k} is missing`);
  for (const t of ['1', '2', '3']) if (!text(e.brief && e.brief[t])) no(`brief ${t} is missing`);
  if (!(e.minutes >= 1 && e.minutes <= 10)) no('minutes should be 2 to 6');
  if (!at.has(e.idea)) no(`no idea called "${e.idea}" in line.json`);
  else if (line.ideas[at.get(e.idea)].w !== e.week) soft.push(`${f}: week ${e.week}, but its idea is in week ${line.ideas[at.get(e.idea)].w}`);
  if (!Array.isArray(e.also)) no('also should be a list');
  else for (const a of e.also) if (!at.has(a)) no(`also: no idea called "${a}"`);
  if (!Array.isArray(e.checks) || !e.checks.length) no('checks are missing');
  else for (const c of e.checks) if (!text(c.name) || !text(c.code) || !text(c.hint)) no('a check needs name, code and hint');
  if (!Array.isArray(e.shows) || !e.shows.some((x) => x.mine)) no('needs a picture with mine and want');
  else for (const x of e.shows) if (!KINDS.includes(x.kind) || !x.title || !(x.given || (x.mine && x.want))) no(`picture "${x.title}" is not complete`);
  if (!Array.isArray(e.hints) || !e.hints.length) no('hints are missing');
  if (!fs.existsSync(path.join(HERE, 'want', f))) soft.push(`${f}: no baked target pictures (run check.py --bake)`);
  const idea = line.ideas[at.get(e.idea)] || {};
  list.push({ id: e.id, idea: e.idea, also: e.also, week: e.week, section: e.section, minutes: e.minutes, title: e.title, why: e.why, ideaTitle: idea.title, ideaLabel: idea.label });
}
list.sort((a, b) => a.week - b.week || at.get(a.idea) - at.get(b.idea) || (a.id < b.id ? -1 : 1));
soft.forEach((m) => console.log('~ ' + m));
bad.forEach((m) => console.log('- ' + m));
if (!bad.length && !process.argv.includes('--check')) fs.writeFileSync(path.join(HERE, 'index.json'), JSON.stringify({ exercises: list }, null, 1) + '\n');
console.log(`${list.length} exercises, ${bad.length} to fix${bad.length ? '; index.json not written' : ''}`);
process.exit(bad.length ? 1 : 0);
