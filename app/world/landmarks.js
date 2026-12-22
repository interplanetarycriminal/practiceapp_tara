/* One landmark per week: the week's idea made physical in folded card. Each draws in its own plot: x across, z towards
   the viewer, y up, origin at the middle of the plot. b = solid paper, g = beams of light (added on top of the scene),
   lit(strength, fn) = things that glow with the week's progress. Nothing here knows about three.js. */
import { C, mix, band, arc, rect } from './paper.js';

const TAU = 6.28319;
const ngon = (x, y, r, n, t = 0, ry = r) => Array.from({ length: n }, (_, i) => [x + Math.cos(t + i / n * TAU) * r, y + Math.sin(t + i / n * TAU) * ry]);
const beam = (g, p, a, b, c0, c1) => { g.tri(p, a, b, c0); };

const L = [];

/* 0 · Tensors and rays: 27 crates, one layer slid out like a drawer; a lamp firing one ray at each pixel of a screen */
L[0] = (b, g, lit) => {
  const s = 1.08, col = ['#6d9fe0', C.butter, '#ee8f78'];
  b.with({ x: -3, z: -.3, ry: .32 }, () => {
    b.box(0, 0, 0, 4, .2, 3.9, C.board); for (const x of [-1.5, 0, 1.5]) b.box(x, .2, 0, .5, .12, 3.7, C.kraft);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) {
      const out = y === 1 ? .62 : 0; if (y === 2 && x === 2 && z === 2) continue;
      const cx = (x - 1) * (s + .07), cz = (z - 1) * (s + .07) + out, cy = .32 + y * (s + .05);
      b.box(cx, cy, cz, s, s, s, mix(col[y], C.board, (x + z) % 2 ? .16 : 0), { bev: .07 });
      if (z === 2) b.quad([cx - .3, cy + .34, cz + s / 2 + .01], [cx + .3, cy + .34, cz + s / 2 + .01], [cx + .3, cy + .74, cz + s / 2 + .01], [cx - .3, cy + .74, cz + s / 2 + .01], mix(col[y], C.ink, .35));
    }
    // the missing crate, on its way: a gantry hook
    b.rod([-2.2, 0, -1.9], [-2.2, 5.3, -1.9], .09, C.ink); b.rod([-2.2, 5.2, -1.9], [2.2, 5.2, 1.4], .1, C.ink); b.rod([2.2, 0, 1.4], [2.2, 5.3, 1.4], .09, C.ink);
    b.rod([1.2, 5.2, .65], [1.2, 4.5, .65], .035, C.cream); b.with({ x: 1.2, y: 3.9, z: .65, ry: .5 }, () => lit(-.45, () => b.box(0, -.5, 0, s, s, s, col[2], { bev: .07, bottom: 1 })));
  });
  for (let i = 0; i < 5; i++) b.box(-1.4 + i * .82, 0, 2.3, .62, .62, .62, col[i % 3], { bev: .05 }); // the same crates, laid out in a line
  b.with({ x: 4.2, z: -1.1, ry: -.42 }, () => {
    b.box(0, 0, -.1, 3.7, .14, .9, C.board); b.box(0, .14, -.12, 3.4, 3.5, .16, C.cream);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const hit = [0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0][(4 - j) * 5 + i], x = -1.24 + i * .62, y = .55 + j * .62; const f = () => b.pane(x, y, -.02, .54, .54, hit ? C.orange : C.night2); hit ? lit(-1, f) : f(); }
  });
  const o = [.9, 1.9, 1.3]; b.rod([.9, 1.7, 1.3], [.4, 0, 1.7], .05, C.ink); b.rod([.9, 1.7, 1.3], [1.3, 0, 1.8], .05, C.ink); b.rod([.9, 1.7, 1.3], [.8, 0, .8], .05, C.ink);
  b.with({ x: .9, y: 1.9, z: 1.3, ry: .75, rx: -.05 }, () => { b.box(-.1, -.28, 0, .6, .56, .56, C.red, { bottom: 1 }); lit(1, () => b.drum(.3, -.2, 0, 6, .2, .2, .4, C.butter)); });
  for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) { const u = -1.24 + (i * 2 + 1) * .62, y = .8 + j * .62, X = 4.2 + u * Math.cos(-.42), Z = -1.1 - u * Math.sin(-.42); g.tri(o, [X - .16, y - .16, Z + .1], [X + .16, y + .16, Z + .1], '#c08a34'); }
};

/* 1 · Foundations: a valley cut from nine cards with a ball rolling to the bottom; a little window sliding over tiles */
L[1] = (b, g, lit) => {
  const f = (x, z) => .5 + .17 * (x + 2.4 + z * .25) ** 2 * (x > -2.4 ? .95 : .85) + (z < 0 ? -z * .32 : 0) + .16 * Math.sin(x * 2.2 + z);
  const n = 8; for (let k = 0; k < n; k++) { const z = 2.4 - k * .68, p = [[1.6, 0], [-6.4, 0]]; for (let i = 0; i <= 16; i++) { const x = -6.4 + i * .5; p.push([x, Math.min(4.7, f(x, z))]); } b.with({ z }, () => b.card(p, .5, mix(mix(C.orange, C.butter, k / 7), C.dusk, .12 + (k % 2) * .06), { edge: C.cream, noBack: 1 })); }
  const zb = 1.72, at = x => [x, f(x, zb) + .38, zb - .25]; // where the ball has been, and is
  [-5.6, -5, -4.35].forEach((x, i) => { const p = at(x); b.ball(p[0], p[1] - .1, p[2], .16 + i * .05, mix(C.red, C.cream, .45 - i * .12), 6, 4); });
  const p = at(-3.75); lit(-.45, () => b.ball(p[0], p[1] + .12, p[2], .5, C.red, 8, 6, { alt: mix(C.red, C.cream, .35) }));
  b.rod([-2.4, f(-2.4, 1.72), 1.5], [-2.4, 2.5, 1.5], .04, C.ink); b.with({ x: -2.4, y: 1.95, z: 1.5 }, () => lit(-.6, () => b.card([[0, 0], [.85, .27], [0, .55]], .04, C.mint)));
  b.with({ x: 4.3, z: -.3, ry: -.12 }, () => { // the tiled wall
    b.box(0, 0, -.2, 4.7, .3, 1, C.board); b.box(0, .3, -.25, 4.5, 4.3, .22, C.night2, { edge: C.cream });
    const face = ['.####.', '#....#', '#.##.#', '#....#', '#.##.#', '.####.'];
    for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const on = face[j][i] === '#'; b.box(-1.75 + i * .7, .5 + (5 - j) * .69, -.08, .6, .58, on ? .3 : .16, on ? C.sky : mix(C.dusk, C.sky, .22), { bev: .04 }); }
    for (const y of [4.75, .22]) b.rod([-2.5, y, .22], [2.5, y, .22], .06, C.ink);
    lit(1, () => { const x0 = -.36, y0 = 1.83, W = 2.14; for (const [x, y, w, h] of [[x0, y0, W, .17], [x0, y0 + W - .17, W, .17], [x0, y0, .17, W], [x0 + W - .17, y0, .17, W]]) b.box(x + w / 2, y, .3, w, h, .16, C.butter, { bottom: 1 }); });
    b.rod([.71, 3.97, .28], [.71, 4.75, .22], .05, C.butter); b.box(.71, 4.62, .22, .5, .26, .22, C.butter);
  });
};

