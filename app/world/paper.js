/* A tiny cut-paper geometry kit. Pure JS: it only fills arrays, so the WebGL city and the flat fallback share it.
   Every vertex carries: position, normal, colour (sRGB bytes), height above its own ground (for lamplight), and an
   "ember": how strongly it glows and which light switch it listens to. Ember strength > 0 glows warm butter,
   < 0 glows in its own colour. */

const parsed = new Map();
export function rgb(c) { if (typeof c !== 'string') return c; let v = parsed.get(c); if (!v) { const n = parseInt(c.slice(1), 16); parsed.set(c, v = [n >> 16 & 255, n >> 8 & 255, n & 255]); } return v; }
export function mix(a, b, t) { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export const C = { night: '#1c2140', night2: '#2b3163', dusk: '#454a86', paper: '#f7f0e1', cream: '#fbf6ea', kraft: '#cfae82', board: '#a98760', pink: '#f3b3c3', peach: '#f8c8a0', orange: '#f2995a', butter: '#f7e3a0', mint: '#b9e3cc', green: '#7db58a', sky: '#a9c9ef', lav: '#c8b8ea', ink: '#2a2934', red: '#e8747c', teal: '#7cc6c0', stone: '#b9b6c9', signal: '#b1de38' };

export function earcut(p) { // indices for a simple polygon [[x,y]...]
  const n = p.length; if (n === 3) return [0, 1, 2];
  let a = 0; for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; }
  const idx = [...Array(n).keys()]; if (a < 0) idx.reverse();
  const out = [], X = (o, b, c) => (p[b][0] - p[o][0]) * (p[c][1] - p[o][1]) - (p[b][1] - p[o][1]) * (p[c][0] - p[o][0]);
  let guard = 0, i = 0;
  while (idx.length > 3 && guard < idx.length * 2) {
    const m = idx.length, u = idx[(i + m - 1) % m], v = idx[i % m], w = idx[(i + 1) % m]; let ear = X(u, v, w) > 1e-9;
    if (ear) for (const k of idx) { if (k === u || k === v || k === w) continue; if (X(u, v, k) >= 0 && X(v, w, k) >= 0 && X(w, u, k) >= 0) { ear = false; break; } }
    if (ear) { out.push(u, v, w); idx.splice(i % m, 1); guard = 0; i = (i + 1) % idx.length; } else { i = (i + 1) % m; guard++; }
  }
  if (idx.length === 3) out.push(...idx);
  return out;
}
export function band(pts, w, closed) { // a stroke as a polygon
  const L = [], R = [], n = pts.length;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * w / 2, ny = (b[0] - a[0]) / d * w / 2; L.push([pts[i][0] + nx, pts[i][1] + ny]); R.push([pts[i][0] - nx, pts[i][1] - ny]); }
  return L.concat(R.reverse());
}
export function arc(cx, cy, r, a0, a1, n = 12, ry = r) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry]); } return o; }
export const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export class Paper {
  constructor(cap = 6000) { this.n = 0; this.cap = cap; this.pos = new Float32Array(cap * 9); this.nor = new Int8Array(cap * 12); this.col = new Uint8Array(cap * 12); this.ext = new Float32Array(cap * 9); this.m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; this.gy = 0; this.es = 0; this.ei = 0; this.seed = 1; this.layer = 0; this.lay = []; }
  grow() { this.cap *= 2; for (const k of ['pos', 'nor', 'col', 'ext']) { const a = this[k], b = new a.constructor(a.length * 2); b.set(a); this[k] = b; } }
  tri(a, b, c, col) {
    if (this.n >= this.cap) this.grow();
    const m = this.m, n = this.n++, P = this.pos, q = n * 9; let k = q;
    for (const v of [a, b, c]) { P[k++] = m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + m[3]; P[k++] = m[4] * v[0] + m[5] * v[1] + m[6] * v[2] + m[7]; P[k++] = m[8] * v[0] + m[9] * v[1] + m[10] * v[2] + m[11]; }
    const ux = P[q + 3] - P[q], uy = P[q + 4] - P[q + 1], uz = P[q + 5] - P[q + 2], vx = P[q + 6] - P[q], vy = P[q + 7] - P[q + 1], vz = P[q + 8] - P[q + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx = nx / l * 127; ny = ny / l * 127; nz = nz / l * 127;
    const r = rgb(col), o = n * 12, e = n * 9;
    for (let i = 0; i < 3; i++) { const j = o + i * 4; this.nor[j] = nx; this.nor[j + 1] = ny; this.nor[j + 2] = nz; this.col[j] = r[0]; this.col[j + 1] = r[1]; this.col[j + 2] = r[2]; this.col[j + 3] = 255; this.ext[e + i * 3] = P[q + i * 3 + 1] - this.gy; this.ext[e + i * 3 + 1] = this.es; this.ext[e + i * 3 + 2] = this.ei; }
    this.lay[n] = this.layer;
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  with(t, fn) { // t: {x,y,z,ry,rx,rz,s}; order: scale, rz, rx, ry, move
    const o = this.m, s = t.s ?? 1, cy = Math.cos(t.ry || 0), sy = Math.sin(t.ry || 0), cx = Math.cos(t.rx || 0), sx = Math.sin(t.rx || 0), cz = Math.cos(t.rz || 0), sz = Math.sin(t.rz || 0);
    const r = [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx].map(v => v * s), p = [t.x || 0, t.y || 0, t.z || 0], m = [];
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[i * 4 + j] = o[i * 4] * r[j] + o[i * 4 + 1] * r[3 + j] + o[i * 4 + 2] * r[6 + j]; m[i * 4 + 3] = o[i * 4] * p[0] + o[i * 4 + 1] * p[1] + o[i * 4 + 2] * p[2] + o[i * 4 + 3]; }
    this.m = m; fn(this); this.m = o;
  }
  ember(s, i, fn) { const a = this.es, b = this.ei; this.es = s; this.ei = i; fn(this); this.es = a; this.ei = b; }
  /* a folded card box: base at y, centred on x,z. The cut edges catch the light. */
  box(x, y, z, w, h, d, col, o = {}) {
    const e = Math.min(o.bev ?? .05, w / 3, h / 3, d / 3), X = w / 2, Z = d / 2, x0 = x - X, x1 = x + X, z0 = z - Z, z1 = z + Z, y1 = y + h, E = o.edge || mix(col, '#fff6e4', .5), T = o.top || col;
    this.quad([x0 + e, y, z1], [x1 - e, y, z1], [x1 - e, y1 - e, z1], [x0 + e, y1 - e, z1], o.front || col); this.quad([x1 - e, y, z0], [x0 + e, y, z0], [x0 + e, y1 - e, z0], [x1 - e, y1 - e, z0], col);
    this.quad([x1, y, z1 - e], [x1, y, z0 + e], [x1, y1 - e, z0 + e], [x1, y1 - e, z1 - e], col); this.quad([x0, y, z0 + e], [x0, y, z1 - e], [x0, y1 - e, z1 - e], [x0, y1 - e, z0 + e], col);
    this.quad([x0 + e, y1, z1 - e], [x1 - e, y1, z1 - e], [x1 - e, y1, z0 + e], [x0 + e, y1, z0 + e], T);
    this.quad([x0 + e, y1 - e, z1], [x1 - e, y1 - e, z1], [x1 - e, y1, z1 - e], [x0 + e, y1, z1 - e], E); this.quad([x1, y1 - e, z1 - e], [x1, y1 - e, z0 + e], [x1 - e, y1, z0 + e], [x1 - e, y1, z1 - e], E);
    this.quad([x0, y1 - e, z0 + e], [x0, y1 - e, z1 - e], [x0 + e, y1, z1 - e], [x0 + e, y1, z0 + e], E); this.quad([x1 - e, y1 - e, z0], [x0 + e, y1 - e, z0], [x0 + e, y1, z0 + e], [x1 - e, y1, z0 + e], E);
    this.quad([x0, y, z1 - e], [x0 + e, y, z1], [x0 + e, y1 - e, z1], [x0, y1 - e, z1 - e], E); this.quad([x1 - e, y, z1], [x1, y, z1 - e], [x1, y1 - e, z1 - e], [x1 - e, y1 - e, z1], E);
    this.tri([x0, y1 - e, z1 - e], [x0 + e, y1 - e, z1], [x0 + e, y1, z1 - e], E); this.tri([x1 - e, y1 - e, z1], [x1, y1 - e, z1 - e], [x1 - e, y1, z1 - e], E);
    if (o.bottom) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], col);
  }
  /* a card cut-out standing in the xy plane, front face at z=0 looking +z, thickness t behind it */
  card(pts, t, col, o = {}) {
    let a = 0; const n = pts.length; for (let i = 0; i < n; i++) { const q = pts[(i + 1) % n]; a += pts[i][0] * q[1] - q[0] * pts[i][1]; } if (a < 0) pts = pts.slice().reverse();
    const I = earcut(pts), E = o.edge || mix(col, '#fff6e4', .55), z = o.z || 0;
    for (let i = 0; i < I.length; i += 3) this.tri([...pts[I[i]], z], [...pts[I[i + 1]], z], [...pts[I[i + 2]], z], col);
    if (!o.noBack) for (let i = 0; i < I.length; i += 3) this.tri([...pts[I[i]], z - t], [...pts[I[i + 2]], z - t], [...pts[I[i + 1]], z - t], o.back || col);
    if (t) for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; this.quad([p[0], p[1], z], [p[0], p[1], z - t], [q[0], q[1], z - t], [q[0], q[1], z], E); }
  }
  /* a sheet lying flat: outline in [x,z], from y0 up to y1 */
  sheet(pts, y0, y1, col, o = {}) {
    let a = 0; const n = pts.length; for (let i = 0; i < n; i++) { const q = pts[(i + 1) % n]; a += pts[i][0] * q[1] - q[0] * pts[i][1]; } if (a > 0) pts = pts.slice().reverse();
    const I = earcut(pts.map(p => [p[0], -p[1]])), E = o.edge || mix(col, '#fff6e4', .5);
    for (let i = 0; i < I.length; i += 3) { const p = pts[I[i]], q = pts[I[i + 1]], r = pts[I[i + 2]]; this.tri([p[0], y1, p[1]], [q[0], y1, q[1]], [r[0], y1, r[1]], col); }
    if (y1 > y0) for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], E); }
  }
  /* round things: n sides, radius r0 at the bottom, r1 at the top */
  drum(x, y, z, n, r0, r1, h, col, o = {}) {
    const E = o.top || mix(col, '#fff6e4', .3), a0 = o.turn ?? Math.PI / n;
    for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.28319, b = a0 + (i + 1) / n * 6.28319, p = [x + Math.cos(b) * r0, y, z + Math.sin(b) * r0], q = [x + Math.cos(a) * r0, y, z + Math.sin(a) * r0], r = [x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1], s = [x + Math.cos(b) * r1, y + h, z + Math.sin(b) * r1], c = o.alt && i % 2 ? o.alt : col; if (r1 > .001) { this.quad(p, q, r, s, c); this.tri(s, r, [x, y + h, z], E); } else this.tri(p, q, [x, y + h, z], c); if (o.bottom) this.tri(q, p, [x, y, z], col); }
  }
  ball(x, y, z, r, col, n = 7, m = 5, o = {}) {
    const p = (i, j) => { const a = i / n * 6.28319, b = -Math.PI / 2 + j / m * Math.PI; return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(b) * r * (o.sy || 1), z + Math.sin(a) * Math.cos(b) * r]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1), k = o.alt && i % 2 ? o.alt : col; if (j > 0) this.tri(b, a, c, k); if (j < m - 1) this.tri(a, d, c, k); }
  }
  rod(p, q, r, col, n = 4) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, u = d.map(v => v / l), h = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let s = c(u, h); const sl = Math.hypot(...s); s = s.map(v => v / sl); const t = c(u, s), at = (o, i) => { const a = (i + .5) / n * 6.28319, x = Math.cos(a) * r, y = Math.sin(a) * r; return [o[0] + s[0] * x + t[0] * y, o[1] + s[1] * x + t[1] * y, o[2] + s[2] * x + t[2] * y]; };
    for (let i = 0; i < n; i++) this.quad(at(p, i), at(q, i), at(q, i + 1), at(p, i + 1), col);
  }
  string(pts, r, col, n = 3) { for (let i = 0; i < pts.length - 1; i++) this.rod(pts[i], pts[i + 1], r, col, n); }
  /* a pitched roof made of one folded sheet: ridge along x, over a w x d box whose walls end at y */
  roof(x, y, z, w, d, rh, col, over = .14, t = .07) {
    const X = w / 2 + over, Z = d / 2 + over, dy = rh * over / (d / 2), y0 = y - dy, E = mix(col, '#fff6e4', .55), top = y + rh;
    const a = [x - X, y0, z + Z], b = [x + X, y0, z + Z], c = [x + X, top, z], e = [x - X, top, z], f = [x + X, y0, z - Z], g = [x - X, y0, z - Z], up = p => [p[0], p[1] + t, p[2]];
    this.quad(up(a), up(b), up(c), up(e), col); this.quad(up(f), up(g), up(e), up(c), col);
    this.quad(a, b, up(b), up(a), E); this.quad(b, c, up(c), up(b), E); this.quad(c, f, up(f), up(c), E); this.quad(e, a, up(a), up(e), E); this.quad(g, e, up(e), up(g), E); this.quad(f, g, up(g), up(f), E); this.quad(b, a, e, c, col);
  }
  house(x, y, z, w, h, d, rh, wall, roof, o = {}) {
    this.box(x, y, z, w, h, d, wall, { bev: .03 });
    const X = w / 2, Z = d / 2; this.tri([x + X, y + h, z + Z], [x + X, y + h, z - Z], [x + X, y + h + rh, z], wall); this.tri([x - X, y + h, z - Z], [x - X, y + h, z + Z], [x - X, y + h + rh, z], wall);
    this.roof(x, y + h, z, w, d, rh, roof, o.over ?? .12, .06);
  }
  pane(x, y, z, w, h, col) { this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], col); }
  done() { const n = this.n; return { n, pos: this.pos.subarray(0, n * 9), nor: this.nor.subarray(0, n * 12), col: this.col.subarray(0, n * 12), ext: this.ext.subarray(0, n * 9), lay: this.lay }; }
}
