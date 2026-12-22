/* Builds the whole city as cut paper from the plan. Still no three.js here: world.js wraps the arrays in WebGL,
   flat.js paints the same triangles on a 2D canvas. */
import { Paper, C, mix, band, arc } from './paper.js';
import { landmarks, fallback, walker, kite, WALK, cell, KITE_PIVOT, LAMP_ROOM } from './landmarks.js';
import { hash } from './layout.js';

export const LAMP_H = 1.32; // where the light sits above the ground
export const SEA = -1.75;

export function buildCity(L, night) {
  const N = L.ideas.length, W = L.weeks.length, wk = n => N + n, ON = N + W; // light switches: ideas, weeks, always on
  const ground = new Paper(16000), ways = new Paper(6000), back = new Paper(3000), beams = new Paper(200), parts = L.acts.map(() => new Paper(12000));
  const nightish = (c, t = .4) => mix(c, C.night2, t);

  /* sea and shore */
  const coastCol = ['#6a6796', '#4a4b82', '#3a3d74', '#2f3366', '#282d5b'], coastY = [-.42, -.85, -1.2, -1.45, -1.62];
  ground.gy = -9;
  for (let k = L.coast.length - 1; k >= 0; k--) { ground.layer = 5 - k; for (const l of L.coast[k]) ground.sheet(l, coastY[k] - .5, coastY[k], coastCol[k], { edge: mix(coastCol[k], '#dfe6ff', k ? .3 : .5) }); }
  // plates: three sheets of card per district, cut edges showing
  L.acts.forEach((A, a) => A.sheets.forEach((loops, k) => {
    ground.layer = 10 + (9 - a) * 5 + k; const y1 = A.y - (2 - k) * .3, y0 = k ? y1 - .32 : Math.min(-.5, y1 - .6), c = mix(mix(A.hue, '#a79fc4', a === 1 ? .5 : .2), C.night2, [.62, .5, .42][k]); ground.gy = A.y;
    for (const l of loops) ground.sheet(l, y0, y1, k === 2 ? mix(c, C.dusk, .12) : c, { edge: mix(A.hue, C.cream, [.12, .4, .72][k]) });
  }));

  // a paved yard under every landmark, cut from lighter card
  L.weeks.forEach(w => { const m = w.mark, W2 = m.w / 2 + .5, D2 = m.d / 2 + .5, p = [], r = 1.1; for (const [cx, cz, a0] of [[W2 - r, D2 - r, 0], [r - W2, D2 - r, 1], [r - W2, r - D2, 2], [W2 - r, r - D2, 3]]) for (let k = 0; k <= 4; k++) { const a = (a0 + k / 4) * Math.PI / 2; p.push([m.x + cx + Math.cos(a) * r, m.z + cz + Math.sin(a) * r]); } ground.layer = 13 + (9 - w.act) * 5; ground.gy = w.y; const h = L.acts[w.act].hue; ground.sheet(p, w.y - .02, w.y + .07, mix(mix(h, C.cream, .3), C.dusk, .48), { edge: mix(h, C.cream, .6) }); });

  /* the path: a paper ribbon. In `ways` the ember slots carry (distance along, across) instead. */
  const ribbon = (pts, w, lift) => {
    const n = pts.length, E = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [-(b[2] - a[2]) / d * w / 2, (b[0] - a[0]) / d * w / 2]; });
    ground.layer = 90;
    for (let i = 0; i < n - 1; i++) {
      const p = pts[i], q = pts[i + 1], e = E[i], f = E[i + 1], y = p[1] + lift, v = q[1] + lift, k = ways.n;
      ways.gy = p[1]; ways.quad([p[0] + e[0], y, p[2] + e[1]], [q[0] + f[0], v, q[2] + f[1]], [q[0] - f[0], v, q[2] - f[1]], [p[0] - e[0], y, p[2] - e[1]], C.paper);
      const X = ways.ext, s = [p[3], q[3], q[3], p[3], q[3], p[3]], u = [1, 1, -1, 1, -1, -1]; for (let j = 0; j < 6; j++) { X[k * 9 + j * 3 + 1] = s[j]; X[k * 9 + j * 3 + 2] = u[j]; }
      ground.gy = p[1]; for (const g of [1, -1]) { const a = [p[0] + g * e[0], y, p[2] + g * e[1]], b = [q[0] + g * f[0], v, q[2] + g * f[1]], lo = t => [t[0], t[1] - lift - .12, t[2]]; g > 0 ? ground.quad(lo(a), lo(b), b, a, C.kraft) : ground.quad(lo(b), lo(a), a, b, C.kraft); }
    }
  };
  ribbon(L.path.pts, 1.02, .13); L.lanes.forEach(l => ribbon(l.pts, .56, .09));

  /* lamps */
  L.ideas.forEach(d => {
    const b = parts[d.act], hue = L.acts[d.act].hue, s = d.side ? .8 : 1; b.gy = d.y;
    b.with({ x: d.x, y: d.y, z: d.z, s }, () => {
      b.drum(0, 0, 0, 6, .2, .14, .1, C.dusk); b.drum(0, .1, 0, 4, .05, .04, .98, d.side ? C.kraft : C.cream);
      b.ember(1.5, d.i, () => { const c = mix(hue, C.night2, .38); if (d.side) b.drum(0, 1.05, 0, 4, .2, .24, .4, c, { bottom: 1 }); else { b.drum(0, 1.04, 0, 6, .15, .31, .24, c, { bottom: 1 }); b.drum(0, 1.28, 0, 6, .31, .2, .26, c); } });
      b.drum(0, d.side ? 1.45 : 1.54, 0, d.side ? 4 : 6, d.side ? .3 : .27, .03, .17, mix(hue, C.night, .3));
    });
  });

  /* houses, trees, bushes: each district builds in its own way */
  const looks = [
    { wall: [C.cream, C.butter, C.kraft], roof: [C.orange, C.peach, '#c97f52'], tree: ['#8fa06a', '#a9a45f'] }, { wall: [C.sky, C.cream, C.lav], roof: ['#4f74b8', '#5c5fae', '#6f9bd6'], tree: ['#5a83a8', '#4d6f9c'] },
    { wall: [C.mint, C.cream, C.butter], roof: [C.green, '#5d9a78', C.red], tree: ['#5f9f76', '#7db58a', '#4b8868'] }, { wall: [C.peach, C.cream, C.pink], roof: [C.red, '#b8576a', C.stone], tree: ['#a86f78', '#8f7a8c'] },
    { wall: [C.lav, C.cream, C.pink], roof: ['#7b62b8', '#5e4a98', '#9a7fd0'], tree: ['#7a6aae', '#665a9c'] }, { wall: [C.teal, C.cream, C.sky], roof: [C.red, '#3f8f8c', '#4e6f9e'], tree: ['#4f938c', '#5aa39a'] }
  ];
  L.things.forEach(t => {
    const b = parts[t.act], K = looks[t.act % 6], r = i => hash(t.seed, i, 21), pick = (a, i) => a[Math.floor(r(i) * a.length)]; b.gy = t.y;
    const lit = f => t.light >= 0 ? b.ember(.55 + r(9) * .45, t.light, f) : f();
    b.with({ x: t.x, y: t.y, z: t.z, ry: t.kind === 'house' ? (r(1) - .5) * .5 : r(1) * 6 }, () => {
      if (t.kind === 'bush') { b.ball(0, .16, 0, .3, pick(K.tree, 2), 6, 4); return; }
      if (t.kind === 'tree') { const c = pick(K.tree, 2), h = t.h, n = h > 1.3 ? 3 : 2; b.drum(0, 0, 0, 4, .07, .06, h * .3, C.board); for (let i = 0; i < n; i++) b.drum(0, h * (.2 + i * .62 / n), 0, 6, h * (.34 - i * .08), .02, h * .62 / n + h * .14, mix(c, C.cream, i * .1), { turn: i * .5 }); return; }
      const w = .85 + r(3) * .35, d = .8 + r(4) * .25, h = t.h * .72, wall = nightish(pick(K.wall, 5), .12), roof = pick(K.roof, 6), win = (x, y, s = .17) => lit(() => b.pane(x, y, d / 2 + .012, s, s * 1.3, C.night2)), rows = Math.max(1, Math.floor(h / .55));
      if (t.act === 1 || t.act === 3 && r(7) > .5) { b.box(0, 0, 0, w, h * 1.15, d, wall, { bev: .04 }); b.box(0, h * 1.15, 0, w + .1, .1, d + .1, roof, { bottom: 1 }); if (r(8) > .5) b.box(w * .2, h * 1.15 + .1, 0, .22, .25, .22, roof); if (t.act === 1 && r(8) > .7) b.rod([-w * .2, h * 1.15, 0], [-w * .2, h * 1.15 + .7, 0], .025, C.cream, 3); }
      else if (t.act === 2 && r(7) > .45) { b.drum(0, 0, 0, 8, w * .5, w * .46, h * .8, wall); b.drum(0, h * .8, 0, 8, w * .68, .03, .75, roof); lit(() => b.pane(0, .22, w * .47 + .02, .2, .28, C.night2)); return; }
      else if (t.act === 4) { b.box(0, 0, 0, w * .8, h * 1.05, d * .85, wall, { bev: .04 }); b.drum(0, h * 1.05, 0, 4, w * .68, .02, .7 + r(8) * .7, roof); }
      else b.house(0, 0, 0, w, h, d, .35 + r(8) * .35, wall, roof);
      for (let i = 0; i < rows; i++) for (const x of [-w * .22, w * .22]) if (r(10 + i * 2 + (x > 0 ? 1 : 0)) > .22) win(x, .22 + i * .5);
    });
  });

  /* the landmarks */
  L.weeks.forEach(w => {
    const b = parts[w.act], m = w.mark; b.gy = beams.gy = w.y; const g = beams, at = { x: m.x, y: w.y + .06, z: m.z };
    b.with(at, () => { g.with(at, () => g.ember(1, wk(w.n), () => (landmarks[w.n] || fallback)(b, g, (s, f) => b.ember(s, wk(w.n), f)))); });
  });
  // the gate where the walk begins
  { const p = L.path.pts[0], b = parts[0]; b.gy = p[1]; b.with({ x: p[0] + .6, y: p[1], z: p[2] - .4, ry: -.75 }, () => { for (const s of [-1, 1]) { b.box(0, 0, s * 1.05, .2, 2.3, .2, C.cream); b.ember(1, ON, () => b.ball(0, 2.45, s * 1.05, .19, C.butter, 6, 4)); } for (let i = 0; i < 6; i++) { const u = (i + .5) / 6, z = -1.05 + 2.1 * u, y = 2.2 - .45 * Math.sin(u * Math.PI); b.with({ x: 0, y, z, ry: Math.PI / 2 }, () => b.card([[-.16, 0], [.16, 0], [0, -.34]], .02, [C.red, C.butter, C.mint][i % 3])); } }); }

  /* the sea and the painted backdrop */
  back.gy = -9; const far = -121, X = 210; back.layer = 0;
  back.quad([-X, SEA, 60], [X, SEA, 60], [X, SEA, far], [-X, SEA, far], '#20244f');
  const sky = (y0, y1, c0) => back.quad([-X, y0, far], [X, y0, far], [X, y1, far], [-X, y1, far], c0);
  ['#4a4f96', '#40468b', '#363c7d', '#2d336f', '#262b61', '#202553', '#1c2140'].forEach((c, i) => sky(SEA + i * 5, i === 6 ? 140 : SEA + 5 + i * 5, c));
  back.layer = 1; const mx = 17, my = 5; back.ember(-.5, ON, () => { [[12.5, '#4d5199'], [10, '#6a69ab'], [7.8, '#9a8fbd']].forEach(([r, c], i) => back.with({ x: mx, y: my, z: far + .3 + i * .3 }, () => back.card(Array.from({ length: 40 }, (_, k) => [Math.cos(k / 40 * 6.283) * r, Math.sin(k / 40 * 6.283) * r]), .1, c, { noBack: 1, edge: c }))); });
  back.ember(-.15, ON, () => back.with({ x: mx, y: my, z: far + 1.4 }, () => { back.card(Array.from({ length: 40 }, (_, k) => [Math.cos(k / 40 * 6.283) * 5.8, Math.sin(k / 40 * 6.283) * 5.8]), .3, '#e3d2a8'); [[-1.8, 1.6, 1.1], [1.6, -.6, 1.5], [-.6, -2.6, .8], [2.4, 2.6, .7]].forEach(([x, y, r]) => back.with({ z: .06 }, () => back.card(Array.from({ length: 14 }, (_, k) => [x + Math.cos(k / 14 * 6.283) * r, y + Math.sin(k / 14 * 6.283) * r]), 0, '#c9b58c', { noBack: 1 }))); }));
  back.ember(1, ON, () => { for (let i = 0; i < 170; i++) { const x = (hash(i, 1, 9) - .5) * 260, y = 3 + hash(i, 2, 9) * 46, s = .09 + hash(i, 3, 9) ** 3 * .3; if (Math.hypot(x - mx, y - my) < 13.5) continue; back.quad([x - s, y, far + .2], [x, y - s, far + .2], [x + s, y, far + .2], [x, y + s, far + .2], C.butter); } });
  // rows of scalloped waves and cloud, like stage flats
  const scallop = (z, y, amp, step, c, seed, x0 = -X, x1 = X, edge) => { const p = [[x1, SEA - 1], [x0, SEA - 1]]; for (let x = x0; x < x1; x += step) for (let k = 0; k < 4; k++) p.push([x + step * k / 4, y + Math.sin(k / 4 * Math.PI) * amp * (.7 + .6 * hash(Math.round(x), seed, 5))]); p.push([x1, y]); back.with({ z }, () => { for (let i = 2; i < p.length - 1; i++) { const a = p[i], b2 = p[i + 1]; back.quad([a[0], SEA - 1, 0], [b2[0], SEA - 1, 0], [b2[0], b2[1], 0], [a[0], a[1], 0], c); back.quad([a[0], a[1], 0], [b2[0], b2[1], 0], [b2[0], b2[1] + .02, -.25], [a[0], a[1] + .02, -.25], edge || mix(c, '#dfe6ff', .4)); } }); };
  back.layer = 2; scallop(-119, -.3, 1.7, 9, '#2f3a7c', 1); scallop(-115, -1, 1.3, 7, '#28326f', 2); scallop(-110.5, -1.25, 1, 5.6, '#222b63', 3);
  back.layer = 3; for (let i = 0; i < 210; i++) { // small wave crests, thick by the moon's road, thin elsewhere
    const road = i < 70, x = road ? mx + (hash(i, 4, 9) - .5) * (7 + hash(i, 5, 9) * 9) : (hash(i, 4, 9) - .5) * 170, z = road ? -118 + hash(i, 6, 9) * 25 : -112 + hash(i, 6, 9) * 145; if (x > -47 && x < 44 && z > -100 && z < 12) continue;
    const w = .7 + hash(i, 7, 9) * 1.4; back.ember(road ? .55 : 0, ON, () => back.with({ x, y: SEA + .03, z }, () => back.sheet(band(arc(0, w * .3, w, -2.3, -.85, 6, w * .5), .13), 0, .05, road ? '#8b83b5' : '#4a5aa4', { edge: '#5d6cb4' }))); }
  // paper boats
  [[-34, -86, .5, 1], [-41, -70, 2.4, .85], [33, -94, -.6, 1.05], [38, -46, .4, .9], [-39, -8, .9, .9], [6, -98, .2, .8], [37, -10, 2.8, 1]].forEach(([x, z, ry, s], i) => back.with({ x, y: SEA, z, ry, s: s * 1.35 }, () => { back.layer = 4;
    const c = [C.cream, C.peach, C.mint, C.sky, C.pink][i % 5], h = [[-1.3, .75, 0], [-.7, 0, 0], [.7, 0, 0], [1.3, .75, 0]]; for (const g of [1, -1]) { const m = [0, .55, g * .55], q = (a, b, d) => g > 0 ? back.tri(a, b, d, c) : back.tri(b, a, d, mix(c, C.dusk, .25)); q(h[0], h[1], m); q(h[1], h[2], m); q(h[2], h[3], m); back.tri([-.62, .5, 0], [.62, .5, 0], [0, 1.65, 0], c); back.tri([.62, .5, -.01], [-.62, .5, -.01], [0, 1.65, -.01], mix(c, C.dusk, .25)); } back.ember(1, ON, () => back.ball(0, 1.78, 0, .13, C.butter, 5, 4)); }));

  /* the three things that move */
  const mov = {}; const one = (n, f) => { const b = new Paper(300), w = L.weeks[n]; if (!w) return null; b.gy = 0; f(b, (s, g) => b.ember(s, wk(n), g)); return { geo: b.done(), week: n, at: [w.mark.x, w.y, w.mark.z] }; };
  mov.walker = one(5, b => walker(b)); mov.kite = one(6, (b, lit) => kite(b, lit)); if (mov.kite) mov.kite.at = mov.kite.at.map((v, i) => v + KITE_PIVOT[i]);
  if (mov.walker) mov.walker.stops = WALK.map(([i, j]) => { const c = cell(i, j); return [c[0] + mov.walker.at[0], c[1] + mov.walker.at[1] + .05, c[2] + mov.walker.at[2]]; });
  const lh = L.weeks[14]; if (lh) { const b = new Paper(60), c = '#8a6424'; b.gy = 0; b.ember(1, wk(14), () => { for (const s of [1, -1]) for (const r of [.55, 1]) { b.tri([s * .6, .25, 0], [s * 30, 2.2 * r - .8, -3.4 * r], [s * 30, 2.2 * r - .8, 3.4 * r], c); b.tri([s * .6, .25, 0], [s * 30, -.8 - 2.6 * r, 0], [s * 30, 2.4 * r - .4, 0], c); } }); mov.sweep = { geo: b.done(), week: 14, at: [lh.mark.x, lh.y + LAMP_ROOM[1] - .35, lh.mark.z] }; }

  const out = { ground: ground.done(), ways: ways.done(), back: back.done(), beams: beams.done(), parts: parts.map(p => p.done()), mov, wk, ON, N, W };
  out.tris = out.ground.n + out.ways.n + out.back.n + out.beams.n + out.parts.reduce((a, p) => a + p.n, 0);
  return out;
}

