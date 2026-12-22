/* report.mjs: turn a check into a short work order, keep it in one GitHub issue, and wake a worker only for new work. */
import { checkedAt } from './ledger.mjs';

const REMIND = 28 * 864e5;                       // work handed over and still not done is handed over again after this
const MARK = /<!-- freshness-state (\{.*?\}) -->/;
const LIMIT = 60000;                             // both an issue body and a wake call stop near 65,000 characters

/* titles and commit messages come from strangers: no mentions, no markup, no hidden comments */
const safe = (s) => String(s).replace(/@/g, '@\u200b').replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;')).replace(/`/g, "'").replace(/\s+/g, ' ').slice(0, 400);

export function order(items, { heading = '###' } = {}) {
  return items.map(({ claim: c, why }) => [
    `${heading} ${c.id}`,
    `${safe(c.claim)}  `,
    `_${c.standing}, last looked at ${c.checked.slice(0, 10)}, record in ${c.file}_`,
    '',
    '**Why now**',
    ...why.flatMap((w) => [`- ${safe(w.what)}${w.about && /^https?:/.test(w.about) ? ` (${w.about})` : ''}`, ...(w.newest || []).map((n) => `  - ${safe(n)}`)]),
    '',
    '**Sources**',
    ...c.sources.map((s) => `- ${s.url}${s.says ? `: ${safe(s.says)}` : ''}`),
    ...(c.used_in.length ? ['', '**Used in**', ...c.used_in.map((u) => `- ${safe(u.file)}${u.quote ? `: "${safe(u.quote)}"` : ''}`)] : []),
    '',
  ].join('\n')).join('\n');
}

export function summary(r) {
  return `${r.total} claims checked, ${r.flagged.length} need a look, ${r.unknown.length} of ${r.asked} source checks got no answer.`;
}

/* what to hand over now: the most urgent claims that are not already with the worker */
export function plan(r, state, batch, now = Date.now()) {
  const sent = {};
  for (const { claim } of r.flagged) {
    const at = Date.parse((state.sent || {})[claim.id]);
    if (at > checkedAt(claim) && now - at < REMIND) sent[claim.id] = state.sent[claim.id];
  }
  const open = r.flagged.filter((f) => !sent[f.claim.id]);
  return { hand: open.slice(0, batch), queued: open.slice(batch), sent };
}

export function body(r, p, sent, procedure) {
  const list = (title, ids) => (ids.length ? [`**${title}:** ${ids.join(', ')}`, ''] : []);
  const text = [
    summary(r), '',
    `To clear a claim, follow \`${procedure}\`. This issue updates itself and closes when everything is fresh.`, '',
    order(p.hand),
    ...list('Waiting for a later round', p.queued.map((f) => f.claim.id)),
    ...list('Already handed over', Object.keys(p.sent)),
    ...(r.unknown.length ? ['<details><summary>Sources that gave no answer (not counted as stale)</summary>', '', ...r.unknown.map((u) => `- ${u.id}: ${safe(u.about)}, ${safe(u.what)}`), '', '</details>', ''] : []),
  ].join('\n');
  return text.slice(0, LIMIT) + `\n<!-- freshness-state ${JSON.stringify({ sent })} -->`;
}

/* env: GITHUB_REPOSITORY, GITHUB_TOKEN, and optionally FRESHNESS_WAKE_URL and FRESHNESS_WAKE_TOKEN */
export async function publish(r, { config, procedure, env = process.env, fetch = globalThis.fetch, now = Date.now(), log = console.log }) {
  const repo = env.GITHUB_REPOSITORY;
  if (!repo || !env.GITHUB_TOKEN) throw new Error('report needs GITHUB_REPOSITORY and GITHUB_TOKEN');
  const api = async (method, path, data) => {
    const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
      method, body: data && JSON.stringify(data),
      headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'freshness-checker' },
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status} to ${method} ${path}`);
    return res.json();
  };
  /* only an issue this workflow wrote itself: anyone can open one on a public repository */
  const issue = (await api('GET', `issues?state=open&labels=${encodeURIComponent(config.label)}&per_page=100`)).find((i) => !i.pull_request && i.user.login === 'github-actions[bot]');
  if (!r.flagged.length) {
    if (issue) await api('PATCH', `issues/${issue.number}`, { state: 'closed', body: summary(r) });
    log('Nothing to do. ' + summary(r));
    return { woke: false, issue: null };
  }
  let state = {};
  try { state = JSON.parse(MARK.exec(issue ? issue.body : '')[1]); } catch { /* first time */ }
  const p = plan(r, state, config.batch, now);
  const save = async (number, sent) => {
    const data = { title: `Freshness: ${r.flagged.length} claim${r.flagged.length === 1 ? '' : 's'} to look at`, body: body(r, p, sent, procedure) };
    return number ? api('PATCH', `issues/${number}`, data) : api('POST', 'issues', { ...data, labels: [config.label] });
  };
  const saved = await save(issue && issue.number, p.sent);
  log(`${saved.html_url}: ${summary(r)}`);

  if (!p.hand.length || !env.FRESHNESS_WAKE_URL || !env.FRESHNESS_WAKE_TOKEN) {
    log(p.hand.length ? 'No wake address is set, so the issue is the only signal.' : 'Everything flagged is already handed over. Not waking anyone.');
    return { woke: false, issue: saved.number };
  }
  const res = await fetch(env.FRESHNESS_WAKE_URL, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.FRESHNESS_WAKE_TOKEN}`, 'anthropic-version': '2026-10-21', 'content-type': 'application/json' },
    body: JSON.stringify({ text: `Work order for ${repo}, from ${saved.html_url}\n\n${order(p.hand)}`.slice(0, LIMIT) }),
  });
  if (!res.ok) throw new Error(`the wake call was answered ${res.status}; the issue is up to date, and the next run tries again`);
  const at = new Date(now).toISOString();
  await save(saved.number, { ...p.sent, ...Object.fromEntries(p.hand.map((f) => [f.claim.id, at])) });
  log(`Handed over ${p.hand.length}: ${p.hand.map((f) => f.claim.id).join(', ')}`);
  return { woke: true, issue: saved.number };
}
