/* sources.mjs: ask the outside world, for free, whether something changed after a given moment.
 *
 * Every probe answers { state, what }:
 *   same      nothing that matters has changed
 *   changed   it moved on: a new version, a revision, a page that lost the expected words
 *   gone      withdrawn, retracted, archived, deprecated or no longer there
 *   unknown   no usable answer (blocked, down). Never treated as fresh, never treated as stale.
 *
 * To add a kind of source: write a probe, and one line in KINDS.
 */
const same = (what) => ({ state: 'same', what }), changed = (what) => ({ state: 'changed', what });
const gone = (what) => ({ state: 'gone', what }), unknown = (what) => ({ state: 'unknown', what });
const day = (t) => new Date(t).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const KINDS = [
  [/^https?:\/\/(?:www\.|export\.)?arxiv\.org\/(?:abs|pdf|html)\/([a-z-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})/, arxivPaper],
  [/^https?:\/\/(?:dx\.)?doi\.org\/10\.48550\/arxiv\.(\d{4}\.\d{4,5})/i, arxivPaper],
  [/^https?:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,}\/[^?#]+)/, doi],
  [/^https?:\/\/pypi\.org\/project\/([^/?#]+)/, pypi],
  [/^https?:\/\/(?:www\.)?npmjs\.com\/package\/((?:@[^/]+\/)?[^/?#]+)/, npm],
  [/^https?:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/([^/]+)\/([^?#]+)/, githubFile],
  [/^https?:\/\/github\.com\/([^/]+\/[^/?#]+)\/?(?:[?#].*)?$/, githubRepo],
];

export function createProber({ fetch = globalThis.fetch, wait = sleep, githubToken = process.env.GITHUB_TOKEN, log = () => {} } = {}) {
  const ctx = { get, arxivPapers: new Map(), arxivBroken: '', githubToken };
  const memo = new Map();
  let arxivLast = 0;

  /* GET with three tries. Gives { status, url, body } or { status: 0, why }. */
  async function get(url, headers = {}) {
    if (memo.has(url)) return memo.get(url);
    let out;
    for (let i = 0; i < 3; i++) {
      if (url.includes('//export.arxiv.org/')) {               // arXiv asks for three seconds between calls
        const due = arxivLast + 3100 - Date.now();
        if (due > 0) await wait(due);
        arxivLast = Date.now();
      }
      try {
        const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; freshness-checker)', accept: '*/*', ...headers }, signal: AbortSignal.timeout(30000), redirect: 'follow' });
        out = { status: r.status, url: r.url || url, body: await r.text() };
        if (r.status !== 429 && r.status < 500) break;
      } catch (e) { out = { status: 0, url, body: '', why: (e.cause && e.cause.code) || e.name }; }
      if (i < 2) await wait(4000 * (i + 1));
    }
    log(`${out.status || out.why} ${url}`);
    memo.set(url, out);
    return out;
  }

  return {
    /* arXiv takes many ids in one call, so fetch all papers up front */
    async warm(sources) {
      const ids = [...new Set(sources.map((s) => match(s.url)).filter((m) => m.probe === arxivPaper).map((m) => m.args[0]))];
      for (let i = 0; i < ids.length; i += 50) await loadPapers(ctx, ids.slice(i, i + 50));
    },
    async source(s, since) {
      const m = match(s.url);
      try {
        const a = await m.probe(ctx, s, since, ...m.args);
        return a.state === 'gone' && s.known_gone ? same(a.what + ', as the record says') : a;
      } catch (e) { return unknown(`could not read the answer (${e.message})`); }
    },
    async watch(w, since) {
      try { return await arxivSearch(ctx, w, since); } catch (e) { return unknown(`could not read the answer (${e.message})`); }
    },
  };
}

function match(url) {
  for (const [re, probe] of KINDS) { const m = re.exec(url); if (m) return { probe, args: m.slice(1).map(decodeURIComponent) }; }
  return { probe: page, args: [] };
}
const failed = (r) => unknown(r.status ? `answered ${r.status}` : `no answer (${r.why})`);

/* ---------------------------------------------------------------- arXiv */
const tag = (xml, name) => { const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(xml); return m ? plain(m[1]) : ''; };
const entries = (xml) => xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];

async function loadPapers(ctx, ids) {
  const r = await ctx.get(`https://export.arxiv.org/api/query?max_results=${ids.length}&id_list=${ids.join(',')}`);
  if (r.status !== 200 || !r.body.includes('<feed')) { for (const id of ids) ctx.arxivPapers.set(id, { bad: failed(r) }); return; }
  for (const e of entries(r.body)) {
    const m = /arxiv\.org\/abs\/(.+?)(?:v(\d+))?$/.exec(tag(e, 'id'));
    if (m) ctx.arxivPapers.set(m[1], { version: m[2] || '1', title: tag(e, 'title'), updated: Date.parse(tag(e, 'updated')), notes: tag(e, 'arxiv:comment') + ' ' + tag(e, 'summary') });
  }
}
async function arxivPaper(ctx, s, since, id) {
  if (!ctx.arxivPapers.has(id)) await loadPapers(ctx, [id]);
  const p = ctx.arxivPapers.get(id);
  if (!p) return gone('arXiv does not know this paper');
  if (p.bad) return p.bad;
  if (Number.isNaN(p.updated)) return unknown('arXiv gave no date');
  if (/\b(?:paper|article|submission|manuscript) (?:has been|is|was) withdrawn|^\s*withdrawn\b/i.test(p.notes)) return gone(`withdrawn from arXiv: "${p.title}"`);
  return p.updated > since ? changed(`"${p.title}" was revised on ${day(p.updated)} (now v${p.version})`) : same(`"${p.title}", v${p.version} of ${day(p.updated)}`);
}
async function arxivSearch(ctx, w, since) {
  const stamp = (t) => new Date(t).toISOString().replace(/[-:T]/g, '').slice(0, 12);
  const url = (q, n) => `https://export.arxiv.org/api/query?max_results=${n}&sortBy=submittedDate&sortOrder=descending&search_query=${encodeURIComponent(q)}`;
  /* to the end of today, so that one run asks each question once */
  const r = await ctx.get(url(`(${w.arxiv}) AND submittedDate:[${stamp(since)} TO ${stamp(Date.now()).slice(0, 8)}2359]`, 5));
  const total = /<opensearch:totalResults[^>]*>(\d+)</.exec(r.body);
  if (r.status !== 200 || !total) return failed(r);
  const n = Number(total[1]);
  if (n === 0) {                                              // a mistyped search would look fresh for ever
    const ever = await ctx.get(url(w.arxiv, 1)), all = /<opensearch:totalResults[^>]*>(\d+)</.exec(ever.body);
    if (all && all[1] === '0') return changed(`the search matches no paper at all, so it watches nothing: ${w.arxiv}`);
  }
  if (n <= w.over) return same(`${n} new papers match ${w.arxiv} (limit ${w.over})`);
  const newest = entries(r.body).map((e) => `${tag(e, 'title')} (${tag(e, 'id').replace(/v\d+$/, '').replace('http:', 'https:')})`);
  return { ...changed(`${n} new papers match ${w.arxiv} (limit ${w.over})`), newest };
}

/* ---------------------------------------------------------------- journals: Crossref lists retractions and corrections */
async function doi(ctx, s, since, id) {
  const r = await ctx.get(`https://api.crossref.org/works/${encodeURIComponent(id)}`);
  if (r.status === 404) return page(ctx, s);                  // registered elsewhere
  if (r.status !== 200) return failed(r);
  const m = JSON.parse(r.body).message, title = (m.title || [id])[0];
  for (const u of m['updated-by'] || []) {
    const at = u.updated && (u.updated.timestamp || Date.parse(u.updated['date-time'])), type = String(u.type || '').replace(/_/g, ' ');
    if (/retract|withdraw|removal|concern/.test(type)) return gone(`"${title}" has a ${type} notice (https://doi.org/${u.DOI})`);
    if (at > since) return changed(`"${title}" got a ${type} notice on ${day(at)} (https://doi.org/${u.DOI})`);
  }
  return same(`"${title}", no notices`);
}

/* ---------------------------------------------------------------- packages and releases */
const numbers = (v) => (/\d+(?:\.\d+)*/.exec(v) || [''])[0].split('.').map(Number);
const order = (a, b) => { const x = numbers(a), y = numbers(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };

/* 'breaking' is semver's idea of it: the leftmost number that is not 0. */
export function moved(from, to, bump = 'breaking') {
  if (order(to, from) <= 0) return false;
  if (bump === 'any') return true;
  const a = numbers(from), b = numbers(to), at = bump === 'minor' ? 1 : Math.max(0, [a[0], a[1], a[2]].findIndex((n) => n > 0));
  for (let i = 0; i <= at; i++) if ((a[i] || 0) !== (b[i] || 0)) return true;
  return false;
}
function releases(name, list, s, since) {
  const best = (l) => l.reduce((m, r) => (!m || order(r.version, m.version) > 0 ? r : m), null);
  const now = best(list), then = best(list.filter((r) => r.at <= since));
  if (!now) return unknown(`${name} has no stable release`);
  if (!then) return changed(`${name} had no stable release then and is at ${now.version} now`);
  return moved(then.version, now.version, s.bump) ? changed(`${name} went from ${then.version} to ${now.version} (${day(now.at)})`) : same(`${name} ${now.version}`);
}
async function pypi(ctx, s, since, name) {
  const r = await ctx.get(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`);
  if (r.status === 404) return gone(`${name} is no longer on PyPI`);
  if (r.status !== 200) return failed(r);
  const list = Object.entries(JSON.parse(r.body).releases)
    .filter(([v, files]) => /^\d+(\.\d+)*(\.post\d+)?$/.test(v) && files.length && !files.every((f) => f.yanked))
    .map(([version, files]) => ({ version, at: Date.parse(files[0].upload_time_iso_8601) }));
  return releases(name, list, s, since);
}
async function npm(ctx, s, since, name) {
  const r = await ctx.get(`https://registry.npmjs.org/${name.replace('/', '%2F')}`);
  if (r.status === 404) return gone(`${name} is no longer on npm`);
  if (r.status !== 200) return failed(r);
  const d = JSON.parse(r.body), latest = d.versions[d['dist-tags'].latest];
  if (latest && latest.deprecated) return gone(`${name} is deprecated: ${latest.deprecated}`);
  const list = Object.keys(d.versions).filter((v) => /^\d+\.\d+\.\d+$/.test(v)).map((version) => ({ version, at: Date.parse(d.time[version]) }));
  return releases(name, list, s, since);
}

/* ---------------------------------------------------------------- GitHub */
const gh = (ctx, p) => ctx.get('https://api.github.com/' + p, { accept: 'application/vnd.github+json', ...(ctx.githubToken ? { authorization: 'Bearer ' + ctx.githubToken } : {}) });
async function githubRepo(ctx, s, since, repo) {
  const r = await gh(ctx, `repos/${repo}`);
  if (r.status === 404) return gone(`github.com/${repo} is gone`);
  if (r.status !== 200) return failed(r);
  if (JSON.parse(r.body).archived) return gone(`github.com/${repo} is archived`);
  const l = await gh(ctx, `repos/${repo}/releases?per_page=100`);
  if (l.status !== 200) return failed(l);
  const list = JSON.parse(l.body).filter((x) => !x.draft && !x.prerelease && /\d/.test(x.tag_name)).map((x) => ({ version: x.tag_name, at: Date.parse(x.published_at) }));
  if (!list.length) return same(`github.com/${repo} is there, no releases to follow`);
  return releases(repo, list, s, since);
}
async function githubFile(ctx, s, since, repo, ref, file) {
  if (/^[0-9a-f]{40}$/.test(ref)) return page(ctx, s);        // pinned to a commit: cannot change
  const r = await gh(ctx, `repos/${repo}/commits?per_page=1&sha=${encodeURIComponent(ref)}&path=${encodeURIComponent(file)}`);
  if (r.status === 404) return gone(`github.com/${repo} is gone`);
  if (r.status !== 200) return failed(r);
  const [last] = JSON.parse(r.body);
  if (!last) return gone(`${file} is not in ${repo}`);
  const at = Date.parse(last.commit.committer.date);
  if (at <= since) return same(`${repo}/${file}, last changed ${day(at)}`);
  const raw = await ctx.get(s.url);
  if (raw.status === 404) return gone(`${file} was removed from ${repo}`);
  return changed(`${repo}/${file} changed on ${day(at)}: "${last.commit.message.split('\n')[0]}"`);
}

/* ---------------------------------------------------------------- any other page */
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };
export function plain(html) {
  return html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (m, x, n) => { const c = parseInt(n, x ? 16 : 10); return c <= 0x10ffff ? String.fromCodePoint(c) : m; })
    .replace(/&([a-z]+);/gi, (m, n) => ENTITY[n] ?? m).replace(/\s+/g, ' ').trim();
}
/* without any spacing: highlighted code splits SAE.from_pretrained into five tags */
const loose = (s) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, '');
async function page(ctx, s) {
  const r = await ctx.get(s.url);
  if (r.status === 404 || r.status === 410) return gone(`the page is gone (${r.status})`);
  if (r.status !== 200) return failed(r);
  if (new URL(s.url).pathname.length > 1 && new URL(r.url).pathname === '/') return gone(`the page now leads to the front page of ${new URL(r.url).host}`);
  if (s.expect && !loose(plain(r.body)).includes(loose(s.expect))) return changed(`the page no longer says "${s.expect}"`);
  return same(s.expect ? `still says "${s.expect}"` : 'still there');
}