const tower = (b, lit, open) => {
  const F = 12, fh = .64, y0 = .5, w = 1.5;
  b.sheet(ngon(0, 0, 3.1, 8, .39, 2.3), 0, .25, C.stone); b.sheet(ngon(0, 0, 2.7, 8, .39, 2), .25, .5, mix(C.stone, C.cream, .4));
  for (let k = 0; k < F; k++) {
    const y = y0 + k * fh, wall = mix('#8fb2e6', C.lav, k / F), hot = mix(C.peach, C.pink, k / F);
    b.box(0, y, -.9, 4, fh - .1, .3, mix(wall, C.night2, .35));                             // back wall
    b.box(-1.28, y, 0, w, fh - .1, 1.7, wall, { bev: .03 });                                 // the attention side
    for (let i = 0; i < 3; i++) lit(.8, () => b.pane(-1.72 + i * .44, y + .14, .862, .2, .26, C.night2));
    if (!open) { b.box(1.28, y, 0, w, fh - .1, 1.7, hot, { bev: .03 }); lit(.6, () => b.pane(1.28, y + .16, .862, .9, .2, C.night2)); } // the MLP side
    if (open) { b.box(-1.12, y + fh - .1, 0, 2.1, .1, 2.1, C.cream, { bev: .03, bottom: 1 }); b.box(1.15, y + fh - .1, -.55, 2.3, .1, .95, C.cream, { bev: .03, bottom: 1 }); lit(.55, () => b.pane(1.1, y + .02, -.74, 1.9, fh - .16, '#4a3a5c')); } else b.box(0, y + fh - .1, 0, 4.3, .1, 2.1, C.cream, { bev: .03, bottom: 1 });
  }
  return y0 + F * fh;
};

/* 2 · Build a transformer: twelve floors, and one shaft of light that every floor writes to and nothing blocks */
L[2] = (b, g, lit) => {
  const top = tower(b, lit, false);
  lit(1, () => { b.box(0, .5, .85, .5, top + .5, .5, C.butter, { bev: .1 }); });
  b.box(0, top, 0, 2.6, .3, 1.7, C.sky); b.box(0, top + .3, -.1, 1.7, .26, 1.1, C.cream);
  for (const [w, c] of [[.95, '#3e2a12'], [.6, '#4a3216'], [.36, '#4a361a']]) g.quad([-w * 1.5, .5, 1.12], [w * 1.5, .5, 1.12], [w * .5, top + 2.6, 1.12], [-w * .5, top + 2.6, 1.12], c);
  // tokens queueing up to go in, both sides
  for (let i = 0; i < 4; i++) { const c = [C.pink, C.mint, C.butter, C.sky][i]; b.with({ x: -1.35 + i * .9, z: 2.25, ry: (i - 1.5) * .1 }, () => { b.box(0, 0, 0, .66, .8, .4, c, { bev: .06 }); b.pane(0, .3, .21, .36, .12, C.ink); }); }
};

/* 3 · Open it up: the same tower with its wall swung open like a door, and strings running between floors */
L[3] = (b, g, lit) => {
  const top = tower(b, lit, true), F = i => .5 + i * .64;
  lit(1, () => b.box(-.15, .5, .55, .34, top - .2, .34, C.butter, { bev: .08 }));
  b.with({ x: 2.4, y: .5, z: .1, ry: -.35 }, () => { const h = top - .55; b.box(1.05, 0, 0, 2, h, .16, C.peach, { bev: .04, edge: C.cream }); for (let k = 0; k < 11; k++) b.box(1.05, .3 + k * .64, .1, 1.5, .2, .06, mix(C.peach, C.ink, .4), { bev: .02 }); });
  for (let k = 0; k < 12; k++) for (let i = 0; i < 3; i++) lit(-.35, () => b.ball(.5 + i * .62, F(k) + .24, -.02, .16, [C.pink, C.butter, C.mint][(k * 2 + i) % 3], 5, 4));
  [[0, 5, 0, C.pink], [1, 5, 2, C.mint], [4, 9, 1, C.butter], [5, 10, 2, C.pink], [2, 8, 0, C.sky], [8, 11, 2, C.mint]].forEach(([p, q, i, c], k) => { // who looked at whom
    const a = F(p) + .24, e = F(q) + .24, out = .9 + (q - p) * .13, pts = []; for (let t = 0; t <= 10; t++) { const u = t / 10; pts.push([.5 + i * .62 + Math.sin(u * Math.PI) * .5 * (i - .6), a + (e - a) * u, .12 + Math.sin(u * Math.PI) * out]); } lit(-1.1, () => b.string(pts, .075, c, 4)); });
  b.box(0, top, -.1, 2.6, .3, 1.7, C.sky);
  b.with({ x: -3.6, y: 0, z: 1.5, ry: .35, rz: .3 }, () => { // a magnifier leaning on the wall
    b.rod([0, 0, 0], [0, 1.5, 0], .16, C.board, 6); b.with({ y: 2.6 }, () => { b.card(band(arc(0, 0, 1, 0, TAU, 20), .26), .2, C.butter, { edge: C.cream }); lit(-.25, () => b.card(ngon(0, 0, .88, 14), .03, C.sky, { z: -.08 })); });
  });
};

