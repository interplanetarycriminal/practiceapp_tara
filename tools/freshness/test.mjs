/* node --test test.mjs: no network, no clock to wait for. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadConfig, loadClaims, lostQuotes, markChecked, checkedAt, dueAt } from './ledger.mjs';
import { createProber, moved, plain } from './sources.mjs';
import { check } from './check.mjs';
import { plan, publish } from './report.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHECKED = '2026-06-01', since = Date.parse('2026-06-01T23:59:59Z');
const claim = (o = {}) => ({ id: 'a', claim: 'A is so.', standing: 'current', checked: CHECKED, sources: [{ url: 'https://site.test/page' }], used_in: [], ...o });
function project(records, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'fresh-'));
  for (const [f, b] of Object.entries({ 'freshness/config.json': '{}', 'freshness/claims/a.json': JSON.stringify(records), ...files })) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), b);
  }
  return root;
}
/* answers: [substring of the url, body or status] */
function web(answers) {
  const calls = [];
  const fetch = async (url) => {
    calls.push(url);
    const hit = answers.find(([part]) => url.includes(part));
    const a = hit ? hit[1] : 404;
    if (a instanceof Error) throw a;
    return { status: typeof a === 'number' ? a : 200, url: (hit && hit[2]) || url, text: async () => (typeof a === 'number' ? '' : typeof a === 'string' ? a : JSON.stringify(a)) };
  };
  return { calls, prober: createProber({ fetch, wait: async () => {}, githubToken: '' }) };
}
const feed = (...e) => `<feed><opensearch:totalResults>${e.length}</opensearch:totalResults>${e.join('')}</feed>`;
const paper = (id, v, updated, extra = '') => `<entry><id>http://arxiv.org/abs/${id}v${v}</id><updated>${updated}</updated><title>Paper ${id}</title><summary>We show.</summary>${extra}</entry>`;
const state = async (answers, source) => (await web(answers).prober.source(typeof source === 'string' ? { url: source } : source, since)).state;

test('records: shape is checked, and mistakes are named', () => {
  const root = project([claim(), claim(), claim({ id: 'b', standing: 'maybe' }), claim({ id: 'c', sources: [] }), claim({ id: 'd', checked: 'June' }), claim({ id: 'e', note: 1 }), claim({ id: 'f', used_in: [{ file: '../x' }] })]);
  const { claims, errors } = loadClaims(root, loadConfig(root));
  assert.equal(claims.length, 1);
  assert.equal(errors.length, 6);
  assert.match(errors.join(), /already used.*standing.*at least one source.*checked must.*unknown field "note".*inside the project/s);
});

test('quotes: found in text, JSON and gzip, reported when edited or gone', () => {
  const root = project([], { 'a.md': 'One\n  two "three".', 'a.json': JSON.stringify({ t: 'say "hi"' }), 'z/p.12ab.gz': zlib.gzipSync('packed words') });
  const lost = (file, quote) => lostQuotes(root, claim({ used_in: [{ file, quote }] })).length;
  assert.deepEqual([lost('a.md', 'One two "three"'), lost('a.json', 'say "hi"'), lost('z/p.*.gz', 'packed words'), lost('a.md')], [0, 0, 0, 0]);
  assert.deepEqual([lost('a.md', 'four'), lost('b.md', 'One'), lost('z/q.*.gz', 'packed')], [1, 1, 1]);
});

test('age: shorter for contested claims, spread out, exact when asked', () => {
  const days = (c) => (dueAt(c) - checkedAt(c)) / 864e5;
  const spread = Array.from({ length: 50 }, (_, i) => days(claim({ id: 'c' + i })));
  assert.ok(Math.min(...spread) >= 145 && Math.max(...spread) <= 219 && Math.max(...spread) - Math.min(...spread) > 40);
  assert.ok(days(claim({ standing: 'contested' })) < days(claim({ standing: 'settled' })));
  assert.equal(days(claim({ recheck_days: 30 })), 30);
});

test('ok: moves the date and only that', () => {
  const root = project([claim(), claim({ id: 'b' })]), config = loadConfig(root);
  markChecked(root, config, ['b'], new Date('2026-07-01T10:11:12Z'));
  assert.deepEqual(loadClaims(root, config).claims.map((c) => c.checked), [CHECKED, '2026-07-01T10:11Z']);
  assert.throws(() => markChecked(root, config, ['zz']), /no such record/);
});

test('versions: breaking follows the leftmost number that is not 0', () => {
  assert.deepEqual([moved('1.2.3', '1.9.0'), moved('1.2.3', '2.0.0'), moved('0.3.1', '0.3.9'), moved('0.3.1', '0.4.0'), moved('0.3.1', '1.0.0')], [false, true, false, true, true]);
  assert.deepEqual([moved('1.2.3', '1.3.0', 'minor'), moved('1.2.3', '1.2.4', 'minor'), moved('1.2.3', '1.2.4', 'any'), moved('2.0', '1.9', 'any')], [true, false, true, false]);
});

