/* app/lessons/parts.js: what every instrument is made of. A knob, a needle, a lever, a lamp, and the clicks they make. */
import { el, icon, reduced } from '../ui.js';
import * as st from '../store.js';

export const f1 = (v) => (v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(1).replace(/^-/, '');
const NS = 'http://www.w3.org/2000/svg';
export const svg = (tag, props = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in props) e.setAttribute(k, props[k]); e.append(...kids); return e; };

/* ---- sound: small, dry, and off with one tap. Nothing plays before you have touched something. */
let ac = null; const quiet = () => st.local.get('tara.quiet') === '1';
const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { /* no sound here */ } };
if (globalThis.document) for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, true); // sound may only start with a touch
export function tone(f, { at = 0, len = .06, vol = .05, type = 'triangle' } = {}) {
  if (!ac || quiet() || vol <= 0) return; const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.0001, s + len); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + len);
}
export const tick = () => tone(1500, { len: .02, vol: .03, type: 'square' });
export const thunk = () => { tone(150, { len: .09, vol: .12, type: 'sine' }); tone(900, { len: .02, vol: .03, type: 'square' }); };
export const good = () => [392, 494, 587, 784].forEach((f, i) => tone(f, { at: i * .085, len: .7, vol: .045 }));
export function soundButton() { const b = el('button.sq', { onclick: () => { st.local.set('tara.quiet', quiet() ? '0' : '1'); up(); } }), up = () => { b.replaceChildren(icon(quiet() ? 'mute' : 'sound')); b.setAttribute('aria-label', quiet() ? 'Turn the sound on' : 'Turn the sound off'); }; up(); return b; }

/* ---- a knob: drag it round, or up and down, or use the arrow keys */
export function knob(label, get, put, { min = -3, max = 3, step = .1, sweep = 270, show = f1 } = {}) {
  const face = el('i'), val = el('b'), cap = el('div.cap', { role: 'slider', tabindex: 0, 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max }, face), node = el('div.knob', cap, val);
  const snap = (v) => +(Math.round(Math.max(min, Math.min(max, v)) / step) * step).toFixed(4), deg = (v) => ((v - min) / (max - min) - .5) * sweep;
  let off = false, last = 0, raw = 0;
  const to = (v) => { v = snap(v); if (!off && v !== snap(get())) { tick(); put(v); } };
  const ang = (e) => { const r = cap.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180 / Math.PI; };
  cap.onpointerdown = (e) => { if (off) return; e.preventDefault(); cap.focus({ preventScroll: true }); cap.setPointerCapture(e.pointerId); last = ang(e); raw = get(); };
  cap.onpointermove = (e) => { if (off || !cap.hasPointerCapture(e.pointerId)) return; let d = ang(e) - last; last += d; if (d > 180) d -= 360; if (d < -180) d += 360; raw = Math.max(min - .3, Math.min(max + .3, raw + d / sweep * (max - min))); to(raw); };
  cap.onkeydown = (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); to(get() + d * step); } };
  return { node, cap, set disabled(v) { off = !!v; cap.classList.toggle('fixed', off); if (off) cap.setAttribute('aria-disabled', 'true'); else cap.removeAttribute('aria-disabled'); }, get disabled() { return off; },
    up() { const v = get(); face.style.transform = `rotate(${Math.max(-150, Math.min(150, deg(v)))}deg)`; val.textContent = show(v); cap.setAttribute('aria-valuenow', v); cap.setAttribute('aria-valuetext', show(v)); } };
}

/* ---- a needle with a little weight in it */
export function needle(left, right) {
  const ticks = []; for (let a = -60; a <= 60; a += 7.5) { const r = a * Math.PI / 180, big = a % 30 === 0, l = big ? 15 : 8; ticks.push(svg('path', { d: `M${160 + 118 * Math.sin(r)} ${146 - 118 * Math.cos(r)}L${160 + (118 - l) * Math.sin(r)} ${146 - (118 - l) * Math.cos(r)}`, stroke: '#fbfaf6', 'stroke-width': big ? 3 : 1.6 })); }
  const word = (t, x, a, c) => { const n = svg('text', { x, y: 30, 'text-anchor': a, fill: c, 'font-size': 17, 'font-weight': 700 }); n.textContent = t; return n; };
  const hand = svg('path', { d: 'M160 146V40', stroke: '#ff5a36', 'stroke-width': 4, 'stroke-linecap': 'round' }), node = svg('svg', { viewBox: '0 0 320 128', class: 'face', role: 'img' }, ...ticks, word(left, 20, 'start', '#ff8a6c'), word(right, 300, 'end', '#6fdcae'), hand, svg('circle', { cx: 160, cy: 146, r: 30, fill: '#3a3730' }));
  let at = 0, v = 0, to = 0, raf = 0;
  const run = () => { v = (v + (to - at) * .09) * .74; at += v; hand.setAttribute('transform', `rotate(${at.toFixed(2)} 160 146)`); raf = Math.abs(to - at) + Math.abs(v) > .04 ? requestAnimationFrame(run) : 0; };
  return { node, set(x, say) { to = Math.max(-57, Math.min(57, x)); node.setAttribute('aria-label', say); if (reduced()) { at = to; hand.setAttribute('transform', `rotate(${at} 160 146)`); } else if (!raf) raf = requestAnimationFrame(run); } };
}

/* ---- a lever you pull backwards. It goes off once it is most of the way, then springs home */
export function lever(label, fire) {
  const grip = el('button.grip2', { 'aria-label': label }, el('i')), node = el('div.lever', el('span', label), grip); let x0 = null, moved = 0;
  const put = (p) => node.style.setProperty('--p', p), home = () => { node.classList.add('home'); put(0); setTimeout(() => node.classList.remove('home'), 320); };
  const go = () => { thunk(); home(); fire(); };
  grip.onpointerdown = (e) => { if (grip.disabled) return; grip.setPointerCapture(e.pointerId); x0 = e.clientX; moved = 0; };
  grip.onpointermove = (e) => { if (x0 == null) return; const w = node.clientWidth - grip.offsetWidth - 8; moved = Math.max(0, Math.min(1, (x0 - e.clientX) / w)); put(moved); if (moved > .82) { x0 = null; go(); } };
  grip.onpointerup = grip.onpointercancel = () => { if (x0 == null) return; x0 = null; if (moved < .04) { node.classList.add('home'); put(1); setTimeout(go, 260); } else home(); };
  grip.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(); } };
  put(0); return { node, set on(v) { grip.disabled = !v; node.classList.toggle('off', !v); } };
}
export const tickMark = (ok) => el('em', { html: `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ok ? 'M3 8.5 6.5 12 13 4.500' : 'M4 8h8'}"/></svg>` });
