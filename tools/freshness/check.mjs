/* check.mjs: put ledger and sources together. Gives, for every claim, the reasons to look at it again. */
import { checkedAt, dueAt, lostQuotes } from './ledger.mjs';

/* most urgent first */
const WEIGHT = { gone: 0, changed: 1, edited: 2, new_work: 3, age: 4 };
const STANDING = { contested: 0, emerging: 1, current: 2, settled: 3 };

export async function check({ root, claims, prober, offline = false, now = Date.now() }) {
  const files = new Map(), flagged = [], unknown = [];
  let asked = 0;
  if (!offline) await prober.warm(claims.flatMap((c) => c.sources));
  for (const c of claims) {
    const why = lostQuotes(root, c, files).map((l) => ({ kind: 'edited', what: `${l.file}: ${l.why}` }));
    if (!offline) {
      const since = checkedAt(c);
      const ask = async (probe, kind, about) => {
        asked++;
        const a = await probe;
        if (a.state === 'unknown') unknown.push({ id: c.id, about, what: a.what });
        else if (a.state !== 'same') why.push({ kind: a.state === 'gone' ? 'gone' : kind, what: a.what, about, newest: a.newest });
      };
      for (const s of c.sources) await ask(prober.source(s, since), 'changed', s.url);
      for (const w of c.watch || []) await ask(prober.watch(w, since), 'new_work', w.arxiv);
    }
    if (dueAt(c) <= now) why.push({ kind: 'age', what: `last looked at on ${c.checked.slice(0, 10)}, due since ${new Date(dueAt(c)).toISOString().slice(0, 10)}` });
    if (why.length) flagged.push({ claim: c, why: why.sort((a, b) => WEIGHT[a.kind] - WEIGHT[b.kind]) });
  }
  flagged.sort((a, b) => WEIGHT[a.why[0].kind] - WEIGHT[b.why[0].kind] || STANDING[a.claim.standing] - STANDING[b.claim.standing] || dueAt(a.claim) - dueAt(b.claim));
  /* mostly silence means the checker is blind, which must never look like "all fresh" */
  return { total: claims.length, flagged, unknown, asked, blind: asked >= 4 && unknown.length > asked / 2 };
}