/* 4 · Find the circuit: two houses, the same in every way but one. Swap that room's light across and watch. */
L[4] = (b, g, lit) => {
  const house = (x, warm) => b.with({ x }, () => {
    const W = 4.4, D = 1.5, wall = C.cream; b.box(0, 0, -.1, W + .5, .22, D + .5, C.stone);
    b.box(0, .22, -D / 2, W, 4.3, .14, mix(wall, C.dusk, .3)); for (const s of [-1, 1]) b.box(s * W / 2, .22, 0, .16, 4.3, D, wall);
    for (let f = 0; f <= 3; f++) b.box(0, .22 + f * 1.4, 0, W, .1, D, C.board, { edge: C.cream, bottom: 1 });
    for (const s of [-.72, .72]) b.box(s, .3, -.1, .1, 4.2, D - .3, mix(wall, C.dusk, .15));
    for (let f = 0; f < 3; f++) for (let r = 0; r < 3; r++) { const key = f === 1 && r === 1, X = -1.44 + r * 1.44, Y = .34 + f * 1.4; lit(key ? 1 : (warm ? .62 : -.95), () => b.pane(X, Y, -D / 2 + .09, 1.3, 1.24, key ? C.butter : warm ? '#8a5a52' : '#4c78c8')); lit(key ? .8 : (warm ? .5 : -.8), () => b.sheet(rect(X - .66, -D / 2 + .1, 1.32, D - .12), Y - .01, Y, key ? C.butter : warm ? '#8a5a52' : '#4c78c8')); if (!key) b.box(X + (f - 1) * .2, Y, -.2, .42, .34 + .2 * ((f + r) % 2), .4, [C.pink, C.mint, C.sky][(f + r) % 3], { bev: .04 }); }
    for (const [p, q] of [[[-1.44, .95, .6], [0, 2.2, .6]], [[1.44, .95, .6], [0, 2.2, .6]], [[0, 2.2, .6], [-1.44, 3.7, .6]], [[0, 2.2, .6], [1.44, 3.7, .6]]]) lit(-.8, () => b.rod(p, q, .06, warm ? C.orange : C.sky, 4)); // the wires that matter
    b.roof(0, 4.5, -.12, W, D - .25, .62, warm ? C.red : '#5a86c8', .16); b.box(1.3, 4.7, -.4, .4, .9, .4, C.board);
    lit(1.1, () => b.box(0, 1.85, .5, .66, .66, .66, C.butter, { bev: .09, bottom: 1 }));
  });
  house(-3.05, true); house(3.05, false);
  const pts = []; for (let t = 0; t <= 12; t++) { const u = t / 12; pts.push([-3.05 + 6.1 * u, 2.2 + Math.sin(u * Math.PI) * 1.35, 1.05 + Math.sin(u * Math.PI) * .7]); }
  lit(1, () => { b.string(pts, .07, C.butter, 4); b.with({ x: 0, y: 3.55, z: 1.75, ry: .6, rx: .3 }, () => b.box(0, -.3, 0, .6, .6, .6, C.butter, { bev: .09, bottom: 1 })); });
};

/* 5 · Learn from reward: a garden of squares, each as tall as it is promising, and one way to the flag */
export const WALK = [[0, 4], [1, 4], [2, 4], [2, 3], [2, 2], [3, 2], [4, 2], [4, 1], [5, 1], [6, 1], [6, 0]];
const val = (i, j) => { const d = Math.abs(6 - i) + j; return d === 0 ? 1.05 : .95 * Math.pow(.84, d); };
export const cell = (i, j) => [-3.9 + i * 1.3, .3 + val(i, j) * 1.1, -2.6 + j * 1.3];
L[5] = (b, g, lit) => {
  b.box(0, 0, 0, 10, .3, 7.4, C.board, { edge: C.cream });
  const wall = { '1,2': 1, '1,1': 1, '3,3': 1, '4,3': 1, '5,3': 1, '3,0': 1 }, on = new Set(WALK.map(p => p.join()));
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) {
    const [x, y, z] = cell(i, j), v = val(i, j), pit = i === 5 && j === 4;
    if (wall[i + ',' + j]) { b.box(x, .3, z, 1.16, .8, 1.16, mix(C.green, C.night2, .3), { edge: C.mint }); b.ball(x, 1.16, z, .3, C.green, 6, 4); continue; }
    if (pit) { b.box(x, .3, z, 1.2, .06, 1.2, '#5a2c3c'); lit(-.5, () => b.sheet(ngon(x, z, .36, 7), .36, .4, C.red)); continue; }
    b.box(x, .3, z, 1.2, y - .3, 1.2, v > .5 ? mix(C.mint, C.butter, (v - .5) * 2) : mix('#4d7f9c', C.mint, v * 2), { bev: .06 });
    if (on.has(i + ',' + j)) lit(.7, () => b.sheet(ngon(x, z, .3, 7, i + j), y, y + .06, C.butter)); else { const a = j > 0 && (i + j) % 2 ? Math.PI / 2 : 0; b.with({ x, y: y + .02, z, ry: a }, () => b.sheet([[-.22, -.05], [.05, -.05], [.05, -.18], [.28, 0], [.05, .18], [.05, .05], [-.22, .05]], 0, .02, mix(C.night2, C.mint, .25))); }
  }
  const [x, y, z] = cell(6, 0); b.rod([x + .2, y, z - .1], [x + .2, y + 2.6, z - .1], .06, C.cream); b.with({ x: x + .2, y: y + 1.6, z: z - .1 }, () => lit(1, () => b.card([[0, 0], [-1.35, .1], [-1.05, .5], [-1.35, .92], [0, 1]], .06, C.butter)));
};
export const walker = b => { b.drum(0, 0, 0, 6, .3, .16, .62, C.red); b.ball(0, .86, 0, .27, C.cream, 7, 5); b.drum(0, 1.02, 0, 6, .3, .02, .34, C.orange); };

