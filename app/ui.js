/* app/ui.js: the few helpers every screen shares. No framework: real DOM nodes, built by one function. */

/** el('button.big', {onclick, 'aria-label': 'x', html: '<b>..</b>'}, child, ...) */
export function el(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.'), n = document.createElement(tag || 'div');
  if (cls.length) n.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'html') n.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') for (const s in v) n.style.setProperty(s, v[s]);
    else if (k.startsWith('on')) n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  add(n, kids);
  return n;
}
export function add(n, kids) { for (const k of kids.flat(9)) if (k != null && k !== false) n.append(k.nodeType ? k : String(k)); return n; }
export const clear = (n) => { n.replaceChildren(); return n; };
export const $ = (s, r = document) => r.querySelector(s);
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const phone = () => innerWidth < 860;

export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* Teaching text is ours and carries a little HTML; question text is plain with `code` in backticks. */
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const md = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
export const strip = (s) => { const d = document.createElement('div'); d.innerHTML = s; return d.textContent; };

const P = {
  path: '<path d="M4 20c0-5 5-4 8-6s-1-6 3-7 5-1 5-4"/><circle cx="4" cy="20" r="1.6"/><circle cx="20" cy="3.5" r="1.6"/>',
  recall: '<path d="M8 10a4 4 0 0 1 8 0c0 3-2 3-2 6h-4c0-3-2-3-2-6z"/><path d="M10 19.5h4M12 2.5v1.5M4.5 10H3M21 10h-1.5M6 4.5l1 1M18 4.5l-1 1"/>',
  build: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
  lab: '<path d="M9.5 3h5M10.5 3v6.5L5 19a1.6 1.6 0 0 0 1.4 2.4h11.2A1.6 1.6 0 0 0 19 19l-5.5-9.5V3M7.8 15h8.4"/>',
  library: '<path d="M4 4h4v16H4zM8 4h4v16H8zM13 5l4-1 3.5 15.5-4 1z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', close: '<path d="M5 5l14 14M19 5L5 19"/>', left: '<path d="M14.5 5L7.5 12l7 7"/>', right: '<path d="M9.5 5l7 7-7 7"/>',
  check: '<path d="M4.5 12.5l5 5L20 6.5"/>', sound: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12L4 7.5M12 12v9"/>',
  mute: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>', again: '<path d="M5 12a7 7 0 1 1 2.2 5.1M5 18v-5h5"/>', city: '<path d="M3 21h18M5 21V10h5v11M10 21V5h5v16M15 21v-8h4v8M12.5 8v.5M12.5 12v.5M7.5 13.5v.5M17 16v.5"/>', play: '<path d="M8 5l11 7-11 7z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
};
export function icon(name) { const s = document.createElement('span'); s.className = 'ico'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`; return s; }

export function minutes(m) { return m < 60 ? `${m} min` : m < 75 ? 'about an hour' : m < 105 ? 'an hour and a half' : `about ${Math.round(m / 60)} hours`; }

let toastT = 0;
export function toast(text, action, fn) {
  const host = $('#toast'); clearTimeout(toastT);
  clear(host).append(el('span', text)); if (action) host.append(el('button', { onclick: () => { host.hidden = true; fn(); } }, action), el('button.x', { 'aria-label': 'Not now', onclick: () => { host.hidden = true; } }, icon('close')));
  host.hidden = false; if (!action) toastT = setTimeout(() => { host.hidden = true; }, 3200);
}
