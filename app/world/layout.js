/* Where everything on the map is. Pure maths: line.json in, places out. No DOM.
   Units are the map's own: x runs right, z runs towards the viewer (so "north" is -z). earth.js puts the real world under it.

   Why places do not move: every week owns a drawn stretch of path (PLAN), cut into fixed slots. A section has a
   fixed number of slots with at least one spare, so an idea added at the end of a section fills an empty slot and nothing
   else changes. Only when a section outgrows its slots does that one week re-space itself. */

export const HUES = { found: '#ffc91f', interp: '#a9dafb', rl: '#5fcf95', evals: '#ff8a6b', align: '#bfaef7', project: '#6fd0cb' };

const PITCH_MAX = 2.45, LANE_PITCH = 1.55, LANE_START = 2, LAMP_OFF = .86;

/* path: waypoints from where the week starts to where the next one starts. mark: where the week's number stands.
   lanes: side streets, first point on the path. */
const PLAN = [
  { path: [[-25.5, -4.5], [-22.5, -1.6], [-15, -1.6], [-11.5, -4], [-8, -3.6]], mark: { x: -17.4, z: -7.6, w: 10.5, d: 5.4, h: .6 }, lanes: [] },
  { path: [[-8, -3.6], [-5, -1.3], [21, -1.3], [24, -3.2], [21, -5.1], [11.5, -5.1], [9.4, -7], [11.5, -8.9], [22.5, -8.9], [24.6, -12.6]],
    mark: { x: -.2, z: -7.8, w: 13, d: 6, h: .6 }, lanes: [[[18.6, -8.9], [18.6, -11.9], [11.5, -11.9]]] },
  { path: [[24.6, -12.6], [24.6, -15.6], [22.6, -17], [13.8, -17], [12.3, -18.6], [13.8, -20.2], [21.6, -20.2], [23.2, -21.8], [21.6, -23.4], [13, -23.4], [10.2, -22.8]],
    mark: { x: 17.6, z: -27.6, w: 7, d: 4.6, h: .6 }, lanes: [] },
  { path: [[10.2, -22.8], [8.2, -20], [5, -17.4], [.4, -16.6], [-4, -17.8], [-6.7, -21], [-7.8, -25], [-8.6, -28.2]],
    mark: { x: .8, z: -26.6, w: 9, d: 5.4, h: .6 }, fill: [{ x: .6, z: -21.6, w: 9, d: 6 }], lanes: [] },
  { path: [[-8.6, -28.2], [-10.2, -29.6], [-11.8, -28], [-11.2, -18], [-12.6, -16.6], [-24.2, -16.6], [-25.8, -18.2], [-24.2, -19.8], [-16, -19.8], [-14.5, -21.4], [-16, -23], [-24.6, -23], [-26.6, -25], [-26.6, -34.4]],
    mark: { x: -18.8, z: -28.4, w: 11.4, d: 4.6, h: .6 },
    lanes: [[[-26.6, -29], [-31.2, -29]], [[-26.6, -25.6], [-31.6, -25.6]], [[-19.4, -16.6], [-19.4, -14]], [[-25.8, -18.2], [-28.4, -16.8], [-31.4, -16.8]], [[-26.6, -32.2], [-31, -32.2]]] },
  { path: [[-26.6, -34.4], [-25.6, -37], [-23, -39], [-23, -45.6], [-21, -47.6], [-9, -47.6], [-7, -45.6], [-7, -40.2], [-5.2, -38.2], [-2, -38]],
    mark: { x: -15, z: -41.8, w: 11, d: 8, h: .6 }, lanes: [[[-7, -43], [-2.4, -43.6]]] },
  { path: [[-2, -38], [2, -36.9], [6, -39.1], [10, -36.9], [14, -39.1], [18, -36.9], [22, -39], [24.2, -42], [22.8, -45], [24.8, -48], [24.8, -51.4]],
    mark: { x: 9.4, z: -44.6, w: 11, d: 7, h: .6 }, lanes: [[[23, -44.8], [20.4, -47.4], [14.4, -47.4]]] },
  { path: [[24.8, -51.4], [24.4, -54], [21.8, -55.4], [12, -55.4], [9.6, -56.4]], mark: { x: 17.6, z: -60, w: 9.4, d: 4.4, h: .6 }, lanes: [] },
  { path: [[9.6, -56.4], [7, -55.4], [-3, -55.4]], mark: { x: 3, z: -60, w: 12.4, d: 4, h: .6 }, lanes: [] },
  { path: [[-3, -55.4], [-6.4, -56.4], [-10, -55.4], [-20, -55.4], [-23, -57.4], [-23, -63.4]],
    mark: { x: -13, z: -60, w: 10.6, d: 4.4, h: .6 }, lanes: [[[-22.6, -56.6], [-27, -57.4], [-29, -55.4], [-28.4, -47]]] },
  { path: [[-23, -63.4], [-22, -66], [-19, -67.2], [-6, -67.2], [-2, -66]], mark: { x: -13.4, z: -72, w: 10, d: 4.6, h: .6 }, lanes: [] },
  { path: [[-2, -66], [1.4, -65.6], [5, -67.2], [19, -67.2], [22, -69.4], [22, -76]], mark: { x: 9.6, z: -72, w: 15, d: 4.6, h: .6 },
    lanes: [[[21.7, -68.6], [26.6, -69.4], [27.6, -66], [26.8, -61]]] },
  { path: [[22, -76], [20.4, -79.4], [17, -80.4], [9, -80.4]], mark: { x: 15.4, z: -84.6, w: 8.4, d: 4.4, h: .6 }, lanes: [] },
  { path: [[9, -80.4], [-4, -80.4]], mark: { x: 2.2, z: -84.8, w: 8.4, d: 4.4, h: .6 }, lanes: [] },
  { path: [[-4, -80.4], [-13, -80.4], [-17.4, -82.8]], mark: { x: -18.6, z: -87, w: 6.4, d: 6, h: .6 }, lanes: [] }
];

