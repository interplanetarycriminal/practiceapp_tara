#!/usr/bin/env node
/* fresh.mjs: is what we wrote still true? Node 20 or later, no dependencies. README.md has the idea. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findRoot, loadConfig, loadClaims, lostQuotes, markChecked, checkedAt, dueAt } from './ledger.mjs';
import { createProber } from './sources.mjs';
import { check } from './check.mjs';
import { order, publish, summary } from './report.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HELP = `node ${path.relative(process.cwd(), path.join(HERE, 'fresh.mjs'))} <command>

  lint            check the records and their quotes, no network
  check [id...]   ask every source; prints what needs a look (exit 1 if anything does)
  try <id...>     show everything the checks see for these claims, for writing a good record
  ok <id...>      these claims were compared with their sources just now
  report          check, then update the GitHub issue and wake the worker if there is new work
  doctor          ask real services about things known to have changed, to prove the checks still see
  init            set up a project: settings, an example record, the weekly workflow

Exit codes: 0 fine, 1 something needs a look, 2 the checker itself is broken.`;

const [command, ...args] = process.argv.slice(2);
const die = (m) => { console.error(m); process.exit(2); };

function open() {
  const root = findRoot();
  if (!root) die('No freshness/config.json here or above. Run init first.');
  const config = loadConfig(root), { claims, errors } = loadClaims(root, config);
  if (errors.length) die('Records to fix:\n' + errors.map((e) => '  ' + e).join('\n'));
  return { root, config, claims };
}
function pick(claims, ids) {
  const missing = ids.filter((id) => !claims.some((c) => c.id === id));
  if (missing.length) die('No such record: ' + missing.join(', '));
  return ids.length ? claims.filter((c) => ids.includes(c.id)) : claims;
}
const summarise = (md) => { if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n'); };

const commands = {
  lint() {
    const { root, claims } = open(), files = new Map();
    const lost = claims.flatMap((c) => lostQuotes(root, c, files).map((l) => `  ${c.id}: ${l.file}, ${l.why}`));
    if (lost.length) { console.log('Quotes to fix:\n' + lost.join('\n')); process.exitCode = 1; }
    else console.log(`${claims.length} records, all in order.`);
  },
  async check() {
    const { root, claims } = open();
    const r = await check({ root, claims: pick(claims, args), prober: createProber() });
    const md = [summary(r), '', order(r.flagged), ...r.unknown.map((u) => `no answer: ${u.id}, ${u.about}, ${u.what}`)].join('\n');
    console.log(md); summarise(md);
    if (r.blind) die('More than half of the sources gave no answer, so this run proves nothing.');
    process.exitCode = r.flagged.length ? 1 : 0;
  },
  async try() {
    const { claims } = open(), prober = createProber();
    if (!args.length) die('Which claim?');
    for (const c of pick(claims, args)) {
      console.log(`${c.id}: since ${c.checked}, looked at again by ${new Date(dueAt(c)).toISOString().slice(0, 10)} at the latest`);
      for (const [about, probe] of [...c.sources.map((s) => [s.url, prober.source(s, checkedAt(c))]), ...(c.watch || []).map((w) => [w.arxiv, prober.watch(w, checkedAt(c))])]) {
        const a = await probe;
        console.log(`  ${a.state.padEnd(8)}${about}\n          ${a.what}${(a.newest || []).map((n) => '\n            ' + n).join('')}`);
      }
    }
  },
  ok() {
    const { root, config } = open();
    if (!args.length) die('Which claim?');
    console.log(`${args.join(', ')}: looked at ${markChecked(root, config, args)}`);
  },
  async report() {
    const { root, config, claims } = open();
    const r = await check({ root, claims, prober: createProber() });
    summarise(summary(r));
    if (r.blind) die('More than half of the sources gave no answer, so this run proves nothing. ' + summary(r));
    await publish(r, { config, procedure: path.relative(root, path.join(HERE, 'UPDATE.md')) });
  },
  async doctor() {
    const prober = createProber(), bad = [], lines = [];
    for (const t of JSON.parse(fs.readFileSync(path.join(HERE, 'canaries.json'), 'utf8'))) {
      const since = Date.parse(t.since), a = await (t.watch ? prober.watch(t.watch, since) : prober.source(t.source, since));
      lines.push(`${a.state === t.expect ? 'ok   ' : a.state === 'unknown' ? 'quiet' : 'WRONG'} ${t.what}: ${a.what}`);
      if (a.state !== t.expect && a.state !== 'unknown') bad.push(t.what);
    }
    console.log(lines.join('\n')); summarise('```\n' + lines.join('\n') + '\n```');
    if (bad.length) die('These checks no longer see a change that is known to be there: ' + bad.join(', '));
  },
  init() {
    const root = process.cwd(), rel = path.relative(root, HERE).split(path.sep).join('/');
    if (rel.startsWith('..')) die('Copy this folder into the project first, then run init from the project folder.');
    const put = (file, content) => {
      const p = path.join(root, file);
      if (fs.existsSync(p)) return console.log('kept    ' + file);
      fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); console.log('written ' + file);
    };
    put('freshness/config.json', JSON.stringify({ batch: 8, after: '', read_first: [] }, null, 2) + '\n');
    if (!fs.existsSync(path.join(root, 'freshness/claims'))) put('freshness/claims/example.json', JSON.stringify([{ id: 'example', claim: 'Replace this with something that is true today and could stop being true.', standing: 'current', checked: new Date().toISOString().slice(0, 10), sources: [{ url: 'https://example.com/', says: 'What in it backs the claim.' }], used_in: [] }], null, 2) + '\n');
    put('.github/workflows/freshness.yml', fs.readFileSync(path.join(HERE, 'workflow.yml'), 'utf8').replaceAll('{{here}}', rel));
  },
};

if (!Object.hasOwn(commands, command ?? '')) { console.log(HELP); process.exit(command && command !== 'help' ? 2 : 0); }
try { await commands[command](); } catch (e) { die(e.message); }
