/* Turns a value from harness.py into a picture. Everything is drawn on the night stage, so a grid of numbers looks
   like an instrument plate: dark is nothing, warm is plus, cool is minus. The same colours in light and dark mode. */
const NS = 'http://www.w3.org/2000/svg';
const WARM = [[24, 58, 75], [128, 78, 58], [232, 124, 66], [255, 222, 184]];
const COOL = [[24, 58, 75], [38, 104, 134], [92, 172, 206], [214, 240, 250]];
const GROUP = ['#8cc8ee', '#ff9a62', '#8fd0b8', '#e9c46a', '#b9c7d0'];
const LINES = ['#ff9a62', '#8cc8ee', '#8fd0b8', '#e9c46a', '#b9c7d0', '#f07f62'];

export function s(tag, attrs = {}, kids = []) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
  for (const c of [].concat(kids)) if (c != null) n.append(c);
  return n;
}
const num = (v) => (v === 'nan' ? NaN : v === 'inf' ? Infinity : v === '-inf' ? -Infinity : v);
const fine = (a) => a.filter((v) => typeof v === 'number' && Number.isFinite(v));
const mix = (stops, t) => {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * (x - i)));
};
const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const light = (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) > 128;

export function scale(range, ...vals) {
  const all = fine(vals.flatMap((v) => (v && v.data ? v.data.map(num) : [])));
  let lo = range ? range[0] : Math.min(0, ...all);
  let hi = range ? range[1] : Math.max(0, ...all);
  if (!(hi > lo)) hi = lo + 1;
  const signed = lo < 0;
  const top = signed ? Math.max(Math.abs(lo), Math.abs(hi)) : hi;
  return { lo, hi, signed, of: (v) => {
    if (signed) return mix(v < 0 ? COOL : WARM, Math.abs(v) / top);
    return mix(WARM, (v - lo) / (top - lo));
  } };
}

export function fmt(v, room = 40) {
  v = num(v);
  if (Number.isNaN(v)) return 'nan';
  if (v === Infinity) return '∞';
  if (v === -Infinity) return '−∞';
  const a = Math.abs(v);
  let t;
  if (a >= 100 || Math.abs(v - Math.round(v)) < 1e-9) t = String(Math.round(v));
  else if (a < 0.005) t = '0';
  else t = v.toFixed(room >= 38 && a < 10 && Math.abs(v * 10 - Math.round(v * 10)) > 1e-6 ? 2 : 1);
  if (/^-?0\.0+$/.test(t)) t = '0';
  return t.replace('-', '−');
}

export const shapeText = (sh) => (sh.length ? `[${sh.join(', ')}]` : 'one number');
const grid = (v) => (v.shape.length === 0 ? [1, 1] : v.shape.length === 1 ? [1, v.shape[0]] : [v.shape[0], v.shape[1]]);

/** which cells differ, once the shapes agree */
export function compare(mine, want) {
  if (!mine || !want || mine.t !== want.t) return { drawn: false, same: false };
  if (mine.t === 'plane') {
    const keys = Object.keys(want.parts);
    return { drawn: true, same: keys.every((k) => !want.parts[k] || (mine.parts[k] && compare(mine.parts[k], want.parts[k]).same)), off: null };
  }
  if (mine.t === 'text') {
    const off = want.data.map((d, i) => mine.data[i] !== d);
    return { drawn: true, same: mine.data.length === want.data.length && !off.includes(true), off };
  }
  if (mine.shape.join() !== want.shape.join()) return { drawn: false, shape: true, same: false };
  const w = want.data.map(num);
  const m = mine.data.map(num);
  const tol = 1e-6 + 2e-3 * Math.max(0, ...fine(w).map(Math.abs));
  const off = w.map((x, i) => (Object.is(x, m[i]) || x === m[i] ? false : !(Math.abs(x - m[i]) <= tol)));
  return { drawn: true, same: !off.includes(true), off, count: off.filter(Boolean).length };
}

const textW = (t, px = 12) => String(t).length * px * 0.58;

/* neighbours with the same name share one label: [name, first cell, how many] */
const runs = (names) => names.reduce((a, t, i) => {
  const l = a[a.length - 1];
  if (l && l[0] === t) l[2] += 1; else a.push([t, i, 1]);
  return a;
}, []);