/* ------------------------------------------------------------ small tools */
export function hash(a, b = 0, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export function rng(seed) { let k = 0; return () => hash(seed, ++k, 77); }
const lerp = (a, b, t) => a + (b - a) * t;


// Catmull-Rom (centripetal) through waypoints, resampled at a fixed step. Returns [[x,z,s]...] and s at each waypoint.
function curve(way, step = .3) {
  const n = way.length, raw = [], at = [];
  const P = i => i < 0 ? [2 * way[0][0] - way[1][0], 2 * way[0][1] - way[1][1]] : i >= n ? [2 * way[n - 1][0] - way[n - 2][0], 2 * way[n - 1][1] - way[n - 2][1]] : way[i];
  for (let i = 0; i < n - 1; i++) {
    const p = [P(i - 1), P(i), P(i + 1), P(i + 2)], t = [0];
    for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.max(1e-4, Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])));
    at.push(raw.length);
    for (let j = 0; j < 24; j++) {
      const u = lerp(t[1], t[2], j / 24), out = [0, 0];
      for (let d = 0; d < 2; d++) {
        const L = (a, b, ta, tb) => (tb - u) / (tb - ta) * a + (u - ta) / (tb - ta) * b;
        const A1 = L(p[0][d], p[1][d], t[0], t[1]), A2 = L(p[1][d], p[2][d], t[1], t[2]), A3 = L(p[2][d], p[3][d], t[2], t[3]);
        out[d] = L(L(A1, A2, t[0], t[2]), L(A2, A3, t[1], t[3]), t[1], t[2]);
      }
      raw.push(out);
    }
  }
  at.push(raw.length); raw.push(way[n - 1].slice());
  const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const len = cum[cum.length - 1], m = Math.max(2, Math.round(len / step)), pts = []; let k = 0;
  for (let i = 0; i <= m; i++) { const s = len * i / m; while (k < cum.length - 2 && cum[k + 1] < s) k++; const f = (s - cum[k]) / Math.max(1e-9, cum[k + 1] - cum[k]); pts.push([lerp(raw[k][0], raw[k + 1][0], f), lerp(raw[k][1], raw[k + 1][1], f), s]); }
  return { pts, len, at: at.map(i => cum[i]) };
}
function sample(pts, s) { // position + unit tangent at arc length s on evenly spaced points
  const len = pts[pts.length - 1][2], f = Math.max(0, Math.min(1, s / len)) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i, a = pts[i], b = pts[i + 1];
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), tx: (b[0] - a[0]) / d, tz: (b[1] - a[1]) / d };
}
/* Slots set aside per section, fixed the day the path was drawn (always at least one spare). Do not lower these: they
   are why an idea stays where you remember it. A section that outgrows its slots, or a new one, gets a fresh even number. */