/* Lamplight, baked top-down: a small picture of the island where every lit lamp leaves a warm pool. */
export class LightMap {
  constructor(L, px = 4) {
    const b = L.bounds; this.x0 = b.x0 - 9; this.z0 = b.z0 - 8; this.w = Math.ceil((b.x1 + 9 - this.x0) * px); this.h = Math.ceil((b.z1 + 8 - this.z0) * px); this.px = px;
    this.acc = new Float32Array(this.w * this.h * 3); this.data = new Uint8Array(this.w * this.h * 4); this.dirty = true;
  }
  clear() { this.acc.fill(0); this.dirty = true; }
  stamp(x, z, r, c, k) {
    const p = this.px, cx = (x - this.x0) * p, cz = (z - this.z0) * p, R = r * p, i0 = Math.max(0, Math.floor(cx - R)), i1 = Math.min(this.w - 1, Math.ceil(cx + R)), j0 = Math.max(0, Math.floor(cz - R)), j1 = Math.min(this.h - 1, Math.ceil(cz + R));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = ((i - cx) ** 2 + (j - cz) ** 2) / (R * R); if (d >= 1) continue; const f = (1 - d) ** 2 / (1 + d * 5) * k, o = (j * this.w + i) * 3; this.acc[o] += f * c[0]; this.acc[o + 1] += f * c[1]; this.acc[o + 2] += f * c[2]; }
    this.dirty = true;
  }
  bake() { const a = this.acc, d = this.data; for (let i = 0, j = 0; i < a.length; i += 3, j += 4) { d[j] = 255 * (1 - Math.exp(-a[i])); d[j + 1] = 255 * (1 - Math.exp(-a[i + 1])); d[j + 2] = 255 * (1 - Math.exp(-a[i + 2])); d[j + 3] = 255; } this.dirty = false; return d; }
  at(x, z) { const i = Math.round((x - this.x0) * this.px), j = Math.round((z - this.z0) * this.px); if (i < 0 || j < 0 || i >= this.w || j >= this.h) return [0, 0, 0]; const o = (j * this.w + i) * 3; return [0, 1, 2].map(k => 1 - Math.exp(-this.acc[o + k])); }
}
export const WARM = [1, .53, .18], LIME = [.62, .95, .16];
