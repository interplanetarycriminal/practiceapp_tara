/* app/store.js: what this learner has done. One key, tara.path.v1, on this device only.
 *   cur, week   where they are            done{id: {t, due, s, shaky, own}}  lamps lit, when each comes back
 *   lane        'core' | 'all'            route {to, ids}                      a route being walked
 *   built{id: t}  exercises finished      set{read, rate, auto}                small preferences */
const KEY = 'tara.path.v1';
export const DAYS = [1, 3, 7, 16, 35, 75, 160];
const DAY = 864e5;
/* Storage that never throws: a private window or a full disk keeps things for this visit only. */
const shelf = (kind) => { const spare = {}; const real = () => window[kind]; return {
  get(k) { try { const v = real().getItem(k); return v ?? spare[k] ?? null; } catch { return spare[k] ?? null; } },
  set(k, v) { spare[k] = String(v); try { real().setItem(k, v); } catch { /* this visit only */ } },
  drop(k) { delete spare[k]; try { real().removeItem(k); } catch { /* */ } } }; };
export const local = shelf('localStorage'), session = shelf('sessionStorage');
const read = (k, d) => { try { return JSON.parse(local.get(k)) ?? d; } catch { return d; } };
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/* Whatever was stored, by whichever version, comes out in today's shape. */
function tidy(s) {
  const o = { cur: null, week: 0, lane: 'all', route: null, ...obj(s), v: 1 };
  o.done = {}; for (const [id, d] of Object.entries(obj(obj(s).done))) if (L.by[id] && d && typeof d === 'object') { o.done[id] = { ...d, t: +d.t || 0, due: +d.due || 0, s: Math.max(0, Math.min(DAYS.length - 1, +d.s || 0)) }; if (o.done[id].own != null) o.done[id].own = String(o.done[id].own).slice(0, 2000); }
  o.built = obj(o.built); o.set = obj(o.set); if (o.lane !== 'core') o.lane = 'all'; if (!L.by[o.cur]) o.cur = null; o.week = o.cur ? L.by[o.cur].w : 0;
  if (!o.route || !L.by[o.route.to] || !Array.isArray(o.route.ids) || !o.route.ids.every((i) => L.by[i])) o.route = null;
  if (!o.at || !L.by[o.at.id]) o.at = null;
  return o;
}

let S = null, L = null;
const ears = new Set();
export const onChange = (f) => { ears.add(f); return () => ears.delete(f); };
export const state = () => S;
export const line = () => L;
export const idea = (id) => L.by[id];

export function open(lineData) {
  L = lineData; L.by = Object.create(null); L.ideas.forEach((x, i) => { L.by[x.id] = x; x.i = i; });
  S = read(KEY, null); const fresh = !S || !S.v;
  S = tidy(S);
  if (fresh) bringAcross();
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { S = tidy(read(KEY, {})); tell(); } });
  return S;
}
function tell() { ears.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }
export function save() { local.set(KEY, JSON.stringify(S)); tell(); }

/* Someone who used the earlier app keeps what they marked: cards marked "got it" are lit, shaky ones come back first. */
function bringAcross() {
  let n = 0; const now = Date.now();
  const lit = (id, shaky, due) => { if (!L.by[id]) return; if (!S.done[id]) n++; S.done[id] = { t: now, s: shaky ? 0 : 1, due: due || now + (shaky ? 1 : 3 + (n % 9)) * DAY, ...(shaky ? { shaky: 1 } : {}) }; };
  const old = read('tara.v2.path', null);
  for (const w of Object.values((old && old.w) || {})) for (const [id, v] of Object.entries(obj(w && w.c))) lit(id, /shaky/.test(JSON.stringify(v)));
  const rec = read('tara.v2.recall', null);
  for (const it of Object.values((rec && rec.items) || {})) if (it.kind === 'concept' && !it.off) lit(it.concept || it.ref, true, Date.parse(it.due) || 0);
  if (n) { S.brought = n; const last = L.ideas.filter((x) => S.done[x.id]).pop(); S.cur = last ? (nextAfter(last.id) || last).id : null; S.week = S.cur ? L.by[S.cur].w : 0; }
  save();
}

/* ---- the path ---- */
export const isDone = (id) => !!S.done[id];
export const doneSet = () => new Set(Object.keys(S.done).filter((id) => L.by[id]));
export const inLane = (x) => !x.side && (S.lane === 'all' || x.need === 'core');
export const lane = () => L.ideas.filter(inLane);
export const started = () => S.cur != null || !!(S.at && S.at.step) || Object.keys(S.done).length > 0;

