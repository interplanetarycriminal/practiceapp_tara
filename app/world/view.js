/* The camera, as plain maths, shared by the WebGL and flat renderers and by the labels.
   Always looks the same way (far = up the hill), so a place is always in the same direction from every other place. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const inOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const out3 = t => 1 - Math.pow(1 - t, 3);

export class View {
  constructor() { this.w = this.h = 1; this.inset = { left: 0, right: 0, top: 0, bottom: 0 }; this.x = 0; this.y = 0; this.z = -44; this.dist = 300; this.far = 300; this.near = 40; this.flat = false; this.set(); }
  /* recompute everything that depends on the numbers above */
  set() {
    const i = this.inset; this.cx = i.left + (this.w - i.left - i.right) / 2; this.cy = i.top + (this.h - i.top - i.bottom) / 2; this.cw = Math.max(40, this.w - i.left - i.right); this.ch = Math.max(40, this.h - i.top - i.bottom);
    this.f = 4.4 * Math.sqrt(this.cw * this.ch); // focal length in px: a long lens, so far districts stay readable
    const k = clamp(Math.log(this.dist / this.near) / Math.log(Math.max(1.01, this.far / this.near)), 0, 1); this.pitch = (49 - 10 * k * k) * Math.PI / 180; // a slight tilt: closer looks down more, so nothing hides
    this.s = Math.sin(this.pitch); this.c = Math.cos(this.pitch); this.ex = this.x; this.ey = this.y + this.dist * this.s; this.ez = this.z + this.dist * this.c; this.ppu = this.f / this.dist; return this;
  }
  project(x, y, z) { const X = x - this.ex, Y = y - this.ey, Z = z - this.ez, d = -Y * this.s - Z * this.c, k = this.f / Math.max(.01, d); return { x: this.cx + X * k, y: this.cy - (Y * this.c - Z * this.s) * k, k, d }; }
  ground(px, py, y = this.y) { const a = (px - this.cx) / this.f, b = (this.cy - py) / this.f, dy = b * this.c - this.s, dz = -b * this.s - this.c, t = (y - this.ey) / Math.min(-.05, dy); return { x: this.ex + a * t, z: this.ez + dz * t }; }
  get() { return { x: this.x, y: this.y, z: this.z, dist: this.dist }; }
  put(o) { this.x = o.x; this.y = o.y; this.z = o.z; this.dist = o.dist; return this.set(); }
  /* the camera that shows these points inside the clear area, with pad px to spare */
  fit(points, pad = {}, cap) {
    const keep = this.get(), l = pad.left ?? pad.x ?? 20, r = pad.right ?? pad.x ?? 20, t = pad.top ?? 20, b = pad.bottom ?? 20; let mx = 0, mz = 0; points.forEach(p => { mx += p[0] / points.length; mz += p[2] / points.length; }); this.x = mx; this.z = mz; this.y = points[0][1]; this.dist = keep.dist; this.set();
    for (let i = 0; i < 14; i++) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of points) { const q = this.project(p[0], p[1], p[2]); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const k = Math.max((x1 - x0) / Math.max(40, this.cw - l - r), (y1 - y0) / Math.max(40, this.ch - t - b)); this.dist = clamp(this.dist * k, cap || 14, 1600); this.set();
      const ox = (x0 + x1) / 2 - (this.cx + (l - r) / 2), oy = (y0 + y1) / 2 - (this.cy + (t - b) / 2); this.x += ox / this.ppu / k; this.z += oy / this.ppu / this.s / k; this.set();
    }
    const o = this.get(); this.put(keep); return o;
  }
}

/* fingers, mouse, wheel and keys. Reports taps and hovers; moves the view itself for pans and zooms. */
export function handle(el, view, on) {
  const pts = new Map(); let start = null, moved = false, pinch = 0, last = null, vx = 0, vz = 0, lt = 0;
  const at = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const zoomAt = (p, k) => { const a = view.ground(p.x, p.y); view.dist = clamp(view.dist * k, view.near, view.far * 1.12); view.set(); const b = view.ground(p.x, p.y); view.x += a.x - b.x; view.z += a.z - b.z; on.bound(); view.set(); on.move('zoom'); };
  const down = e => { if (e.button > 0) return; const p = at(e); pts.set(e.pointerId, p); if (pts.size === 1) { start = { ...p, t: performance.now(), type: e.pointerType }; moved = false; last = p; vx = vz = 0; on.grab(); } else { moved = true; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } };
  const move = e => {
    const p = at(e);
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') on.hover(p, e); return; }
    pts.set(e.pointerId, p);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (pinch > 0 && d > 0) zoomAt(m, pinch / d); pinch = d; last = null; return; }
    if (!moved && Math.hypot(p.x - start.x, p.y - start.y) > (start.type === 'mouse' ? 4 : 9)) { moved = true; last = p; try { el.setPointerCapture(e.pointerId); } catch { /* fine without */ } el.classList.add('is-drag'); }
    if (moved && last) { const a = view.ground(last.x, last.y), b = view.ground(p.x, p.y), t = performance.now(), dt = Math.max(8, t - lt); view.x += a.x - b.x; view.z += a.z - b.z; vx = .6 * vx + .4 * (a.x - b.x) / dt; vz = .6 * vz + .4 * (a.z - b.z) / dt; lt = t; on.bound(); view.set(); on.move('pan'); }
    last = p;
  };
  const up = e => { if (!pts.delete(e.pointerId)) return; pinch = 0; last = null; if (pts.size) { last = [...pts.values()][0]; return; } el.classList.remove('is-drag'); if (moved) { if (performance.now() - lt < 60) on.fling(vx, vz); } else if (e.type === 'pointerup' && performance.now() - start.t < 700) on.tap(at(e), start.type, e); };
  const wheel = e => { e.preventDefault(); const p = at(e), d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1); on.grab(); zoomAt(p, Math.exp(clamp(d, -240, 240) * (e.ctrlKey ? .009 : .0016))); };
  const click = e => { if (moved) { e.stopPropagation(); e.preventDefault(); } };
  const leave = () => on.hover(null);
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('click', click, true); el.addEventListener('pointerleave', leave);
  return { zoomAt, off() { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); el.removeEventListener('click', click, true); el.removeEventListener('pointerleave', leave); } };
}