/* where labels go, and how big a cell can be */
function frame(cols, rows, colLabels, rowLabels, width, tall, maxCell, o) {
  const left = o.left != null ? o.left : rowLabels ? Math.min(width * 0.46, Math.max(...rowLabels.map((t) => textW(t))) + 8) : 0;
  let cell = Math.min(maxCell, (width - left) / cols, tall / rows);
  let lean = false;
  let top = 0;
  if (colLabels) {
    const w = Math.max(...colLabels.map((t) => textW(t)));
    const c0 = o.cell || cell;
    lean = runs(colLabels).some((r) => textW(r[0]) > c0 * r[2] - 3);
    top = lean ? Math.min(64, w * 0.72 + 12) : 20;
    if (lean) cell = Math.min(cell, (width - left - Math.min(26, textW(colLabels[cols - 1]) * 0.5)) / cols);
  }
  if (o.cell) { cell = Math.min(o.cell, tall / rows); }
  // many narrow columns: let the rows stand taller, so their names have room
  const high = rowLabels && cell < 19 ? Math.max(cell, Math.min(19, tall / rows)) : cell;
  return { left, top, cell, high, lean };
}

function labels(svg, f, colLabels, rowLabels) {
  if (f.left) (rowLabels || []).forEach((t, i) => svg.append(s('text', { x: f.left - 7, y: f.top + (i + 0.5) * f.high + 4, class: 'bn-ax', 'text-anchor': 'end' }, textW(t) > f.left - 6 ? `${String(t).slice(0, Math.max(3, Math.floor((f.left - 14) / 7)))}…` : String(t))));
  const each = f.lean ? Math.max(1, Math.ceil(13 / f.cell)) : 1;       // tiny cells: name every second or third
  if (colLabels) runs(colLabels).forEach(([t, j, n], i) => {
    if (i % each) return;
    const x = f.left + (j + n / 2) * f.cell;
    svg.append(f.lean
      ? s('text', { x: x - 2, y: f.top - 6, class: 'bn-ax', transform: `rotate(-46 ${x - 2} ${f.top - 6})` }, String(t))
      : s('text', { x, y: f.top - 7, class: 'bn-ax', 'text-anchor': 'middle' }, String(t)));
  });
}

function heat(v, spec, o) {
  const [r, c] = grid(v);
  const rl = v.rows || (spec.rows && spec.rows.length === r ? spec.rows : null);
  const cl = v.cols || (spec.cols && spec.cols.length === c ? spec.cols : null);
  const f = frame(c, r, cl, rl, o.width, o.tall, o.maxCell || 56, o);
  const W = f.left + c * f.cell;
  const H = f.top + r * f.high;
  const extra = f.lean ? 26 : 0;
  const data = v.data.map(num);
  if (r * c > 700) {
    const cv = pixels(r, c, (i) => (Number.isFinite(data[i]) ? o.scale.of(data[i]) : [11, 31, 43]));
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;
    return cv;
  }
  const svg = s('svg', { width: o.cell ? W + extra / 2 : Math.min(o.width, W + extra), height: H, viewBox: `0 0 ${o.cell ? W + extra / 2 : Math.min(o.width, W + extra)} ${H}` });
  const gap = f.cell > 16 ? 1.5 : 0.5;
  const write = f.cell >= 24 && r * c <= 180;
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) {
      const k = i * c + j;
      const x = f.left + j * f.cell;
      const y = f.top + i * f.high;
      const val = data[k];
      const gone = Number.isNaN(val);
      if (gone && !(o.off && o.off[k])) continue;
      const col = gone ? [52, 70, 80] : o.scale.of(val);
      const g = s('g', { class: 'bn-cell', style: `--d:${(i + j) * 14}ms` });
      g.append(s('rect', { x: x + gap / 2, y: y + gap / 2, width: f.cell - gap, height: f.high - gap, rx: Math.min(6, f.cell * 0.14), fill: css(col) }));
      if (o.off && o.off[k]) {
        const q = f.cell - gap - 3;
        if (f.cell > 11) g.append(s('rect', { x: x + gap / 2 + 1.5, y: y + gap / 2 + 1.5, width: q, height: q + f.high - f.cell, rx: Math.min(5, f.cell * 0.12), class: 'bn-off' }));
      }
      if (write) g.append(s('text', { x: x + f.cell / 2, y: y + f.high / 2 + 4.5, class: 'bn-num', 'text-anchor': 'middle', fill: light(col) ? '#12212b' : '#eef4f5', 'font-size': f.cell < 30 ? 11 : 13, opacity: val === 0 ? 0.4 : null }, fmt(val, f.cell)));
      svg.append(g);
    }
  }
  labels(svg, f, cl, rl);
  if (o.onCell) {
    const at = (e) => {
      const b = svg.getBoundingClientRect();
      const j = Math.floor((e.clientX - b.left - f.left) / f.cell);
      const i = Math.floor((e.clientY - b.top - f.top) / f.high);
      o.onCell(i >= 0 && j >= 0 && i < r && j < c ? { k: i * c + j, row: rl ? rl[i] : `row ${i}`, col: cl ? cl[j] : (r === 1 ? `cell ${j}` : `column ${j}`), one: r === 1 && !rl } : null);
    };
    svg.addEventListener('pointermove', at);
    svg.addEventListener('pointerdown', at);
    svg.addEventListener('pointerleave', () => o.onCell(null));
  }
  return svg;
}