function nextAfter(id) {
  const from = id && L.by[id] ? L.by[id].i : -1, open_ = (x) => inLane(x) && !S.done[x.id];
  return L.ideas.find((x) => x.i > from && open_(x)) || L.ideas.find(open_) || null;
}
/** The one next idea: the rest of a route first, else onward from where they are. */
export function next() {
  if (S.route) { const id = S.route.ids.find((x) => !S.done[x]); if (id) return L.by[id]; }
  if (S.cur && !S.done[S.cur]) return L.by[S.cur];
  return nextAfter(S.cur);
}
/** Move the learner's place on the path. Only on purpose: looking at an idea elsewhere never moves it. */
export function here(id) { const x = L.by[id]; if (!x) return; S.cur = id; S.week = x.w; S.route = null; save(); }
export const after = (id) => nextAfter(id);
/** Where they stopped inside an idea: {id, step, scene, guess, own}. Kept until its lamp is lit or another idea is begun. */
export const place = (id) => (S.at && S.at.id === id ? S.at : null);
export function hold(at) { S.at = at; local.set(KEY, JSON.stringify(S)); }
export function goWeek(n) { const x = L.ideas.find((i) => i.w === n && inLane(i) && !S.done[i.id]) || L.ideas.find((i) => i.w === n && !i.side) || L.ideas.find((i) => i.w === n); if (x) { S.route = null; S.cur = x.id; S.week = n; save(); } return x; }
export function weekCount(n) { const a = L.ideas.filter((x) => x.w === n && inLane(x)); return { done: a.filter((x) => S.done[x.id]).length, total: a.length, left: a.filter((x) => !S.done[x.id]).reduce((t, x) => t + x.min, 0) }; }

/** Everything that has to be lit before `id`, in path order, ending with it. */
export function routeTo(id) {
  const seen = new Set(), go = (i) => { if (seen.has(i) || !L.by[i]) return; seen.add(i); (L.by[i].must || L.by[i].pre).forEach((p) => { if (!S.done[p]) go(p); }); };
  go(id); return L.ideas.filter((x) => seen.has(x.id) && (x.id === id || !S.done[x.id]));
}
export function setRoute(id) { S.route = id ? { to: id, ids: routeTo(id).map((x) => x.id) } : null; if (S.route) { S.cur = S.route.ids[0]; S.week = L.by[S.cur].w; } save(); }

/** Light a lamp. Returns {first, arrived}: whether it was dark before, and whether a route just ended here. */
export function light(id, { shaky = false, own } = {}) {
  const was = S.done[id], now = Date.now(), early = was && !shaky && was.due > now;   // seen again before it was due: nothing to prove yet
  const s = shaky ? 0 : early ? was.s : was ? Math.min(DAYS.length - 1, was.s + 1) : 1;
  S.done[id] = { ...(was || {}), t: now, s, due: early ? was.due : now + DAYS[s] * DAY }; if (S.at && S.at.id === id) S.at = null;
  if (shaky) S.done[id].shaky = 1; else delete S.done[id].shaky;
  if (own != null) S.done[id].own = own;
  const arrived = !!S.route && S.route.to === id; if (arrived) S.route = null;
  const n = next(); if (n) { S.cur = n.id; S.week = n.w; }                    // unchanged when the lamp was somewhere else
  save(); return { first: !was, arrived };
}
/* ---- recall ---- */
export const due = () => Object.entries(S.done).filter(([id, d]) => L.by[id] && d.due <= Date.now()).sort((a, b) => a[1].due - b[1].due).map(([id]) => id);
export function soonest() { const t = Math.min(...Object.entries(S.done).filter(([id]) => L.by[id]).map(([, d]) => d.due)); return isFinite(t) ? t : null; }
export function recalled(id, how) {
  const d = S.done[id]; if (!d) return; const now = Date.now(); if (how === 'yes' && d.due > now) { d.t = now; save(); return; }
  d.s = how === 'yes' ? Math.min(DAYS.length - 1, (d.s ?? 0) + 1) : how === 'almost' ? Math.max(0, (d.s ?? 0) - 1) : 0;
  d.t = now; d.due = now + DAYS[d.s] * DAY; if (how === 'yes') delete d.shaky; else d.shaky = 1; save();
}
export function builtIt(id) { S.built[id] = Date.now(); save(); }
export function pref(k, v) { if (v === undefined) return S.set[k]; S.set[k] = v; save(); return v; }
export function setLane(v) { S.lane = v; if (!S.route && S.cur && !inLane(L.by[S.cur])) { const n = nextAfter(S.cur); if (n) { S.cur = n.id; S.week = n.w; } } save(); }

/* ---- carry progress between devices ---- */
export function exportText() { return JSON.stringify({ app: 'tara', saved: new Date().toISOString(), path: S }); }
export function importText(t) {
  const j = JSON.parse(t); if (!j || j.app !== 'tara' || !j.path || typeof j.path.done !== 'object') throw new Error('not a TARA progress file');
  const their = tidy(j.path), done = { ...S.done }; for (const [id, d] of Object.entries(their.done)) if (!done[id] || d.t > done[id].t) done[id] = d;
  S = { ...S, done, built: { ...their.built, ...S.built }, cur: their.cur || S.cur }; if (S.cur) S.week = L.by[S.cur].w; save();
}
export function forget() { S = { v: 1, cur: null, week: 0, lane: S.lane, done: {}, route: null, built: {}, at: null, set: S.set }; save(); }

/* ---- depth: 1 plain, 2 generalist, 3 expert; shared with every other page of the site ---- */
export function tier() { const v = local.get('tara.tier') || local.get('tara.resolution'); return v === '1' || v === '3' ? +v : v === '2' ? 2 : 1; }
export function setTier(n) { local.set('tara.tier', n); local.set('tara.resolution', n); dispatchEvent(new CustomEvent('tier', { detail: n })); }