test('arXiv papers: revision, withdrawal, unknown id, and one call for many', async () => {
  const w = web([['id_list', feed(paper('2601.00001', 1, '2026-01-02T00:00:00Z'), paper('2601.00002', 3, '2026-07-02T00:00:00Z'), paper('2601.00003', 2, '2026-03-01T00:00:00Z', '<arxiv:comment xmlns:arxiv="x">This paper has been withdrawn by the author</arxiv:comment>'))]]);
  const src = [1, 2, 3].map((n) => ({ url: `https://arxiv.org/abs/2601.0000${n}` }));
  await w.prober.warm(src);
  assert.deepEqual(await Promise.all(src.map(async (s) => (await w.prober.source(s, since)).state)), ['same', 'changed', 'gone']);
  assert.equal(w.calls.length, 1);
  assert.equal((await w.prober.source({ url: 'https://arxiv.org/pdf/2601.99999' }, since)).state, 'gone');
  assert.equal(await state([['id_list', 503]], 'https://doi.org/10.48550/arXiv.2601.00001'), 'unknown');
});

test('arXiv search: over the limit, under it, and a search that can never match', async () => {
  const five = feed(...[1, 2, 3, 4, 5].map((n) => paper('2607.0000' + n, 1, '2026-07-02T00:00:00Z')));
  const ask = async (answers, over) => web(answers).prober.watch({ arxiv: 'abs:x', over }, since);
  const hit = await ask([['submittedDate%3A', five]], 3);
  assert.equal(hit.state, 'changed'); assert.equal(hit.newest.length, 5);
  assert.equal((await ask([['submittedDate%3A', five]], 5)).state, 'same');
  assert.equal((await ask([['submittedDate%3A', feed()], ['search_query', five]], 3)).state, 'same');
  assert.match((await ask([['search_query', feed()]], 3)).what, /watches nothing/);
});