function pixels(h, w, colour) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  cv.className = 'bn-px';
  const g = cv.getContext('2d');
  const im = g.createImageData(w, h);
  for (let i = 0; i < h * w; i++) {
    const c = colour(i);
    im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return cv;
}

function image(v, spec, o) {
  const [h, w] = v.shape;
  const [lo, hi] = spec.range || [0, 1];
  const d = v.data.map(num);
  const t = (x) => Math.max(0, Math.min(255, Math.round(((x - lo) / (hi - lo)) * 255))) || 0;
  const rgb = v.shape.length === 3 && v.shape[2] >= 3;
  const deep = v.shape.length === 3 ? v.shape[2] : 1;
  const cv = pixels(h, w, (i) => (rgb ? [t(d[i * deep]), t(d[i * deep + 1]), t(d[i * deep + 2])] : [t(d[i * deep]), t(d[i * deep]), t(d[i * deep])]));
  const k = Math.min(o.width / w, o.tall / h);
  cv.style.width = `${Math.floor(w * k)}px`;
  cv.style.height = `${Math.floor(h * k)}px`;
  return cv;
}

function bars(v, spec, o) {
  const many = v.shape.length === 2 && v.shape[0] > 1;
  const [r, c] = grid(v);
  const n = r * c;
  const ghost = o.ghost && o.ghost.shape.join() === v.shape.join() ? o.ghost.data.map(num) : null;
  const d = v.data.map(num);
  const lab = (many ? spec.rows : spec.cols) || null;
  const W = Math.min(o.width, n * 74 + 8);
  const step = W / (many ? n + (r - 1) * 0.8 : n);
  const lw = lab ? Math.max(...lab.map((t) => textW(t))) : 0;
  const lean = lw > (many ? step * c : step) - 4;
  const foot = lab ? (lean ? Math.min(76, lw * 0.72 + 16) : 22) : 4;
  const H = Math.min(o.tall, 210) + foot;
  const all = fine(d.concat(ghost || [], spec.range || [], [0]));
  const lo = Math.min(...all);
  const hi = Math.max(...all, lo + 1e-9);
  const top = 20;
  const bot = H - foot - (lo < 0 ? 18 : 2);
  const y = (x) => top + ((hi - x) / (hi - lo)) * (bot - top);
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
  for (let i = 0; i < n; i++) {
    const g0 = many ? Math.floor(i / c) : 0;
    const x = (i + g0 * 0.8) * step + step * 0.14;
    const w = step * 0.72;
    const val = d[i];
    const bad = !Number.isFinite(val);
    const h = bad ? 0 : Math.abs(y(val) - y(0));
    const g = s('g', { class: 'bn-bar', style: `--d:${i * 45}ms;transform-origin:0 ${y(0)}px` });
    g.append(s('rect', { x, y: bad ? y(0) - 2 : Math.min(y(val), y(0)), width: w, height: Math.max(h, 2), rx: Math.min(5, h / 2), fill: val < 0 ? css(mix(COOL, 0.7)) : many ? LINES[(i % c) % LINES.length] : '#ff9a62' }));
    svg.append(g);
    if (ghost && Number.isFinite(ghost[i]) && o.off && o.off[i]) {
      const gy = Math.min(y(ghost[i]), y(0));
      svg.append(s('rect', { x: x - 2, y: gy, width: w + 4, height: Math.max(3, Math.abs(y(ghost[i]) - y(0))), rx: 5, class: 'bn-ghost' }));
    }
    svg.append(s('text', { x: x + w / 2, y: bad ? y(0) - 9 : val < 0 ? y(val) + 15 : Math.min(y(val), ghost && o.off && o.off[i] && ghost[i] > 0 && y(val) - y(ghost[i]) < 24 ? y(ghost[i]) : 999) - 6, class: `bn-val${bad ? ' is-bad' : ''}`, 'text-anchor': 'middle' }, fmt(val, step)));
  }
  svg.append(s('line', { x1: 0, x2: W, y1: y(0), y2: y(0), class: 'bn-base' }));
  (lab || []).forEach((t, i) => {
    const x = many ? (i * (c + 0.8) + c / 2) * step : (i + 0.5) * step;
    svg.append(lean
      ? s('text', { x: x + 4, y: H - foot + 14, class: 'bn-ax', 'text-anchor': 'end', transform: `rotate(-46 ${x + 4} ${H - foot + 14})` }, t)
      : s('text', { x, y: H - 6, class: 'bn-ax', 'text-anchor': 'middle' }, t));
  });
  return svg;
}