/* 6 · Policies and RLHF: it wants to fly off to wherever the applause is. The leash is how far it may drift. */
export const KITE_PIVOT = [-1.4, 3.1, 0];
L[6] = (b, g, lit) => {
  const [px, py] = KITE_PIVOT; b.sheet(ngon(px, 0, 3.3, 22, 0, 3), 0, .12, mix(C.green, C.night2, .2)); b.sheet(ngon(px, 0, 2.9, 22, 0, 2.6), .12, .2, mix(C.mint, C.green, .5));
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; lit(i % 2 ? .5 : 0, () => b.box(px + Math.cos(a) * 3.05, .1, Math.sin(a) * 2.75, .2, .5, .2, i % 2 ? C.butter : C.cream, { bev: .04 })); }
  b.drum(px, .2, 0, 8, .8, .7, .3, C.stone); b.drum(px, .5, 0, 6, .26, .2, 2.6, C.board, { alt: C.cream }); b.drum(px, 2.3, 0, 8, .42, .42, .16, C.red); b.drum(px, 3, 0, 8, .42, .3, .16, C.red);
  [[3.6, C.mint, 1], [4.9, C.pink, -1]].forEach(([x, c, s]) => b.with({ x, z: 2.1, ry: -.25 }, () => { // two answers, one preferred
    b.box(0, 0, -.1, .8, .14, .6, C.board); b.rod([0, 0, 0], [0, 1.2, 0], .06, C.ink); b.box(0, 1, 0, 1.1, 1.25, .12, c, { bottom: 1 });
    const pts = [[-.3, -.12], [-.12, -.3], [.32, .28], [.18, .4], [-.13, -.02], [-.2, .02]]; if (s > 0) lit(1, () => b.with({ y: 1.6, z: .08 }, () => b.card(pts, .03, C.butter))); else b.with({ y: 1.6, z: .08 }, () => b.card(rect(-.28, -.07, .56, .14), .03, C.ink)); }));
};
export const kite = (b, lit) => { // drawn around the post top; +x and up is where it pulls
  const X = 4.6, Y = 3.6; lit(.6, () => b.rod([0, 0, 0], [X - .3, Y - .3, .1], .05, C.cream, 3));
  b.with({ x: X, y: Y, z: .1, rz: -.6, s: 1.12 }, () => {
    const t = [0, 1.75, 0], l = [-1.45, .3, -.25], r = [1.45, .3, -.25], d = [0, -1.9, 0], m = [0, .35, .35];
    const f = (p, q, s, c) => { b.tri(p, q, s, c); b.tri(p, s, q, mix(c, C.ink, .25)); };
    lit(-.75, () => { f(t, l, m, C.red); f(t, m, r, C.orange); f(l, d, m, C.butter); f(m, d, r, C.peach); });
    b.rod(t, d, .05, C.cream); b.rod(l, r, .05, C.cream);
    for (const s of [-1, 1]) { b.with({ x: s * .42, y: .72, z: .3 }, () => { b.card(ngon(0, 0, .25, 9), .04, C.cream); b.card(ngon(s * .04 + .04, .02, .11, 7), .02, C.ink, { z: .02 }); }); }
    b.with({ y: .1, z: .34 }, () => b.card(band(arc(0, .12, .36, Math.PI * 1.15, Math.PI * 1.85, 7), .1), .02, C.ink));
    let p = d; for (let i = 1; i < 7; i++) { const q = [Math.sin(i * 1.1) * .42 + i * .06, -1.9 - i * .52, 0]; b.rod(p, q, .035, C.cream, 3); lit(-.35, () => { const c = [C.mint, C.pink, C.sky][i % 3]; f([q[0], q[1], .02], [q[0] - .42, q[1] + .2, .02], [q[0] - .42, q[1] - .2, .02], c); f([q[0], q[1], .02], [q[0] + .42, q[1] - .2, .02], [q[0] + .42, q[1] + .2, .02], c); }); p = q; }
  });
};