const SLOTS = { '0[0.0]': 6, '0[0.1]': 6, '1[0.2]': 10, '1[0.4]': 8, '1[0.3]': 10, '1[0.5]': 4, '2[1.1]': 20, '3[1.2]': 20, '4[1.3.1]': 4, '4[1.3.2]': 4, '4[1.4.1]': 10, '4[1.5.4]': 14, '4[1.3.3]': 6, '5[2.1]': 16, '5[2.2.1]': 6, '6[2.2.2]': 6, '6[2.3]': 10, '6[2.4]': 10, '7[3.1]': 4, '7[3.2]': 6, '8[3.3]': 6, '9[3.4]': 4, '9[3.5]': 2, '10[4.1]': 6, '10[4.2]': 6, '11[4.3]': 6, '11[4.4]': 6, '12': 2, '13': 2, '14': 2 };
const capacity = (w, sec, n) => { const have = SLOTS[w + sec] || 0; return n <= have ? have : 2 * Math.ceil((n + 1) / 2); };

export function buildLayout(line) {
  const nW = line.weeks.length, actOf = w => line.weeks[w].act;
  // weeks beyond the drawn plan (none today) carry on up the coast so nothing ever breaks
  const plan = line.weeks.map((_, i) => PLAN[i] || { path: [[-17.4 - 9 * (i - 14), -82.8], [-26.4 - 9 * (i - 14), -82.8]], mark: { x: -22 - 9 * (i - 14), z: -87, w: 6, d: 4, h: .6 }, lanes: [] });

  /* one line through all the weeks */
  const way = [], first = [];
  plan.forEach((p, w) => { first.push(way.length ? way.length - 1 : 0); p.path.forEach((q, i) => { if (!(way.length && i === 0)) way.push(q); }); });
  const main = curve(way), bound = first.map(i => main.at[i]); bound.push(main.len);

  const path = { pts: main.pts.map(p => [p[0], 0, p[1], p[2]]), len: main.len };
  const groups = line.weeks.map(() => ({ main: [], side: [] }));
  line.ideas.forEach((d, i) => {
    const g = groups[d.w][d.side ? 'side' : 'main'], last = g[g.length - 1], sec = d.sec || '';
    if (last && last.sec === sec) last.ids.push(i); else g.push({ sec, ids: [i] });
  });

  const ideas = new Array(line.ideas.length), weeks = [], lanes = [];
  let laneS = main.len + 4;
  line.weeks.forEach((W, w) => {
    const y = 0, s0 = bound[w] + (w && actOf(w) !== actOf(w - 1) ? 1.9 : 0), s1 = bound[w + 1] - (w < nW - 1 && actOf(w) !== actOf(w + 1) ? 1.7 : 0), slots = groups[w].main.reduce((a, r) => a + capacity(w, r.sec, r.ids.length), 0) || 1;
    const pitch = Math.min(PITCH_MAX, (s1 - s0) / slots), start = s0 + ((s1 - s0) - pitch * slots) / 2;
    let slot = 0;
    const put = (i, x, z, px, pz, s, side) => { const d = line.ideas[i]; ideas[i] = { id: d.id, i, label: d.label, title: d.title, week: w, act: W.act, side: !!side, x, y, z, px, pz, s, n: 0 }; };
    groups[w].main.forEach(run => {
      const cap = capacity(w, run.sec, run.ids.length);
      run.ids.forEach((i, k) => {
        const s = start + (slot + k + .5) * pitch, p = sample(main.pts, s); let sg = (slot + k) % 2 ? 1 : -1;
        const free = q => { const x = p.x - p.tz * LAMP_OFF * q, z = p.z + p.tx * LAMP_OFF * q; let d = 9; for (const o of ideas) if (o && o.week === w) d = Math.min(d, Math.hypot(o.x - x, o.z - z)); return d; };
        if (free(sg) < 1.4 && free(-sg) > free(sg)) sg = -sg; // lamps alternate sides, unless that crowds one from the lane before
        put(i, p.x - p.tz * LAMP_OFF * sg, p.z + p.tx * LAMP_OFF * sg, p.x, p.z, s, false);
      });
      slot += cap;
    });
    groups[w].side.forEach((run, r) => {
      const authored = plan[w].lanes[r]; let wp = authored;
      if (!wp) { const p = sample(main.pts, start + (slot - .5 - r) * pitch); wp = [[p.x, p.z], [p.x + p.tz * 4, p.z - p.tx * 4]]; }
      const need = LANE_START + run.ids.length * LANE_PITCH + .2; let c = curve(wp);
      if (c.len < need) { const e = sample(c.pts, c.len), more = need - c.len; c = curve([...wp, [e.x + e.tx * more, e.z + e.tz * more]]); }
      else { const keep = c.pts.filter(p => p[2] <= need + .3); c = { pts: keep, len: keep[keep.length - 1][2] }; }
      const join = nearestS(main.pts, wp[0][0], wp[0][1]);
      lanes.push({ week: w, s0: laneS, len: c.len, join, pts: c.pts.map(p => [p[0], y, p[1], laneS + p[2]]) });
      run.ids.forEach((i, k) => { const s = LANE_START + (k + .35) * LANE_PITCH, p = sample(c.pts, s), sg = k % 2 ? 1 : -1; put(i, p.x - p.tz * .62 * sg, p.z + p.tx * .62 * sg, p.x, p.z, laneS + s, true); ideas[i].lane = lanes.length - 1; });
      laneS += c.len + 4;
    });
    const m = plan[w].mark;
    weeks.push({ n: w, act: W.act, name: W.name, y, s0, s1, mark: { x: m.x, y, z: m.z, w: m.w, d: m.d, h: m.h } });
  });
  const seen = new Array(nW).fill(0); ideas.forEach(d => { d.n = ++seen[d.week]; });
  weeks.forEach(W => { // what must be in view when you visit
    const m = W.mark, pts = [[m.x - m.w / 2, W.y, m.z + m.d / 2], [m.x + m.w / 2, W.y, m.z + m.d / 2], [m.x - m.w / 2, W.y + m.h * 1.04, m.z], [m.x + m.w / 2, W.y + m.h * 1.04, m.z]];
    ideas.forEach(d => { if (d.week === W.n) pts.push([d.x, W.y, d.z + .5], [d.x, W.y + 1.4, d.z]); });
    W.view = pts; W.count = seen[W.n];
  });

  /* where each act lies, for its name */
  const acts = line.acts.map((A, a) => {
    const near = [...ideas.filter((d) => d.act === a).map((d) => [d.x, d.z]), ...weeks.filter((w) => w.act === a).map((w) => [w.mark.x, w.mark.z])], xs = near.map((p) => p[0]), zs = near.map((p) => p[1]);
    return { id: A.id, name: A.name, hue: HUES[A.id] || '#c3c4e6', y: 0, weeks: A.weeks, x0: Math.min(...xs), x1: Math.max(...xs), zf: Math.max(...zs), zb: Math.min(...zs) };
  });

  const byId = Object.create(null); ideas.forEach(d => { byId[d.id] = d; });
  // points along the walk from one idea to the next, side streets included
  function walk(from, to) {
    const a = byId[from], b = byId[to]; if (!a || !b) return [];
    const out = [], leg = (P, s0, s1) => { const k = P[0][3], e = P[P.length - 1][3], n = Math.max(2, Math.min(60, Math.ceil(Math.abs(s1 - s0) / .5))); for (let i = 0; i <= n; i++) { const s = lerp(s0, s1, i / n), f = (s - k) / (e - k) * (P.length - 1), j = Math.max(0, Math.min(P.length - 2, Math.floor(f))), t = f - j; out.push([lerp(P[j][0], P[j + 1][0], t), lerp(P[j][1], P[j + 1][1], t), lerp(P[j][2], P[j + 1][2], t), s]); } };
    const la = a.lane != null ? lanes[a.lane] : null, lb = b.lane != null ? lanes[b.lane] : null;
    if (la && la === lb) { leg(la.pts, a.s, b.s); return out; }
    if (la) leg(la.pts, a.s, la.s0);
    leg(path.pts, la ? la.join : a.s, lb ? lb.join : b.s);
    if (lb) leg(lb.pts, lb.s0, b.s);
    return out;
  }
  return { ideas, byId, weeks, acts, path, lanes, sLen: laneS, walk, bounds: { x0: -31.5, x1: 28, z0: -89, z1: 1 } };
}
function nearestS(pts, x, z) { let b = 1e9, s = 0; for (const p of pts) { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < b) { b = d; s = p[2]; } } return s; }