function line(v, spec, o) {
  const [r, c] = grid(v);
  const W = o.width;
  const H = Math.min(o.tall, W * 0.72, 250);
  const foot = spec.cols ? 22 : 4;
  const d = v.data.map(num);
  const g = o.ghost && o.ghost.shape.join() === v.shape.join() ? o.ghost.data.map(num) : null;
  const all = fine(d.concat(g || [], spec.range || []));
  const lo = Math.min(...all, 0);
  const hi = Math.max(...all, lo + 1e-9);
  const x = (j) => 6 + (j / Math.max(1, c - 1)) * (W - 12);
  const y = (t) => 8 + ((hi - t) / (hi - lo)) * (H - foot - 16);
  const svg = s('svg', { width: W, height: H + (spec.rows ? 24 : 0), viewBox: `0 0 ${W} ${H + (spec.rows ? 24 : 0)}` });
  const pts = (a, i) => a.slice(i * c, i * c + c).map((t, j) => (Number.isFinite(t) ? `${x(j).toFixed(1)},${y(t).toFixed(1)}` : null)).filter(Boolean).join(' ');
  svg.append(s('line', { x1: 0, x2: W, y1: y(0), y2: y(0), class: 'bn-base' }));
  if (g && o.off && o.off.includes(true)) for (let i = 0; i < r; i++) svg.append(s('polyline', { points: pts(g, i), class: 'bn-ghost' }));
  for (let i = r - 1; i >= 0; i--) svg.append(s('polyline', { points: pts(d, i), class: 'bn-line', stroke: LINES[i % LINES.length], pathLength: 1 }));
  const tick = spec.cols ? Math.ceil((spec.cols.length * (Math.max(...spec.cols.map((t) => textW(t))) + 8)) / W) : 1;
  (spec.cols || []).forEach((t, i, a) => (i % tick && i !== a.length - 1) || (i !== a.length - 1 && i + tick > a.length - 1 && tick > 1) ? null : svg.append(s('text', { x: 6 + (i / Math.max(1, a.length - 1)) * (W - 12), y: H - 5, class: 'bn-ax', 'text-anchor': i === 0 ? 'start' : i === a.length - 1 ? 'end' : 'middle' }, t)));
  let kx = 6;
  let ky = H;
  (spec.rows || []).forEach((t, i) => {
    const w = 34 + textW(t);
    if (kx > 6 && kx + w - 14 > W) { kx = 6; ky += 20; }
    svg.append(s('rect', { x: kx, y: ky + 9, width: 14, height: 5, rx: 2.5, fill: LINES[i % LINES.length] }), s('text', { x: kx + 20, y: ky + 16, class: 'bn-ax' }, t));
    kx += w;
  });
  if (ky > H) { svg.setAttribute('height', ky + 24); svg.setAttribute('viewBox', `0 0 ${W} ${ky + 24}`); }
  return svg;
}