/* 7 · Design an eval: a drafting table with the plan of a test, a pencil taller than you, and the checklist */
L[7] = (b, g, lit) => {
  b.with({ x: -1.75, z: -.2 }, () => {
    for (const s of [-1, 1]) { b.rod([s * 2.1, 0, 1.4], [s * 1.9, 3.1, -.9], .1, C.board); b.rod([s * 2.1, 0, -1.5], [s * 1.9, 2.4, .1], .1, C.board); }
    b.with({ y: .75, z: 1.15, rx: -.62 }, () => {
      b.box(0, 0, -.12, 5.4, 4, .2, C.kraft, { bottom: 1, edge: C.cream }); b.box(0, .25, 0, 4.9, 3.5, .06, '#3d63b8', { edge: C.sky, bottom: 1 });
      const l = p => lit(-.8, () => { for (let i = 0; i < p.length - 1; i++) b.rod([...p[i], .1], [...p[i + 1], .1], .07, C.cream, 4); });
      for (let i = -2; i <= 2; i++) b.with({ z: .035 }, () => b.card(rect(i * .9 - .01, .35, .025, 3.3), 0, '#6f93dc', { noBack: 1 })); for (let i = 1; i < 4; i++) b.with({ z: .035 }, () => b.card(rect(-2.3, .1 + i * .9, 4.6, .025), 0, '#6f93dc', { noBack: 1 }));
      l([[-1.8, .7], [-1.8, 2.3], [-.9, 3.1], [0, 2.3], [0, .7], [-1.8, .7]]); l([[-1.15, .7], [-1.15, 1.6], [-.65, 1.6], [-.65, .7]]); l(arc(1.25, 2.4, .62, 0, TAU, 14)); l([[1.25, 2.4], [1.25, 2.9]]); l([[1.25, 2.4], [1.6, 2.2]]); l([[.5, 1.2], [2, 1.2]]); l([[.5, .8], [1.6, .8]]);
      b.rod([-2.6, -.05, .1], [2.6, -.05, .1], .07, C.board);
    });
    b.with({ x: 2.5, z: 1.3, rz: .34, ry: -.3 }, () => { b.drum(0, .55, 0, 6, .2, .2, 3.6, C.butter, { alt: C.orange }); b.drum(0, 4.15, 0, 6, .21, .21, .3, C.stone); b.drum(0, 4.45, 0, 6, .2, .17, .35, C.pink); b.with({ y: .55, rx: Math.PI }, () => b.drum(0, 0, 0, 6, .2, .02, .55, C.cream)); });
  });
  b.with({ x: 3.15, z: -.2, ry: -.16 }, () => {
    b.box(0, 0, -.1, 3.1, .2, 1, C.board); b.box(0, .2, 0, 3, 4.7, .2, C.kraft, { edge: C.cream }); b.box(0, .45, .12, 2.6, 4, .08, C.cream); b.box(0, 4.55, .16, 1.3, .5, .3, C.stone);
    for (let i = 0; i < 5; i++) { const y = 3.75 - i * .72; b.with({ x: -.85, y, z: .19 }, () => { b.card(band([[-.24, -.24], [.24, -.24], [.24, .24], [-.24, .24], [-.24, -.24]], .07), .02, C.ink, { noBack: 1 }); if (i < 4) lit(-.7, () => b.card([[-.2, .02], [-.1, .1], [0, -.06], [.3, .36], [.36, .28], [.02, -.24]], .03, C.green, { z: .04 })); }); b.box(.32, y - .07, .17, 1.3 - (i % 3) * .25, .13, .03, C.dusk, { bev: .01 }); }
  });
};

/* 8 · Run the eval: the same booth again and again, the same sitter, and a panel that says how it went */
L[8] = (b, g, lit) => {
  b.box(0, 0, 0, 12.3, .16, 3.6, C.stone, { edge: C.cream });
  const res = [C.mint, C.mint, C.red, C.mint, C.butter];
  for (let i = 0; i < 5; i++) b.with({ x: -4.84 + i * 2.42, y: .16, z: -.3 }, () => {
    const w = 2.1; b.box(0, 0, -.8, w, 2.5, .16, C.peach); for (const s of [-1, 1]) b.box(s * w / 2, 0, -.1, .14, 2.5, 1.5, mix(C.peach, C.red, .25));
    b.box(0, 2.5, -.2, w + .24, .14, 1.4, C.cream);
    for (let k = 0; k < 6; k++) { const x0 = -w / 2 - .05 + k * (w + .1) / 6, x1 = x0 + (w + .1) / 6; b.quad([x0, 2.3, .78], [x1, 2.3, .78], [x1, 2.6, .5], [x0, 2.6, .5], k % 2 ? C.cream : C.red); b.tri([x0, 2.3, .78], [(x0 + x1) / 2, 2.12, .8], [x1, 2.3, .78], k % 2 ? C.cream : C.red); }
    lit(.6, () => b.pane(0, .1, -.71, w - .16, 2.3, '#6a4a5c'));
    b.box(0, 0, .95, .8, .42, .6, C.board); b.box(0, .42, .95, .74, .62, .46, C.sky, { bottom: 1 }); b.box(0, 1.08, .95, .86, .62, .56, C.cream, { bottom: 1 }); lit(1, () => { b.pane(-.18, 1.3, 1.24, .14, .17, C.ink); b.pane(.18, 1.3, 1.24, .14, .17, C.ink); });
    b.rod([0, 2.6, -.2], [0, 3, -.2], .05, C.ink); lit(-1.1, () => b.box(0, 2.95, -.2, 1.15, .62, .16, res[i], { bottom: 1 })); b.with({ y: 3.26, z: -.1 }, () => { if (res[i] === C.red) { b.card(band([[-.16, -.16], [.16, .16]], .09), .02, C.ink); b.card(band([[-.16, .16], [.16, -.16]], .09), .02, C.ink); } else b.card([[-.22, .02], [-.12, .1], [-.02, -.04], [.22, .24], [.3, .16], [0, -.2]], .02, C.ink); });
  });
  
};

