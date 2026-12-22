/* The city's behaviour: what is lit, where we are looking, what a tap means. Renderers (gl.js, flat.js) only draw. */
import { View, handle, inOut } from './view.js';
import { Labels } from './labels.js';
import { LightMap, WARM, LIME } from './city.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const TEX = 1024;

export function createStage(host, L, city, opts, makeRenderer) {
  const root = document.createElement('div'); root.className = 'tw' + (opts.reduced ? ' is-calm' : '');
  const pan = document.createElement('div'); pan.className = 'tw-pan'; pan.tabIndex = 0; pan.setAttribute('role', 'group'); pan.setAttribute('aria-label', 'City map. Arrow keys move, plus and minus zoom, tab walks through the places.'); root.append(pan); host.append(root);

  const N = city.N, view = new View(), light = new LightMap(L), levels = new Float32Array(Math.ceil((N + city.W + 2) / 4) * 4), glow = new Uint8Array(TEX * 4);
  let done = new Set(opts.done || []), current = L.byId[opts.current] ? opts.current : null, route = null, mode = 'overview', week = current ? L.byId[current].week : 0, id = null;
  let free = false, hot = null, hotWeek = null, R = null, dead = false, paused = false, raf = 0, timer = 0, tween = null, fling = null, fx = [], t0 = performance.now(), dim = 1, dimTo = 1, slow = 0, resting = 0, sized = false;
  view.inset = { left: 0, right: 0, top: 0, bottom: 0, ...(opts.inset || {}) };
  const now = () => performance.now(), small = () => view.cw < 560;

  /* ---- light ---- */
  const pop = new Map(); // idea index -> 0..1.4 while a lamp is coming on
  function relight() {
    const per = L.weeks.map(() => 0); light.clear();
    L.ideas.forEach(d => {
      const on = done.has(d.id), r = route ? route.has(d.id) : null; if (on) per[d.week]++;
      let v = pop.has(d.i) ? pop.get(d.i) : on ? 1 : 0; if (r) v = Math.max(v, .9); else if (r === false) v *= .3;
      levels[d.i] = v; const k = v * (d.side ? .62 : 1); if (k > .02) light.stamp(d.x, d.z, 4.3, WARM, 1.05 * k);
      if (d.id === current) light.stamp(d.x, d.z, 3.6, LIME, 1.5);
    });
    L.weeks.forEach(W => { let v = .5 + .5 * per[W.n] / Math.max(1, W.count); if (route) v *= .4; levels[N + W.n] = v; light.stamp(W.mark.x, W.mark.z + 1, Math.max(6.5, W.mark.w * .62), WARM, v * .95); });
    levels[city.ON] = 1; { const p = L.path.pts[0]; light.stamp(p[0], p[2], 4, WARM, .9); }
    glow.fill(0); const px = s => s / L.sLen * TEX, dab = (s, r, c, k) => { const a = Math.max(0, Math.floor(px(s - r))), b = Math.min(TEX - 1, Math.ceil(px(s + r))); for (let i = a; i <= b; i++) { const u = Math.abs(i + .5 - px(s)) / px(r); if (u < 1) glow[i * 4 + c] = Math.max(glow[i * 4 + c], 255 * k * (1 - u * u)); } };
    L.ideas.forEach(d => { const v = levels[d.i]; if (v > .02 && !route) dab(d.s, 1.9, 0, Math.min(1, v)); if (d.id === current) dab(d.s, 1.5, 2, 1); });
    if (route) { const seq = L.ideas.filter(d => route.has(d.id)); for (let i = 0; i < seq.length - 1; i++) for (const p of L.walk(seq[i].id, seq[i + 1].id)) dab(p[3], .7, 1, .8); seq.forEach(d => dab(d.s, 1.1, 1, 1)); }
    light.bake(); R?.lights(levels, light, glow);
  }

  /* ---- where to look ---- */
  const B = L.bounds;
  function homeView() {
    const pts = []; L.acts.forEach(A => { pts.push([A.x0 - 1.6, A.y, (A.zf + A.zb) / 2], [A.x1 + 1.6, A.y, (A.zf + A.zb) / 2], [(A.x0 + A.x1) / 2, A.y, A.zf + 2]); }); L.weeks.forEach(W => pts.push([W.mark.x, W.y + W.mark.h, W.mark.z]));
    const tall = view.cw / view.ch < .82, wide = view.cw / view.ch > .95; if (wide) pts.push([10, 6, -119]); else if (!tall) pts.push([10, 3, -108]);
    return view.fit(pts, { x: small() ? 6 : 24, top: small() ? 20 : 10, bottom: small() ? 10 : 14 });
  }
  const weekView = n => { const W = L.weeks[n] || L.weeks[0]; return view.fit(W.view, { x: small() ? 24 : 70, top: small() ? 26 : 44, bottom: small() ? 30 : 48 }, view.near * 1.15); };
  const ideaView = i => { const d = L.byId[i]; return { x: d.x, y: d.y + .5, z: d.z - .6, dist: view.f / (Math.min(view.cw, view.ch * 1.1) / 15) }; };
  const aim = () => mode === 'overview' ? homeView() : mode === 'week' ? weekView(week) : ideaView(id);
  function limits() { const h = homeView(); view.far = h.dist; view.near = view.f / (Math.min(view.cw, view.ch) / 9); view.set(); }
  const bound = () => { const k = clamp((view.dist / view.far - .5) * 2, 0, 1), h = home; view.x = clamp(view.x, B.x0 + k * 14, B.x1 - k * 14); view.z = clamp(view.z, B.z0 + 4, B.z1); if (view.dist > view.far) { const q = clamp((view.dist / view.far - 1) / .12, 0, 1); view.x += (h.x - view.x) * q; view.z += (h.z - view.z) * q; } };
  let home = { x: 0, z: -44 };
  function fly(to, ms, then) {
    fling = null; if (tween?.done) tween.done(); const a = view.get(), far = Math.hypot(a.x - to.x, a.z - to.z) / Math.max(a.dist, to.dist);
    if (opts.reduced || ms === 0 || !sized) { view.put(to); tween = null; settle(); invalidate(); then?.(); return; }
    ms = ms ?? clamp(520 + 900 * far + 260 * Math.abs(Math.log(to.dist / a.dist)), 480, 1250); const lift = clamp(far * .9, 0, .7);
    tween = { t0: now(), ms, a, to, lift, done: then }; wake();
  }
  const settle = () => { limits(); };
  // labels follow the zoom: far out you see weeks, closer in the ideas of the week you are over
  let level = 'overview', told = '';
  function readLevel(user) {
    const r = view.dist / view.far; if (user) { if (level === 'overview' ? r < .58 : r < .72) { level = 'week'; const c = nearestWeek(view.cx, view.cy); if (mode !== 'idea' || c !== week) mode = 'week'; week = c; } else { level = 'overview'; mode = 'overview'; id = null; } free = true; const st = JSON.stringify(api.state()); if (st !== told) { told = st; opts.onView?.(api.state()); } } else level = mode === 'overview' ? 'overview' : 'week';
  }
  function nearestWeek(px, py) { let b = 1e9, w = 0; const g = view.ground(px, py, 1.5); L.weeks.forEach(W => { const m = W.mark, d = Math.hypot(Math.max(0, Math.abs(g.x - m.x) - m.w / 2), Math.max(0, Math.abs(g.z - m.z) - m.d / 2)); if (d < b) { b = d; w = W.n; } }); L.ideas.forEach(d => { const q = Math.hypot(g.x - d.x, g.z - d.z); if (q < b) { b = q; w = d.week; } }); return w; }
  function lampAt(p, r) { let best = null, b = r; const near = (x, y, d, k) => { const e = Math.hypot(x - p.x, y - p.y) - k; if (e < b) { b = e; best = d; } }; for (const d of L.ideas) { const q = view.project(d.x, d.y + 1.2, d.z); near(q.x, q.y, d, 0); const it = labels.ideas[d.i]; if (it.shown && !it.ghost) near(it.x, it.y, d, 5); } return best; } // a lamp answers at its light and at its number
  const pick = (p, r) => level === 'week' ? lampAt(p, 11) || labels.nameAt(p) || lampAt(p, r) : labels.nameAt(p);
  function markAt(p) { for (const W of [...L.weeks].reverse()) { const m = W.mark, a = view.project(m.x - m.w / 2, W.y, m.z + m.d / 2), b = view.project(m.x + m.w / 2, W.y + m.h, m.z); if (p.x > a.x && p.x < b.x && p.y < a.y && p.y > b.y) return W.n; } return null; }

  /* ---- drawing, only when something changes ---- */
  function invalidate() { if (!raf && !dead && !paused && !document.hidden) raf = requestAnimationFrame(frame); }
  const wake = invalidate;
  function frame() {
    raf = 0; if (dead || paused || !sized) return; const t = now(); let busy = false;
    if (tween) { const u = clamp((t - tween.t0) / tween.ms, 0, 1), k = inOut(u), T = tween, d = Math.exp(Math.log(T.a.dist) + (Math.log(T.to.dist) - Math.log(T.a.dist)) * k) * (1 + T.lift * Math.sin(Math.PI * k)); if (T.path) { const p = T.at(k); view.put({ ...p, dist: d }); } else view.put({ x: T.a.x + (T.to.x - T.a.x) * k, y: T.a.y + (T.to.y - T.a.y) * k, z: T.a.z + (T.to.z - T.a.z) * k, dist: d }); if (u >= 1) { tween = null; settle(); T.done?.(); } busy = true; }
    if (fling) { const dt = Math.min(40, t - fling.t); fling.t = t; view.x += fling.x * dt; view.z += fling.z * dt; const k = Math.exp(-dt / 190); fling.x *= k; fling.z *= k; bound(); view.set(); readLevel(true); if (Math.hypot(fling.x, fling.z) * view.ppu < .02) fling = null; busy = true; }
    if (dim !== dimTo) { dim += (dimTo - dim) * (opts.reduced ? 1 : .22); if (Math.abs(dim - dimTo) < .01) dim = dimTo; busy = true; }
    const sparks = []; if (fx.length) { fx = fx.filter(f => f((t - f.t0) / f.ms, sparks) !== false); busy = true; }
    labels.place(view, { level, week, current, hot, hotWeek, route, focus: mode === 'idea' ? id : null });
    if (R) { const s = now(); R.draw(view, { t: opts.reduced ? 0 : (t - t0) / 1000, dim, sparks, moving: busy, current: current && L.byId[current] }); const cost = now() - s; slow = slow * .85 + cost * .15; }
    if (busy) invalidate(); else ambient();
  }
  // a little life when nothing else is happening: beam, walker, kite. A low rate, and none at all on slow machines.
  function ambient() { clearTimeout(timer); if (opts.reduced || opts.still || paused || document.hidden || !R?.alive || R.kind === 'flat' || slow > 24) return; const n = level === 'overview' || [5, 6, 14].includes(week); if (n) timer = setTimeout(invalidate, 66); }
  const onVis = () => { if (document.hidden) { clearTimeout(timer); cancelAnimationFrame(raf); raf = 0; } else invalidate(); };
  document.addEventListener('visibilitychange', onVis);

  /* ---- hands ---- */
  const goWeek = n => opts.onWeek ? opts.onWeek(n) : api.focusWeek(n), goIdea = i => opts.onIdea ? opts.onIdea(i) : api.focusIdea(i);
  const setHot = i => { if (i === hot) return; hot = i; root.classList.toggle('is-hot', !!i || hotWeek != null); opts.onHover?.(i); invalidate(); }, setHotWeek = n => { if (n === hotWeek) return; hotWeek = n; root.classList.toggle('is-hot', !!hot || n != null); invalidate(); };
  const labels = new Labels(root, L, { week: goWeek, idea: goIdea, act: a => goWeek(L.acts[a].weeks[0]), hoverWeek: setHotWeek, hoverIdea: (i, key) => { setHot(i); if (i && key) keepIn(i); } });
  function keepIn(i) { const d = L.byId[i], p = view.project(d.x, d.y, d.z); if (p.x < view.inset.left + 60 || p.x > view.w - view.inset.right - 60 || p.y < view.inset.top + 50 || p.y > view.h - view.inset.bottom - 40) fly({ ...view.get(), x: d.x, z: d.z }, 300); }
  const hands = handle(root, view, {
    grab() { fling = null; if (tween) { const d = tween.done; tween = null; d?.(); } }, bound, move() { readLevel(true); invalidate(); }, fling(x, z) { if (!opts.reduced) { fling = { x, z, t: now() }; invalidate(); } },
    hover(p, e) { if (!p) { setHot(null); setHotWeek(null); return; } if (e.target.closest?.('button')) return; const d = pick(p, 22); setHot(d ? d.id : null); setHotWeek(d ? null : level === 'overview' ? markAt(p) : (n => n === week ? null : n)(markAt(p))); },
    tap(p, type, e) { if (e.target.closest?.('button')) return; const d = pick(p, type === 'mouse' ? 24 : 34); if (d) return goIdea(d.id); const m = markAt(p); if (level === 'overview') { const g = view.ground(p.x, p.y, 1.5); if (m != null || (g.x > B.x0 - 3 && g.x < B.x1 + 3 && g.z > B.z0 - 3 && g.z < B.z1 + 3)) goWeek(m ?? nearestWeek(p.x, p.y)); } else if (m != null && m !== week) goWeek(m); }
  });
  const keys = e => { const s = 60 / view.ppu, mv = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (e.target !== pan && !(mv && e.target.closest?.('.tw-idea'))) return; if (mv && e.target !== pan) { const list = L.ideas.filter(d => d.week === week), i = list.findIndex(d => labels.ideas[d.i].b === e.target), to = list[i + (mv[0] + mv[1] > 0 ? 1 : -1)]; if (to) { e.preventDefault(); const b = labels.ideas[to.i]; keepIn(to.id); if (b.shown) b.b.focus(); } return; } if (mv) { view.x += mv[0]; view.z += mv[1]; bound(); view.set(); } else if (e.key === '+' || e.key === '=') hands.zoomAt({ x: view.cx, y: view.cy }, .82); else if (e.key === '-' || e.key === '_') hands.zoomAt({ x: view.cx, y: view.cy }, 1.22); else return; e.preventDefault(); readLevel(true); invalidate(); };
  root.addEventListener('keydown', keys);

  /* ---- size and insets ---- */
  let insetTween = 0;
  function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) { sized = false; return; } const first = !sized || !view.sizedOnce; view.w = w; view.h = h; view.sizedOnce = true; sized = true; view.set(); root.classList.toggle('is-small', small()); labels.measured = false; R?.size(w, h); limits(); home = homeView(); if (first || !free) { if (tween && !first) tween.to = aim(); else view.put(aim()); } if (first) readLevel(); if (R && !tween) { cancelAnimationFrame(raf); raf = 0; frame(); } else invalidate(); }
  const ro = new ResizeObserver(resize); ro.observe(host);

  const api = {
    overview(ms) { mode = 'overview'; id = null; free = false; readLevel(); home = homeView(); fly(home, ms); },
    focusWeek(n, ms) { mode = 'week'; week = clamp(n | 0, 0, L.weeks.length - 1); id = null; free = false; readLevel(); fly(weekView(week), ms); },
    focusIdea(i, ms) { const d = L.byId[i]; if (!d) return; mode = 'idea'; week = d.week; id = i; free = false; readLevel(); fly(ideaView(i), ms); },
    travel(from, to) {
      const a = L.byId[from], b = L.byId[to]; if (!b) return Promise.resolve(); if (!a || a === b) { api.focusIdea(to); return Promise.resolve(); }
      mode = 'idea'; week = b.week; id = to; free = false; readLevel(); const end = ideaView(to); if (opts.reduced || !sized) { view.put(end); invalidate(); return Promise.resolve(); }
      const w = L.walk(from, to), cum = [0]; for (let i = 1; i < w.length; i++) cum.push(cum[i - 1] + Math.hypot(w[i][0] - w[i - 1][0], w[i][2] - w[i - 1][2])); const len = cum[cum.length - 1] || 1, at = u => { const s = u * len; let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const f = clamp((s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), 0, 1), p = w[i - 1], q = w[i]; return p.map((v, k) => v + (q[k] - v) * f); };
      const ms = clamp(560 + len * 22, 620, 1280), s = view.get(), straight = len > 45; fling = null; if (tween?.done) tween.done();
      return new Promise(res => {
        tween = { t0: now(), ms, a: s, to: end, lift: clamp(len / 70, 0, 1.1), path: !straight, done: res, at: k => { const p = at(clamp(k * 1.02, 0, 1)), h = clamp(k * 2.2, 0, 1), e = clamp((k - .55) / .45, 0, 1), m = { x: p[0], y: p[1] + .5, z: p[2] - .6 }; const f = (q, u) => ({ x: q.x + (m.x - q.x) * u, y: q.y + (m.y - q.y) * u, z: q.z + (m.z - q.z) * u }); return k < .5 ? f(s, h * h * (3 - 2 * h)) : f(end, 1 - e * e * (3 - 2 * e)); } };
        const run = (u, out) => { if (u > 1.18) return false; const h = inOut(clamp(u, 0, 1)); for (let i = 0; i < 7; i++) { const k = h - i * .7 / len * 1.1; if (k < 0) break; const p = at(k); out.push({ x: p[0], y: p[1] + .5, z: p[2], r: (1.7 - i * .2) * (u > 1 ? 1 - (u - 1) / .18 : 1), k: 1 - i * .13, s: p[3], lime: 1 }); } }; run.t0 = now(); run.ms = ms; fx.push(run); invalidate();
      });
    },
    setDone(s) { done = new Set(s); pop.clear(); labels.progress(done, current, route); relight(); invalidate(); },
    light(i) {
      const d = L.byId[i]; if (!d) return; done.add(i); labels.progress(done, current, route); if (opts.reduced) { relight(); invalidate(); return; }
      const f = (u, out) => { if (u >= 1) { pop.delete(d.i); relight(); return false; } const k = u < .28 ? u / .28 * 1.7 : 1 + .7 * Math.exp(-(u - .28) * 7) * Math.cos((u - .28) * 16); pop.set(d.i, k); relight(); out.push({ x: d.x, y: d.y + 1.3, z: d.z, r: 1 + 5.5 * Math.sin(Math.min(1, u * 1.5) * Math.PI) ** .7, k: .5 * (1 - u) }); for (let j = 0; j < 12; j++) { const a = j / 12 * 6.283 + d.i, v = 1.2 + (j * 37 % 10) / 9, q = Math.min(1, u * 1.15), e = 1 - (1 - q) ** 2; out.push({ x: d.x + Math.cos(a) * v * e, y: d.y + 1.35 + 2.1 * e - 2.3 * q * q + (j % 3) * .25 * e, z: d.z + Math.sin(a) * v * e * .8, r: .24, k: 1.5 * (1 - q), spark: 1 }); } }; f.t0 = now(); f.ms = 1100; fx.push(f); invalidate();
    },
    setCurrent(i) { current = L.byId[i] ? i : null; labels.progress(done, current, route); relight(); invalidate(); },
    setRoute(ids) { route = ids && ids.length ? new Set(ids) : null; dimTo = route ? .42 : 1; if (opts.reduced) dim = dimTo; labels.progress(done, current, route); relight(); invalidate(); },
    setInset(i, ms = 320) { const a = { ...view.inset }, b = { left: 0, right: 0, top: 0, bottom: 0, ...i }; if (['left', 'right', 'top', 'bottom'].every(k => a[k] === b[k])) return; opts.inset = b; const apply = u => { for (const k in b) view.inset[k] = a[k] + (b[k] - a[k]) * u; view.set(); limits(); home = homeView(); if (!free) { if (tween) tween.to = aim(); else view.put(aim()); } }; const my = ++insetTween; if (opts.reduced || !sized || !ms) { apply(1); root.classList.toggle('is-small', small()); labels.measured = false; invalidate(); return; } const f = u => { if (my !== insetTween) return false; apply(inOut(clamp(u, 0, 1))); if (u >= 1) { root.classList.toggle('is-small', small()); labels.measured = false; return false; } }; f.t0 = now(); f.ms = ms; fx.push(f); invalidate(); },
    pause() { paused = true; root.classList.add('is-paused'); clearTimeout(timer); cancelAnimationFrame(raf); raf = 0; },
    resume() { paused = false; root.classList.remove('is-paused'); if (tween) tween.t0 = now() - 1; invalidate(); },
    destroy() { dead = true; clearTimeout(timer); cancelAnimationFrame(raf); ro.disconnect(); hands.off(); root.removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', onVis); R?.destroy(); labels.destroy(); root.remove(); },
    state() { return { mode, week: mode === 'overview' ? null : week, id: mode === 'idea' ? id : null }; },
    stats() { return { ...(R?.stats?.() || {}), kind: R?.kind, ms: +slow.toFixed(1) }; }, layout: L, view, labels
  };
  function attach(r) { if (dead) { r.destroy(); return; } R?.destroy(); R = r; root.prepend(r.canvas); if (sized) r.size(view.w, view.h); relight(); if (sized && !paused) { cancelAnimationFrame(raf); raf = 0; frame(); } requestAnimationFrame(() => root.classList.add('is-ready')); }
  labels.progress(done, current, route); resize(); relight();
  api.ready = makeRenderer(root, attach); document.fonts?.ready.then(() => { if (dead) return; labels.measured = false; invalidate(); });
  return api;
}