function plane(v, spec, o) {
  const p = v.parts;
  const get = (k) => (p[k] && p[k].data ? p[k].data.map(num) : null);
  const path = get('path');
  const pts = get('points');
  let ext = get('extent');
  if (!ext) {
    const xy = [path, pts, get('arrows'), get('lines')].filter(Boolean).flat();
    const xs = fine(xy.filter((_, i) => i % 2 === 0)).concat(0);
    const ys = fine(xy.filter((_, i) => i % 2 === 1)).concat(0);
    const pad = 0.12 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1e-6);
    ext = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...ys) - pad, Math.max(...ys) + pad];
  }
  const ratio = (ext[3] - ext[2]) / (ext[1] - ext[0]);
  let W = o.width;
  let H = W * ratio;
  if (H > o.tall) { H = o.tall; W = H / ratio; }
  const X = (x) => Math.max(-4000, Math.min(4000, ((x - ext[0]) / (ext[1] - ext[0])) * W));
  const Y = (y) => Math.max(-4000, Math.min(4000, ((ext[3] - y) / (ext[3] - ext[2])) * H));
  const box = document.createElement('div');
  box.className = 'bn-plane';
  box.style.width = `${W}px`;
  box.style.height = `${H}px`;
  if (p.field) {
    const [fh, fw] = p.field.shape;
    const f = get('field');
    const hi = Math.max(...fine(f));
    const up = 4;
    const at = (r, c) => f[Math.min(fh - 1, r) * fw + Math.min(fw - 1, c)];
    const cv = pixels(fh * up, fw * up, (i) => {              // smooth between samples, then cut into terraces
      const y = Math.max(0, fh - 1 - Math.floor(i / (fw * up)) / up);
      const x = (i % (fw * up)) / up;
      const r = Math.floor(y);
      const c = Math.floor(x);
      const t = ((at(r, c) * (1 - x + c) + at(r, c + 1) * (x - c)) * (1 - y + r) + (at(r + 1, c) * (1 - x + c) + at(r + 1, c + 1) * (x - c)) * (y - r)) / hi;
      const k = (1 - t) * 10;
      const b = Math.floor(k) / 10 - (k % 1 < 0.07 ? 0.09 : 0);
      return [14 + b * 40, 38 + b * 78, 52 + b * 92];
    });
    cv.classList.add('bn-field');
    box.append(cv);
  }
  const id = `bnh${Math.random().toString(36).slice(2, 8)}`;
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, [s('defs', {}, s('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, s('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#ff9a62' })))]);
  if (!p.field) svg.append(s('line', { x1: 0, x2: W, y1: Y(0), y2: Y(0), class: 'bn-base' }), s('line', { x1: X(0), x2: X(0), y1: 0, y2: H, class: 'bn-base' }));
  const ln = get('lines');
  if (ln) for (let i = 0; i < ln.length; i += 4) svg.append(s('line', { x1: X(ln[i]), y1: Y(ln[i + 1]), x2: X(ln[i + 2]), y2: Y(ln[i + 3]), class: 'bn-ray' }));
  if (path) {
    const sh = p.path.shape;
    const len = sh[sh.length - 2];
    for (let k = 0; k * len * 2 < path.length; k++) {
      const a = [];
      for (let i = 0; i < len; i++) { const q = (k * len + i) * 2; if (Number.isFinite(path[q]) && Number.isFinite(path[q + 1])) a.push([X(path[q]), Y(path[q + 1])]); }
      const wall = len === 2;
      svg.append(s('polyline', { points: a.map((q) => q.map((z) => z.toFixed(1)).join()).join(' '), class: wall ? 'bn-wall' : 'bn-path', stroke: LINES[k % LINES.length], pathLength: 1 }));
      if (!wall && len <= 80) a.forEach((q, i) => svg.append(s('circle', { cx: q[0], cy: q[1], r: i === 0 || i === a.length - 1 ? 5.5 : 2.4, fill: i === 0 ? '#f3a48f' : i === a.length - 1 ? '#a9dcc6' : LINES[k % LINES.length], class: 'bn-dot', style: `--d:${i * 22}ms` })));
    }
  }
  if (pts) {
    const g = get('group');
    for (let i = 0; i < pts.length; i += 2) svg.append(s('circle', { cx: X(pts[i]), cy: Y(pts[i + 1]), r: g ? 4.5 : 5.5, fill: g ? GROUP[Math.abs(g[i / 2]) % GROUP.length] : '#ff9a62', class: 'bn-pt' }));
  }
  const ar = get('arrows');
  if (ar) for (let i = 0; i < ar.length; i += 2) if (Number.isFinite(ar[i])) svg.append(s('line', { x1: X(0), y1: Y(0), x2: X(ar[i]), y2: Y(ar[i + 1]), class: 'bn-arrow', 'marker-end': `url(#${id})` }));
  box.append(svg);
  return box;
}

function tiles(v, spec, o) {
  const d = document.createElement('div');
  d.className = 'bn-tiles';
  v.data.forEach((t, i) => {
    const e = document.createElement('span');
    e.className = `bn-tile${o.off && o.off[i] ? ' is-off' : ''}`;
    e.textContent = t;
    d.append(e);
  });
  return d;
}

/** the value as a picture: an element no wider than o.width */
export function draw(v, spec, o) {
  const kind = v.t === 'text' ? 'text' : v.t === 'plane' ? 'plane' : spec.kind;
  let el;
  if (kind === 'text') el = tiles(v, spec, o);
  else if (kind === 'plane') el = plane(v, spec, o);
  else if (v.big || (v.shape.length > 2 && kind !== 'image') || (kind === 'image' && v.shape.length < 2) || v.data.length === 0) el = boxes([v], ['yours'], o);
  else el = { heat, image, bars, line }[kind](v, spec, o);
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `${spec.title}. ${v.shape ? `Shape ${shapeText(v.shape)}.` : ''} ${spec.note || ''}`);
  return el;
}

/** two shapes as boxes on one scale: the picture for "the shape is not there yet" */
export function boxes(vals, names, o) {
  const dims = vals.map((v) => {
    const sh = v.shape;
    const h = sh.length < 2 ? 1 : sh[sh.length === 3 && sh[2] <= 4 ? 0 : sh.length - 2];
    const w = sh.length < 1 ? 1 : sh[sh.length === 3 && sh[2] <= 4 ? 1 : sh.length - 1];
    const front = sh.length < 3 ? 1 : (sh[2] <= 4 && sh.length === 3 ? sh[2] : sh.slice(0, -2).reduce((a, b) => a * b, 1));
    return { h: Math.max(h, 0.4), w: Math.max(w, 0.4), deep: Math.min(front, 6), sh, v };
  });
  const maxW = Math.max(...dims.map((d) => d.w));
  const maxH = Math.max(...dims.map((d) => d.h));
  const each = Math.min(o.width, 300) / (vals.length > 1 && o.width > 260 ? 1.7 : 1);
  const u = Math.min(34, (each - 60) / maxW, (o.tall - 40) / maxH);
  const wrap = document.createElement('div');
  wrap.className = 'bn-boxes';
  dims.forEach((d, i) => {
    const off = 7;
    const back = (d.deep - 1) * off;
    const w = Math.max(6, d.w * u);
    const h = Math.max(6, d.h * u);
    const svg = s('svg', { width: w + back + 34, height: h + back + 26 });
    const x0 = 30;
    const y0 = back + 2;
    for (let k = d.deep - 1; k >= 0; k--) svg.append(s('rect', { x: x0 + k * off, y: y0 - k * off, width: w, height: h, rx: 3, class: `bn-box ${i ? 'is-want' : 'is-mine'}` }));
    if (u > 9 && d.w * d.h < 400) {
      for (let a = 1; a < d.w; a++) svg.append(s('line', { x1: x0 + a * u, x2: x0 + a * u, y1: y0, y2: y0 + h, class: 'bn-rule' }));
      for (let a = 1; a < d.h; a++) svg.append(s('line', { x1: x0, x2: x0 + w, y1: y0 + a * u, y2: y0 + a * u, class: 'bn-rule' }));
    }
    if (d.sh.length > 1) svg.append(s('text', { x: x0 - 7, y: y0 + h / 2 + 4, class: 'bn-ax', 'text-anchor': 'end' }, String(Math.round(d.h))));
    if (d.sh.length > 0) svg.append(s('text', { x: x0 + w / 2, y: y0 + h + 17, class: 'bn-ax', 'text-anchor': 'middle' }, String(Math.round(d.w))));
    const f = document.createElement('figure');
    f.className = 'bn-boxfig';
    const cap = document.createElement('figcaption');
    cap.textContent = vals.length > 1 ? `${names[i]} ${shapeText(d.sh)}` : shapeText(d.sh);
    f.append(svg, cap);
    wrap.append(f);
  });
  return wrap;
}