/* 9 · Agents and control: something capable at the door, and someone watching what it does with the handle */
L[9] = (b, g, lit) => {
  b.with({ x: -3.2, z: -.5 }, () => {
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) b.rod([x * 1.15, 0, z * 1.1], [x * .75, 4, z * .75], .11, C.board);
    for (const y of [1.2, 2.5]) { const k = 1.12 - y * .1; b.rod([-k, y, k], [k, y + 1.1, k * .92], .05, C.kraft); b.rod([k, y, k], [-k, y + 1.1, k * .92], .05, C.kraft); }
    b.box(0, 4, 0, 2.6, .2, 2.6, C.kraft, { edge: C.cream, bottom: 1 }); b.box(0, 4.2, 0, 1.9, 1.3, 1.9, C.red); lit(1, () => { b.pane(0, 4.55, .97, 1.5, .62, C.night2); b.quad([.97, 4.55, .7], [.97, 4.55, -.7], [.97, 5.17, -.7], [.97, 5.17, .7], C.night2); }); b.drum(0, 5.5, 0, 4, 1.75, .02, 1, mix(C.red, C.night2, .3));
    b.with({ x: 1.15, y: 4.45, z: 1.15, ry: .6, rz: -.6 }, () => { b.box(0, -.2, 0, .6, .5, .5, C.ink, { bottom: 1 }); lit(1.1, () => b.box(.32, -.16, 0, .08, .42, .42, C.butter)); });
  });
  b.box(2.3, 0, -1.4, 6, 3.4, .4, C.lav, { edge: C.cream }); for (let i = 0; i < 7; i++) b.box(-.4 + i * .9, 3.4, -1.4, .5, .4, .4, C.lav, { edge: C.cream });
  b.box(3.3, 0, -1.15, 2.1, 2.9, .16, C.cream); b.with({ x: 3.3, z: -1.06 }, () => { lit(1, () => b.pane(0, .05, .02, 1.6, 2.6, C.night2)); b.with({ x: -.8, z: .04, ry: -1 }, () => { b.box(.78, .05, 0, 1.56, 2.55, .12, C.teal, { edge: C.cream }); b.ball(1.3, 1.3, .12, .1, C.butter, 6, 4); }); });
  b.with({ x: 1.35, z: .75, ry: .5 }, () => { // the capable one
    for (const s of [-.25, .25]) b.box(s, 0, 0, .26, .4, .34, C.ink); b.box(0, .4, 0, 1, .95, .7, C.sky, { bottom: 1 }); b.box(0, 1.42, 0, .92, .72, .72, C.cream, { bottom: 1 }); lit(1, () => { b.pane(-.2, 1.68, .37, .17, .2, C.ink); b.pane(.2, 1.68, .37, .17, .2, C.ink); });
    b.rod([0, 2.14, 0], [0, 2.5, 0], .04, C.ink); lit(-1, () => b.ball(0, 2.56, 0, .13, C.red, 6, 4)); b.rod([.5, 1.15, 0], [1.05, 1.3, .1], .09, C.sky); b.rod([-.5, 1.15, 0], [-.7, .7, .15], .09, C.sky);
  });
  const o = [-1.75, 4.3, .8], R = 1.5, cx = 1.35, cz = .9; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, e = (i + 1) / 14 * TAU; g.tri(o, [cx + Math.cos(a) * R, .06, cz + Math.sin(a) * R * .8], [cx + Math.cos(e) * R, .06, cz + Math.sin(e) * R * .8], '#6b5526'); }
  lit(.45, () => b.sheet(ngon(cx, cz, R, 18, 0, R * .8), 0, .05, C.kraft));
};

/* 10 · Emergent misalignment: a sweet little statue, and the shadow it throws */
L[10] = (b, g, lit) => {
  b.box(.6, 0, -1.6, 8, .24, .9, C.board); lit(.62, () => b.box(.6, .24, -1.7, 7.6, 5.5, .2, C.cream, { edge: C.cream })); for (const s of [-1, 1]) b.box(.6 + s * 3.9, 0, -1.65, .3, 6.1, .4, C.lav);
  const S = '#2b1f45'; // the shadow: claws, horns, teeth
  b.with({ x: 1.7, y: .28, z: -1.5 }, () => {
    b.card([[-1.2, 0], [1.4, 0], [1.25, 1.5], [2.2, 2.2], [2.05, 2.6], [2.5, 2.85], [2.1, 3], [2.3, 3.4], [1.85, 3.15], [1.7, 3.5], [1.55, 2.95], [1, 2.45], [.95, 2.7], [1.15, 3.3], [.95, 4], [1.35, 4.9], [.6, 4.35], [.1, 4.45], [-.45, 4.35], [-1.2, 4.9], [-.8, 4], [-1, 3.3], [-.8, 2.7], [-.9, 2.45], [-1.5, 2.95], [-1.65, 3.5], [-1.85, 3.15], [-2.3, 3.35], [-2.1, 2.95], [-2.5, 2.75], [-2, 2.55], [-2.1, 2.15], [-1.15, 1.5]], .02, S, { noBack: 1 });
    lit(-1, () => { b.with({ z: .04 }, () => { b.card([[-.6, 3.75], [-.12, 3.55], [-.5, 3.5]], 0, C.red, { noBack: 1 }); b.card([[.78, 3.75], [.3, 3.55], [.68, 3.5]], 0, C.red, { noBack: 1 }); b.card([[-.5, 3.12], [-.3, 2.86], [-.12, 3.08], [.08, 2.82], [.28, 3.08], [.46, 2.86], [.68, 3.12]], 0, C.red, { noBack: 1 }); }); });
  });
  b.with({ x: -2.5, z: .75, ry: .22 }, () => {
    b.box(0, 0, 0, 1.9, .5, 1.6, C.stone); b.box(0, .5, 0, 1.5, .4, 1.25, mix(C.stone, C.cream, .5)); b.drum(0, .9, 0, 8, .62, .38, 1.15, C.mint); b.ball(0, 2.5, 0, .58, C.cream, 9, 7);
    for (const s of [-1, 1]) { b.ball(s * .42, 3, 0, .2, C.cream, 6, 4); b.pane(s * .2, 2.52, .57, .1, .16, C.ink); b.with({ x: s * .36, y: 2.38, z: .5 }, () => b.card(ngon(0, 0, .09, 6), .01, C.pink)); }
    b.with({ y: 2.42, z: .59 }, () => b.card(band(arc(0, .06, .17, Math.PI * 1.15, Math.PI * 1.85, 6), .06), .01, C.ink)); b.rod([.38, 1.7, 0], [1.05, 2.05, .2], .11, C.mint); b.rod([-.38, 1.7, 0], [-1.05, 2.05, .2], .11, C.mint);
    b.rod([1.05, 1.7, .2], [1.05, 2.6, .2], .035, C.green); for (let i = 0; i < 5; i++) b.ball(1.05 + Math.cos(i * 1.257) * .17, 2.68 + Math.sin(i * 1.257) * .17, .22, .12, C.pink, 5, 4); lit(.8, () => b.ball(1.05, 2.68, .3, .1, C.butter, 5, 4));
  });
  b.with({ x: -4.3, y: .3, z: 2, ry: -.5, rz: .5 }, () => { b.box(0, 0, 0, .7, .5, .6, C.ink, { bottom: 1 }); lit(1.1, () => b.box(.38, .04, 0, .08, .42, .5, C.butter)); }); b.box(-4.35, 0, 2, .5, .3, .5, C.ink);
  g.tri([-4, .5, 1.9], [-1.7, .4, -1.45], [-1.2, 5.3, -1.45], '#4a3c1c'); g.tri([-4, .5, 1.9], [-1.2, 5.3, -1.45], [4.2, 5, -1.45], '#4a3c1c'); g.tri([-4, .5, 1.9], [4.2, 5, -1.45], [4.4, .4, -1.45], '#4a3c1c');
};