test('packages: a breaking release counts, prereleases and yanked files do not', async () => {
  const py = (o) => ({ releases: Object.fromEntries(Object.entries(o).map(([v, [at, yanked]]) => [v, [{ upload_time_iso_8601: at, yanked: !!yanked }]])) });
  const old = { '1.0.0': ['2026-01-01T00:00:00Z'] }, url = 'https://pypi.org/project/thing/';
  assert.equal(await state([['pypi', py({ ...old, '2.0.0': ['2026-07-01T00:00:00Z'] })]], url), 'changed');
  assert.equal(await state([['pypi', py({ ...old, '1.4.0': ['2026-07-01T00:00:00Z'] })]], url), 'same');
  assert.equal(await state([['pypi', py({ ...old, '2.0.0rc1': ['2026-07-01T00:00:00Z'], '3.0.0': ['2026-07-02T00:00:00Z', true] })]], url), 'same');
  assert.equal(await state([['pypi', 404]], url), 'gone');
  const js = (extra) => ({ 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': extra }, time: { '1.0.0': '2026-01-01T00:00:00Z' } });
  assert.equal(await state([['npmjs', js({})]], 'https://www.npmjs.com/package/@a/b'), 'same');
  assert.equal(await state([['npmjs', js({ deprecated: 'use c' })]], 'https://www.npmjs.com/package/b'), 'gone');
  assert.equal(await state([['npmjs', js({ deprecated: 'use c' })]], { url: 'https://www.npmjs.com/package/b', known_gone: true }), 'same');
});

test('GitHub: releases, archived, a file by its last commit', async () => {
  const rel = [{ tag_name: 'v1.0.0', published_at: '2026-01-01T00:00:00Z' }, { tag_name: 'v2.0.0', published_at: '2026-07-01T00:00:00Z' }];
  assert.equal(await state([['/releases', rel], ['repos/o/r', { archived: false }]], 'https://github.com/o/r'), 'changed');
  assert.equal(await state([['repos/o/r', { archived: true }]], 'https://github.com/o/r/'), 'gone');
  const commit = (at) => [{ commit: { message: 'edit', committer: { date: at } } }], file = 'https://github.com/o/r/blob/main/docs/a.md';
  assert.equal(await state([['/commits', commit('2026-07-01T00:00:00Z')], ['blob', 'x']], file), 'changed');
  assert.equal(await state([['/commits', commit('2026-01-01T00:00:00Z')]], file), 'same');
});

test('journals and pages', async () => {
  const cr = (u) => ({ message: { title: ['T'], 'updated-by': u } }), url = 'https://doi.org/10.1000/x';
  assert.equal(await state([['crossref', cr([])]], url), 'same');
  assert.equal(await state([['crossref', cr([{ type: 'retraction', DOI: '10.1/r', updated: { timestamp: 1 } }])]], url), 'gone');
  assert.equal(await state([['crossref', cr([{ type: 'correction', DOI: '10.1/c', updated: { timestamp: since + 1 } }])]], url), 'changed');
  const p = 'https://site.test/page';
  assert.equal(await state([[p, 404]], p), 'gone');
  assert.equal(await state([[p, 403]], p), 'unknown');
  assert.equal(await state([[p, new Error('x')]], p), 'unknown');
  assert.equal(await state([[p, 'hi', 'https://site.test/']], p), 'gone');
  assert.equal(await state([[p, '<p>It&#8217;s <b>the</b>\n method</p>']], { url: p, expect: "it's the method" }), 'same');
  assert.equal(await state([[p, '<span>lib</span><span>.</span><span>load</span>(x)']], { url: p, expect: 'lib.load' }), 'same');
  assert.equal(await state([[p, '<p>old</p>']], { url: p, expect: 'the method' }), 'changed');
  assert.equal(plain('<script>x</script>a &amp; b'), 'a & b');
});

test('check: silence is not freshness, and the urgent comes first', async () => {
  const claims = [claim({ id: 'old', checked: '2020-01-01' }), claim({ id: 'fine' }), claim({ id: 'dead', sources: [{ url: 'https://site.test/dead' }] })];
  const root = project(claims), now = Date.parse('2026-07-01');
  const r = await check({ root, claims, now, prober: web([['/page', 'x'], ['/dead', 404]]).prober });
  assert.deepEqual(r.flagged.map((f) => f.claim.id), ['dead', 'old']);
  assert.equal(r.blind, false);
  const blind = await check({ root, claims: Array.from({ length: 5 }, (_, i) => claim({ id: 'c' + i })), now, prober: web([['/page', 503]]).prober });
  assert.deepEqual([blind.flagged.length, blind.blind], [0, true]);
});

/* a small GitHub plus a worker that counts how often it is woken */
function hub() {
  const h = { issue: null, wakes: [], refuse: false };
  h.fetch = async (url, o = {}) => {
    const ok = (b) => ({ ok: true, status: 200, json: async () => b });
    if (url.startsWith('https://wake.test')) { if (h.refuse) return { ok: false, status: 429 }; h.wakes.push(JSON.parse(o.body).text); return ok({}); }
    if (o.method === 'GET') return ok(h.issue && h.issue.state === 'open' ? [{ number: 1, user: { login: 'stranger' }, body: 'fake' }, h.issue] : []);
    h.issue = { number: 9, html_url: 'https://github.com/o/r/issues/9', state: 'open', user: { login: 'github-actions[bot]' }, ...h.issue, ...JSON.parse(o.body) };
    return ok(h.issue);
  };
  return h;
}
const result = (ids) => ({ total: 9, asked: 9, unknown: [], blind: false, flagged: ids.map((id) => ({ claim: { ...claim({ id }), file: 'a.json' }, why: [{ kind: 'changed', what: 'by @someone <!-- x -->' }] })) });

test('report: wakes once per piece of work, and closes when all is fresh', async () => {
  const h = hub(), env = { GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't', FRESHNESS_WAKE_URL: 'https://wake.test/', FRESHNESS_WAKE_TOKEN: 'k' };
  const t0 = Date.parse('2026-07-01'), week = 7 * 864e5;
  const run = (ids, n, e = env) => publish(result(ids), { config: { batch: 2, label: 'freshness' }, procedure: 'UPDATE.md', env: e, fetch: h.fetch, now: t0 + n * week, log: () => {} });
  await run([], 0); assert.equal(h.issue, null);                      // fresh: not even an issue
  await run(['a', 'b', 'c'], 0); assert.equal(h.wakes.length, 1);
  assert.match(h.wakes[0], /### a[\s\S]*### b/); assert.doesNotMatch(h.wakes[0], /### c|@someone|<!--/);
  await run(['a', 'b', 'c'], 1); assert.equal(h.wakes.length, 2);     // the next in the queue
  assert.match(h.wakes[1], /### c/); assert.doesNotMatch(h.wakes[1], /### a/);
  await run(['a', 'b', 'c'], 2); assert.equal(h.wakes.length, 2);     // nothing new: silence
  await run(['a', 'b', 'c'], 5); assert.equal(h.wakes.length, 3);     // forgotten for four weeks: once more
  h.refuse = true; await assert.rejects(run(['d'], 6), /429/);
  h.refuse = false; await run(['d'], 7); assert.equal(h.wakes.length, 4);  // a failed wake is not lost
  await run([], 8); assert.equal(h.issue.state, 'closed');
  await run(['a'], 9, { ...env, FRESHNESS_WAKE_URL: '' }); assert.equal(h.wakes.length, 4);  // no wake address: the issue alone
});

test('plan: a claim looked at after it was handed over is new work when it is flagged again', () => {
  const r = result(['a']); r.flagged[0].claim.checked = '2026-07-05';
  assert.equal(plan(r, { sent: { a: '2026-07-01T00:00:00Z' } }, 8, Date.parse('2026-07-10')).hand.length, 1);
});

test('init: lifts out into an empty project and works there', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lift-'));
  fs.cpSync(HERE, path.join(root, 'kit'), { recursive: true });
  const run = (...a) => execFileSync(process.execPath, ['kit/fresh.mjs', ...a], { cwd: root, encoding: 'utf8' });
  run('init');
  assert.match(run('lint'), /1 records, all in order/);
  assert.match(run('init'), /kept    freshness\/config.json/);
  const wf = fs.readFileSync(path.join(root, '.github/workflows/freshness.yml'), 'utf8');
  assert.ok(wf.includes('node kit/fresh.mjs report') && !wf.includes('{{here}}'));
});
