/* The ground under the path: the real Earth at night. Coastlines are Natural Earth's; every light is a real town from
   GeoNames, sized by how many people live there (tools/make-earth.mjs). On top, the path: a plain line, one mark per
   idea, orange once you have it. One 2D canvas, no libraries. */
export const NIGHT = { sea: '#0b1f2b', land: '#12303f', shore: 'rgba(160,202,218,.34)', grid: 'rgba(160,202,218,.07)', way: 'rgba(226,238,242,.62)', lane: 'rgba(226,238,242,.3)', done: '#ff7a33', want: '#ffffff' };
const G = 100;

let earth = null;
export const loadEarth = () => (earth ||= fetch(new URL('./earth.bin', import.meta.url)).then((r) => { if (!r.ok) throw new Error('map ' + r.status); return r.arrayBuffer(); }).then((b) => {
  const [nT, nR, nP] = new Uint32Array(b, 0, 3), len = new Uint32Array(b, 12, nR); let o = 12 + nR * 4;
  return { towns: new Int16Array(b, o, nT * 3), len, pts: new Int16Array(b, o + nT * 6, nP * 2), nT };
}).catch((e) => { earth = null; throw e; }));

export function createEarth(L) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'); canvas.setAttribute('aria-hidden', 'true');
  let W = 1, H = 1, dpr = 1, E = null, lv = null, last = null;
  const line = (v, pts, from = 0, to = 1e9) => { let on = false; for (const p of pts) { if (p[3] < from || p[3] > to) { on = false; continue; } const q = v.project(p[0], 0, p[2]); on ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); on = true; } };

  function ground(v, dim) {
    ctx.fillStyle = NIGHT.sea; ctx.fillRect(0, 0, W, H); if (!E) return;
    const { s, c, f, cx, cy, ex, ey, ez } = v, bz = ey * s; // the camera's sums, unrolled: this runs for every town
    ctx.beginPath(); let o = 0;
    for (const n of E.len) { for (let i = 0; i < n; i++, o += 2) { const X = E.pts[o] / G - ex, Z = E.pts[o + 1] / G - ez, k = f / Math.max(4, bz - Z * c), x = cx + X * k, y = cy + (ey * c + Z * s) * k; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); }
    ctx.fillStyle = NIGHT.land; ctx.fill(); ctx.strokeStyle = NIGHT.shore; ctx.lineWidth = .8; ctx.stroke();
    ctx.beginPath(); for (let i = -9; i <= 11; i++) { const a = v.project(i * 12.82, 0, 45), b = v.project(i * 12.82, 0, -150); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); } for (let j = -11; j <= 3; j++) { const a = v.project(-95, 0, j * 12.82), b = v.project(115, 0, j * 12.82); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
    ctx.strokeStyle = NIGHT.grid; ctx.lineWidth = 1; ctx.stroke();
    // towns in four sizes, each size one path, so tens of thousands of them cost four fills
    const T = E.towns, near = Math.min(2.2, Math.max(1, v.ppu / 9)), step = [[300, 1, .3], [430, 1.25, .5], [530, 1.9, .72], [620, 2.9, .92], [999]]; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffc58a'; let i = 0; const big = [];
    for (let b = 0; b < 4; b++) {
      const r = step[b][1] * near, end = step[b + 1][0]; ctx.beginPath();
      for (; i < E.nT && T[i * 3 + 2] < end; i++) { const X = T[i * 3] / G - ex, Z = T[i * 3 + 1] / G - ez, k = f / Math.max(4, bz - Z * c), x = cx + X * k, y = cy + (ey * c + Z * s) * k; if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue; ctx.rect(x - r / 2, y - r / 2, r, r); if (T[i * 3 + 2] > 600) big.push([x, y, T[i * 3 + 2]]); }
      ctx.globalAlpha = step[b][2] * dim; ctx.fill();
    }
    for (const [x, y, n] of big) halo(x, y, (n - 590) * .16 * near + 3, '255,178,102', .34 * dim); // over a million people: a glow
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const h = ctx.createLinearGradient(0, 0, 0, H * .3); h.addColorStop(0, 'rgba(7,20,29,.8)'); h.addColorStop(1, 'rgba(7,20,29,0)'); ctx.fillStyle = h; ctx.fillRect(0, 0, W, H * .3); // it thins out towards the horizon
  }
  const halo = (x, y, r, rgb, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); };

  function way(v, F) {
    const w = Math.min(4, Math.max(1.6, v.ppu * .16)); ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); line(v, L.path.pts); L.lanes.forEach((l) => line(v, l.pts)); ctx.strokeStyle = 'rgba(7,20,29,.7)'; ctx.lineWidth = w + 4; ctx.stroke();
    ctx.globalAlpha = F.dim; ctx.beginPath(); L.lanes.forEach((l) => line(v, l.pts)); ctx.strokeStyle = NIGHT.lane; ctx.lineWidth = w * .7; ctx.stroke(); ctx.beginPath(); line(v, L.path.pts); ctx.strokeStyle = NIGHT.way; ctx.lineWidth = w; ctx.stroke(); ctx.globalAlpha = 1;
    // the stretch you have covered, and the route you asked for
    ctx.beginPath(); for (const [a, b] of F.legs) line(v, [...L.path.pts, ...L.lanes.flatMap((l) => l.pts)], a, b); ctx.strokeStyle = NIGHT.done; ctx.lineWidth = w * 1.25; ctx.stroke();
    if (v.ppu > 7) for (const d of L.ideas) {
      const p = v.project(d.x, 0, d.z), r = Math.min(7, v.ppu * .2) * (d.side ? .8 : 1), on = lv ? lv[d.i] : 0; if (p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) continue;
      if (on > .05) halo(p.x, p.y, r * 4, '255,122,51', .5 * Math.min(1, on)); ctx.beginPath(); ctx.arc(p.x, p.y, r * (on > 1 ? on : 1), 0, 6.283); ctx.fillStyle = on > .05 ? NIGHT.done : NIGHT.sea; ctx.fill(); ctx.strokeStyle = on > .05 ? '#ffd9c2' : '#cfe0e6'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    for (const s of F.sparks) { const q = v.project(s.x, 0, s.z); halo(q.x, q.y, Math.max(3, s.r * q.k), '255,150,80', Math.min(1, s.k)); }
  }
  const api = {
    kind: 'earth', canvas, alive: true,
    size(w, h) { W = w; H = h; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); },
    lights(levels) { lv = levels; },
    draw(v, F) { last = [v, F]; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ground(v, F.dim); way(v, F); },
    stats: () => ({ towns: E ? E.nT : 0 }), destroy() { api.alive = false; canvas.remove(); },
  };
  api.ready = loadEarth().then((e) => { E = e; if (api.alive && last) api.draw(...last); }).catch((e) => console.warn('map: no ground yet', e)); // the path still works on a plain sea
  return api;
}