/* 11 · Thoughts and personas: a bridge of thought-stones, one of them holding the anchor; a face sliding along an axis */
L[11] = (b, g, lit) => {
  const y = u => .55 + 2.5 * (1 - u * u); b.sheet(ngon(0, .9, 6.3, 22, 0, 1.5), 0, .06, '#31508f'); for (let i = 0; i < 3; i++) b.sheet(band([[-3 + i * 2, 1.2 + (i % 2) * .5], [-2 + i * 2, 1.1 + (i % 2) * .5], [-1 + i * 2, 1.2 + (i % 2) * .5]], .08), .06, .09, C.sky);
  for (let i = 0; i < 11; i++) { const u = (i - 5) / 5, key = i === 5, x = u * 6.4, slope = Math.atan(-5 * u / 6.4); b.with({ x, y: y(u), z: .8, rz: slope }, () => { const f = () => b.box(0, -.35, 0, 1.18, .62, 1.7, key ? C.butter : i % 2 ? C.lav : mix(C.lav, C.dusk, .3), { bev: .1, bottom: 1 }); key ? lit(.95, f) : f(); }); if (Math.abs(u) > .75) b.box(x, 0, .8, .9, y(u) - .3, 1.4, C.stone); }
  b.with({ y: 2.5, z: 1.75 }, () => { for (let k = 0; k < 3; k++) b.with({ y: -.15 - k * .26, ry: k % 2 ? 1.3 : 0 }, () => b.card(band(arc(0, 0, .13, 0, TAU, 8), .06), .05, C.stone)); lit(.35, () => b.with({ y: -1.65 }, () => { const e = { edge: C.cream }; b.card(rect(-.1, -.55, .2, 1.35), .14, C.butter, e); b.card(rect(-.42, .42, .84, .17), .14, C.butter, e); b.card(band(arc(0, 0, .72, Math.PI * 1.08, Math.PI * 1.92, 10), .2), .14, C.butter, e); b.card([[-.95, -.02], [-.5, -.1], [-.8, .32]], .14, C.butter, e); b.card([[.95, -.02], [.8, .32], [.5, -.1]], .14, C.butter, e); })); });
  b.rod([-6.9, 3.5, -1.4], [6.9, 3.5, -1.4], .08, C.cream); b.with({ x: 6.9, y: 3.5, z: -1.35 }, () => b.card([[0, -.32], [.6, 0], [0, .32]], .1, C.cream)); for (const x of [-5.4, -2.7, 0, 2.7, 5.4]) b.rod([x, 0, -1.5], [x, 4.4, -1.5], .08, C.board);
  for (let i = 0; i < 5; i++) { const u = i / 4, c = u < .5 ? mix(C.mint, C.butter, u * 2) : mix(C.butter, C.red, u * 2 - 1), m = 1 - 2 * u; b.with({ x: -5.4 + i * 2.7, y: 4.75, z: -1.3, ry: 0 }, () => {
    lit(-.42, () => b.card([[-.95, .85], [-.45, 1.12], [.45, 1.12], [.95, .85], [.98, 0], [.62, -.85], [0, -1.2], [-.62, -.85], [-.98, 0]], .16, c, { edge: C.cream }));
    b.with({ z: .02 }, () => { for (const s of [-1, 1]) { b.card([[s * .22, .3 - .14 * (m < 0 ? -m : 0)], [s * .66, .3 + .16 * (m < 0 ? -m : 0)], [s * .6, .06], [s * .28, .04]], .01, C.ink, { noBack: 1 }); } b.card(band([[-.5, -.46 + .24 * m], [-.25, -.46 - .06 * m], [0, -.46 - .14 * m], [.25, -.46 - .06 * m], [.5, -.46 + .24 * m]], .13), .01, C.ink, { noBack: 1 }); });
  }); }
};

/* 12 · Pick a question: the workshop with its doors open, bench lit, and the question on the roof */
L[12] = (b, g, lit) => {
  b.box(0, 0, 0, 7.4, .2, 4.2, C.board, { edge: C.cream }); b.box(0, .2, -1.7, 5.8, 3.1, .16, C.teal); for (const s of [-1, 1]) b.box(s * 2.9, .2, -.95, .16, 3.1, 1.6, C.teal);
  lit(.8, () => b.pane(0, .25, -1.6, 5.6, 2.95, '#6a4a52')); b.roof(0, 3.3, -1, 5.9, 1.5, .75, C.red, .24, .1); for (const s of [-1, 1]) b.with({ x: s * 2.9, y: .2, z: -.15, ry: s * -.75 + (s < 0 ? Math.PI : 0) }, () => b.box(.75, 0, 0, 1.5, 2.8, .1, mix(C.teal, C.cream, .35)));
  for (let i = 0; i < 7; i++) b.box(-2.1 + i * .62, 1.9 + (i % 3) * .12, -1.5, .16, .8 - (i % 2) * .2, .08, [C.ink, C.red, C.cream, C.orange, C.sky][i % 5]); b.box(-1.2, .2, -1.2, 1.6, 1.1, .5, C.kraft); b.box(1.5, .2, -1.2, 1.2, .8, .5, C.peach);
  b.box(0, 1.1, .75, 4, .16, 1.15, C.kraft, { edge: C.cream, bottom: 1 }); for (const s of [-1.75, 1.75]) b.box(s, .2, .75, .22, .9, .95, C.kraft); // the bench, out where the light is
  b.box(-1.3, 1.26, .7, .7, .55, .6, C.sky); b.drum(-.35, 1.26, .8, 6, .18, .18, .46, C.pink); b.rod([-.4, 1.7, .8], [-.55, 2.1, .8], .03, C.ink); b.rod([-.3, 1.7, .8], [-.2, 2.15, .75], .03, C.red); b.box(.45, 1.26, .8, .9, .05, .6, C.cream); lit(1.1, () => b.ball(1.45, 1.6, .7, .3, C.butter, 7, 5)); b.drum(1.45, 1.26, .7, 6, .2, .12, .12, C.ink);
  b.with({ x: 0, y: 4.35, z: -.8, s: 1.18 }, () => { b.rod([-.3, -.7, -.1], [-.3, .1, -.1], .06, C.ink); b.rod([.3, -.7, -.1], [.3, .1, -.1], .06, C.ink); lit(1.15, () => { b.card(ngon(0, .18, .24, 9), .22, C.butter, { edge: C.cream }); b.card(band([...arc(0, 1.72, .62, Math.PI * .98, -Math.PI * .22, 12), [.12, .95], [0, .56]], .34), .22, C.butter, { edge: C.cream }); }); });
};

