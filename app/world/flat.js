/* The same city without a GPU: the same triangles, painted back to front on a 2D canvas. A full painting takes a
   moment, so while the view moves we slide the last painting about and only repaint when it comes to rest. */
const lin = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), out = v => v <= 0 ? 0 : v >= 1 ? 255 : Math.round(Math.pow(v, 1 / 2.2) * 255);

export function createFlat(L, city) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), base = document.createElement('canvas'), bx = base.getContext('2d'); canvas.setAttribute('aria-hidden', 'true');
  let W = 1, H = 1, dpr = 1, lv = null, light = null, glow = null, stale = true, at = null, timer = 0, lastF = null, lastV = null; const M = .12; // the painting is a little bigger than the screen
  const D = [-.44, .84, .32], order = d => { const n = d.n, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; return idx; };
  const under = city.ground, uo = Array.from(order(under)).sort((a, b) => under.lay[a] - under.lay[b] || a - b), bo = Array.from(order(city.back)).sort((a, b) => city.back.lay[a] - city.back.lay[b] || a - b);
  const mv = []; for (const k of ['walker', 'kite']) { const m = city.mov[k]; if (m) { const p = m.geo.pos.slice(), o = k === 'walker' && m.stops ? m.stops[5] : m.at; for (let i = 0; i < p.length; i += 3) { p[i] += o[0]; p[i + 1] += o[1]; p[i + 2] += o[2]; } mv.push({ ...m.geo, pos: p, two: 1 }); } }
  const objs = [...city.parts, ...mv];

  function paint(v, dim) {
    const S = dpr, mx = W * M, my = H * M, w = Math.round((W + 2 * mx) * S), h = Math.round((H + 2 * my) * S); if (base.width !== w || base.height !== h) { base.width = w; base.height = h; }
    bx.setTransform(S, 0, 0, S, mx * S, my * S); bx.fillStyle = '#262b61'; bx.fillRect(-mx, -my, W + 2 * mx, H + 2 * my); bx.lineJoin = 'round'; bx.lineWidth = .7;
    const X0 = -mx, X1 = W + mx, Y0 = -my, Y1 = H + my, s = v.s, c = v.c, ex = v.ex, ey = v.ey, ez = v.ez, f = v.f, fx = [0, 0, 0], fy = [0, 0, 0];
    const tri = (d, i, mode) => {
      const P = d.pos, q = i * 9; let z = 0; for (let k = 0; k < 3; k++) { const x = P[q + k * 3] - ex, y = P[q + k * 3 + 1] - ey, w2 = P[q + k * 3 + 2] - ez, dd = -y * s - w2 * c; if (dd < 1) return; const g = f / dd; fx[k] = v.cx + x * g; fy[k] = v.cy - (y * c - w2 * s) * g; z += dd / 3; }
      const area = (fx[1] - fx[0]) * (fy[2] - fy[0]) - (fx[2] - fx[0]) * (fy[1] - fy[0]); if (area >= 0 && !d.two) return;
      if (Math.max(fx[0], fx[1], fx[2]) < X0 || Math.min(fx[0], fx[1], fx[2]) > X1 || Math.max(fy[0], fy[1], fy[2]) < Y0 || Math.min(fy[0], fy[1], fy[2]) > Y1) return;
      const N = d.nor, C = d.col, E = d.ext, o = i * 12, nx = N[o] / 127, ny = N[o + 1] / 127, nz = N[o + 2] / 127, sun = Math.max(0, nx * D[0] + ny * D[1] + nz * D[2]) * .5, up = ny * .5 + .5, R = lin[C[o]], G = lin[C[o + 1]], B = lin[C[o + 2]];
      let r = R * (.05 + .1 * up + sun * .58), g = G * (.03 + .115 * up + sun * .6), b = B * (.12 + .2 * up + sun * .92);
      if (mode === 1) { const a = light.at((P[q] + P[q + 3] + P[q + 6]) / 3 + nx * .8, (P[q + 2] + P[q + 5] + P[q + 8]) / 3 + nz * .8), k = Math.exp(-Math.max(0, (E[q] + E[q + 3] + E[q + 6]) / 3 - .9) * .34) * 1.3; r += R * a[0] * k; g += G * a[1] * k; b += B * a[2] * k; }
      r *= dim; g *= dim; b *= dim;
      if (mode === 2) { const t = Math.min(1023, Math.max(0, Math.round(E[q + 1] / L.sLen * 1024))) * 4, A = glow[t] / 255, Q = glow[t + 1] / 255, K = glow[t + 2] / 255; r += A * .42 + Q * .75 + K * .3; g += A * .24 + Q * .62 + K * .55; b += A * .08 + Q * .28 + K * .04; }
      else { const e = E[q + 1]; if (e) { const m = e * lv[Math.round(E[q + 2])]; if (m > 0) { r += m; g += m * .62; b += m * .25; } else { r -= R * m * 1.3; g -= G * m * 1.3; b -= B * m * 1.3; } } }
      if (mode !== 3) { const k = Math.min(.8, Math.max(0, (z - v.dist + 8) / 223)); r += (.037 - r) * k; g += (.044 - g) * k; b += (.2 - b) * k; }
      const top = Math.max(r, g, b); if (top > .95) { const k = .95 / top; r *= k; g *= k; b *= k; }
      const col = `rgb(${out(r)},${out(g)},${out(b)})`; bx.fillStyle = bx.strokeStyle = col; bx.beginPath(); bx.moveTo(fx[0], fy[0]); bx.lineTo(fx[1], fy[1]); bx.lineTo(fx[2], fy[2]); bx.closePath(); bx.fill(); bx.stroke();
    };
    for (const i of bo) tri(city.back, i, 3); for (const i of uo) tri(under, i, 0);
    // pools of light on the ground
    bx.globalCompositeOperation = 'lighter'; const pool = (x, y, z, r, rgb, a) => { const p = v.project(x, y, z), R = r * p.k; if (p.x < X0 - R || p.x > X1 + R || p.y < Y0 - R || p.y > Y1 + R) return; const g = bx.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.4, `rgba(${rgb},${a * .35})`); g.addColorStop(1, `rgba(${rgb},0)`); bx.save(); bx.translate(p.x, p.y); bx.scale(1, s); bx.fillStyle = g; bx.fillRect(-R, -R, 2 * R, 2 * R); bx.restore(); };
    L.weeks.forEach(w2 => pool(w2.mark.x, w2.y, w2.mark.z + 1.5, w2.mark.w * .7, '255,160,80', .34 * lv[city.N + w2.n] * dim)); L.ideas.forEach(d => { if (lv[d.i] > .03) pool(d.x, d.y, d.z, 3.2, '255,150,70', .5 * Math.min(1, lv[d.i])); });
    const cur = lastF?.current; if (cur) pool(cur.x, cur.y, cur.z, 3.4, '150,230,50', .6);
    bx.globalCompositeOperation = 'source-over'; for (let i = 0; i < city.ways.n; i++) tri(city.ways, i, 2);
    const list = []; objs.forEach((d, k) => { for (let i = 0; i < d.n; i++) { const P = d.pos, q = i * 9, z = Math.max(-(P[q + 1] - ey) * s - (P[q + 2] - ez) * c, -(P[q + 4] - ey) * s - (P[q + 5] - ez) * c, -(P[q + 7] - ey) * s - (P[q + 8] - ez) * c), x = P[q] - ex, g = f / Math.max(1, z), sx = v.cx + x * g; if (sx < X0 - 60 || sx > X1 + 60) continue; list.push(z, k, i); } });
    const n = list.length / 3, key = new Float64Array(n), ix = new Uint32Array(n); for (let i = 0; i < n; i++) { key[i] = list[i * 3]; ix[i] = i; } ix.sort((a, b) => key[b] - key[a]); for (const i of ix) tri(objs[list[i * 3 + 1]], list[i * 3 + 2], 1);
    bx.globalCompositeOperation = 'lighter'; for (let i = 0; i < city.beams.n; i++) { const P = city.beams.pos, C = city.beams.col, q = i * 9, a = [0, 1, 2].map(k => v.project(P[q + k * 3], P[q + k * 3 + 1], P[q + k * 3 + 2])), k = lv[Math.round(city.beams.ext[q + 2])] * dim * .7; bx.fillStyle = `rgba(${C[i * 12]},${C[i * 12 + 1]},${C[i * 12 + 2]},${k})`; bx.beginPath(); a.forEach((p, j) => j ? bx.lineTo(p.x, p.y) : bx.moveTo(p.x, p.y)); bx.fill(); }
    const lh = city.mov.sweep; if (lh) for (const g of [1, -1]) { const a = v.project(...lh.at), r = .62, e = off => v.project(lh.at[0] + g * (28 * Math.cos(r) + off * Math.sin(r)), lh.at[1] - .6, lh.at[2] - g * 28 * Math.sin(r) + off * Math.cos(r)), p = e(-3), q = e(3), G2 = bx.createLinearGradient(a.x, a.y, (p.x + q.x) / 2, (p.y + q.y) / 2); G2.addColorStop(0, `rgba(255,205,110,${.7 * dim})`); G2.addColorStop(1, 'rgba(255,205,110,0)'); bx.fillStyle = G2; bx.beginPath(); bx.moveTo(a.x, a.y); bx.lineTo(p.x, p.y); bx.lineTo(q.x, q.y); bx.fill(); }
    L.ideas.forEach(d => { if (lv[d.i] > .03) { const p = v.project(d.x, d.y + 1.3 * (d.side ? .8 : 1), d.z); halo(bx, p.x, p.y, Math.max(3, p.k * 1.15), '255,176,84', .75 * Math.min(1, lv[d.i])); } }); bx.globalCompositeOperation = 'source-over';
    at = { cx: v.cx, cy: v.cy, k: v.ppu, p: [v.x, v.y, v.z], s: v.s }; stale = false;
  }
  const halo = (g, x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(.35, `rgba(${rgb},${a * .3})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const same = (v, F) => at && Math.abs(at.k - v.ppu) < 1e-6 && at.p[0] === v.x && at.p[2] === v.z && at.cx === v.cx && at.cy === v.cy && at.dim === F.dim;
  function show(v, F) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#262b61'; ctx.fillRect(0, 0, W, H); const z = v.ppu / at.k, p = v.project(...at.p); ctx.save(); ctx.translate(p.x, p.y); ctx.scale(z, z * v.s / at.s); ctx.drawImage(base, -at.cx - W * M, -at.cy - H * M, base.width / dpr, base.height / dpr); ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; for (const s of F.sparks) { const q = v.project(s.x, s.y, s.z); halo(ctx, q.x, q.y, Math.max(2, s.r * q.k), s.lime ? '190,255,70' : '255,190,90', Math.min(1, s.k)); } ctx.globalCompositeOperation = 'source-over';
  }
  const now = () => { clearTimeout(timer); timer = 0; if (!api.alive || !lv || !lastV) return; paint(lastV, lastF.dim); at.dim = lastF.dim; show(lastV, lastF); };
  const api = {
    kind: 'flat', canvas, alive: true, size(w, h) { W = w; H = h; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); stale = true; },
    lights(a, b, c) { lv = a; light = b; glow = c; stale = true; },
    draw(v, F) { lastV = v; lastF = F; if (!lv) return; if (!at) return now(); if (stale || !same(v, F)) { clearTimeout(timer); timer = setTimeout(now, F.moving ? 90 : 0); } show(v, F); },
    stats: () => ({ calls: 0, tris: city.tris }), destroy() { api.alive = false; clearTimeout(timer); canvas.remove(); }
  };
  return api;
}