/* 13 · Freeze the result: one crate, strapped, sealed with wax, and swung out over the quay */
L[13] = (b, g, lit) => {
  b.box(0, 0, .2, 7.6, .2, 3.8, C.stone, { edge: C.cream });
  b.with({ x: -2.7, z: -.6 }, () => { b.box(0, .2, 0, 1.8, .5, 1.8, C.ink); for (const [x, z] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) b.rod([x, .7, z], [x, 5.4, z], .08, C.orange); for (let i = 0; i < 5; i++) { b.rod([-.5, .7 + i * .94, .5], [.5, 1.64 + i * .94, .5], .05, C.orange); b.rod([.5, .7 + i * .94, .5], [.5, 1.64 + i * .94, -.5], .05, C.orange); }
    b.box(0, 5.4, 0, 1.4, .8, 1.4, C.red); lit(1, () => b.pane(.1, 5.6, .71, .9, .4, C.night2)); b.rod([-1.6, 6.3, 0], [5.6, 6.3, 0], .1, C.orange); b.rod([0, 7.2, 0], [5.4, 6.35, 0], .04, C.ink, 3); b.rod([0, 7.2, 0], [-1.5, 6.35, 0], .04, C.ink, 3); b.rod([0, 6.2, 0], [0, 7.2, 0], .08, C.orange); b.box(-1.5, 5.8, 0, .7, .7, .8, C.stone, { bottom: 1 }); });
  b.rod([1.6, 6.3, -.6], [1.6, 4.5, -.3], .04, C.cream, 3); b.with({ x: 1.6, y: 1.35, z: -.1, ry: .3 }, () => {
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) b.rod([0, 3.15, 0], [x, 2.4, z], .03, C.cream, 3); b.box(0, 0, 0, 2.6, 2.4, 2.4, C.kraft, { bev: .1, bottom: 1 });
    lit(.9, () => { for (const y of [.78, 1.56]) b.pane(0, y, 1.206, 2.34, .07, C.board); }); b.box(0, -.03, 0, .42, 2.48, 2.48, C.sky, { bottom: 1 }); b.box(0, 1, 0, 2.68, .4, 2.48, C.sky, { bottom: 1 });
    lit(-.55, () => b.with({ y: 1.2, z: 1.3 }, () => { b.card(ngon(0, 0, .56, 13), .1, C.red, { edge: mix(C.red, C.cream, .3) }); b.card(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .15 : .36, a = i / 10 * TAU + Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; }), .02, mix(C.red, C.cream, .6), { z: .03 }); }));
  });
  b.box(3.3, .2, 1.2, .8, .7, .8, C.peach); b.box(3.2, .9, 1.2, .6, .5, .6, C.mint); b.box(-.6, .2, 1.4, .8, .6, .7, C.butter);
};

/* 14 · Tell people: a lighthouse at the end of the path, sweeping the sea nobody has mapped */
export const LAMP_ROOM = [0, 9.15, 0];
L[14] = (b, g, lit) => {
  b.sheet(ngon(0, 0, 3.1, 11, .2, 2.8), 0, .5, C.stone); b.sheet(ngon(.1, 0, 2.5, 9, .5, 2.2), .5, 1, mix(C.stone, C.dusk, .2)); const N = 6, r = i => 1.55 - i * .12;
  for (let i = 0; i < N; i++) b.drum(0, 1 + i * 1.2, 0, 8, r(i), r(i + 1), 1.2, i % 2 ? C.red : C.cream, { alt: i % 2 ? mix(C.red, C.ink, .12) : mix(C.cream, C.dusk, .12) });
  for (const [y, i] of [[2.6, 1], [5, 3], [7, 4]]) lit(1, () => b.pane(0, y, r(i) * .93, .34, .5, C.night2)); b.box(0, 1, 1.42, .7, 1.1, .2, C.board); b.drum(0, 8.2, 0, 8, 1.2, 1.2, .18, C.ink, { bottom: 1 }); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, e = (i + 1.5) / 8 * TAU; b.rod([Math.cos(a) * 1.12, 8.38, Math.sin(a) * 1.12], [Math.cos(a) * 1.12, 8.78, Math.sin(a) * 1.12], .035, C.cream, 3); b.rod([Math.cos(a) * 1.12, 8.78, Math.sin(a) * 1.12], [Math.cos(e) * 1.12, 8.78, Math.sin(e) * 1.12], .035, C.cream, 3); }
  lit(1.25, () => b.drum(0, 8.38, 0, 8, .66, .66, 1.3, C.butter)); b.drum(0, 9.68, 0, 8, .98, .05, .95, C.red, { bottom: 1 }); b.ball(0, 10.7, 0, .14, C.butter, 6, 4);
  b.house(2.5, .5, .5, 1.5, 1.1, 1.2, .7, C.cream, C.teal); lit(1, () => b.pane(2.3, .85, 1.11, .32, .4, C.night2));
};

export const landmarks = L;
/* a plain signpost, for weeks this file does not know yet */
export const fallback = (b, g, lit) => { b.rod([0, 0, 0], [0, 3, 0], .12, C.board); lit(.6, () => b.box(0, 2, 0, 2, 1, .2, C.cream, { bottom: 1 })); };
