/* app/main.js: the frame around everything. The bar (five places), the line (where you are, always), the router. */
import { el, $, clear, icon, phone, toast, minutes } from './ui.js';
import * as st from './store.js';
import { register } from '../shared/pwa.js';

const PLACES = [['path', 'Path', '#path'], ['recall', 'Recall', '#recall'], ['build', 'Build', '#build'], ['lab', 'Lab', 'lab/index.html'], ['library', 'Library', '#library']];
const DEPTH = ['', 'Plain', 'Generalist', 'Expert'];
const view = $('#view'), bar = $('#bar'), lineEl = $('#line'), dock = $('#dock');
let place = null, live = null, token = 0, visits = 0;

const L = await fetch('app/data/line.json').then((r) => { if (!r.ok) throw new Error('line ' + r.status); return r.json(); }).catch((e) => {
  view.append(el('div.card.solo', el('h1', 'The map did not arrive'), el('p', 'Check the connection, then try once more.'), el('button.fu-btn.fu-btn--big', { onclick: () => location.reload() }, 'Try again'))); throw e;
});
st.open(L);
if (!st.local.get('tara.tier')) st.setTier(1);

/* ------------------------------------------------------------ the bar */
function paintBar() {
  const had = bar.contains(document.activeElement) && document.activeElement.dataset.k;
  const t = st.tier(), n = st.due().length;
  const link = ([id, name, href]) => el('a.place', { href, 'aria-current': place === id ? 'page' : null, 'data-p': id }, icon(id), el('span', name), id === 'recall' && n ? el('b.count', { 'aria-label': `${n} waiting` }, String(n)) : null);
  clear(bar).append(
    el('a.brand', { href: '#path', 'aria-label': 'TARA, back to the path' }, el('span.mark', { html: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M33 14c13 1 22 18 22 31 0 9-10 12-23 12S9 54 9 45c0-15 11-32 24-31z" fill="#9B8CFF" stroke="#141A24" stroke-width="4"/><circle cx="25" cy="36" r="6" fill="#fff" stroke="#141A24" stroke-width="2.5"/><circle cx="41" cy="36" r="6" fill="#fff" stroke="#141A24" stroke-width="2.5"/><circle cx="26" cy="37" r="2.4" fill="#141A24"/><circle cx="42" cy="37" r="2.4" fill="#141A24"/></svg>' }), el('b', 'TARA')),
    el('div.places', PLACES.map(link)),
    el('button.find', { onclick: openFind, 'aria-label': 'Find anything' }, icon('search'), el('span', 'Find any idea'), el('kbd', '/')),
    el('div.depth', { role: 'group', 'aria-label': 'How deep the words go' }, [1, 2, 3].map((i) => el('button', { 'aria-pressed': String(t === i), title: `${DEPTH[i]} (key ${i})`, 'data-k': 't' + i, onclick: () => st.setTier(i) }, el('b', String(i)), el('span', DEPTH[i])))),
    el('button.depth1', { 'data-k': 'd', onclick: () => st.setTier(t % 3 + 1), 'aria-label': `Depth: ${DEPTH[t]}. Change` }, el('b', String(t)), el('span', DEPTH[t])),
    el('button.sq', { onclick: () => import('./find.js').then((m) => m.menu()), 'aria-label': 'Settings, install, offline' }, icon('menu')));
  clear(dock).append(...PLACES.map(link)); if (had) $(`[data-k="${had}"]`, bar)?.focus();
}

/* ------------------------------------------------------------ the line: fifteen weeks, one position */
function paintLine() {
  const s = st.state(), cur = st.next() || st.idea(s.cur), w = cur ? cur.w : 0, c = st.weekCount(w), here = place === 'idea' && live && live.id ? st.idea(live.id) : cur;
  const at = here ? here.w : w, cc = here ? st.weekCount(at) : c;
  clear(lineEl).append(
    el('ol', L.weeks.map((k) => { const n = st.weekCount(k.n); return el('li', { style: { '--n': Math.max(5, n.total), '--f': n.total ? n.done / n.total : 0 }, 'data-act': L.acts[k.act].id }, el('a', { href: '#path/w' + k.n, 'aria-current': k.n === at ? 'step' : null, title: `Week ${k.n}: ${k.name}. ${n.done} of ${n.total} lit`, 'aria-label': `Week ${k.n}, ${k.name}, ${n.done} of ${n.total} lit` }, el('i'), el('b', String(k.n)), k.n === at ? el('span', k.name) : null)); })),
    el('p', here ? [el('b', s.route ? `Route to ${st.idea(s.route.to).label}:` : `Week ${at}:`), s.route ? ` ${s.route.ids.filter((x) => !st.isDone(x)).length} to go` : ` ${cc.done} of ${cc.total} lit`,
      place !== 'idea' && cur ? el('a', { href: '#idea/' + cur.id }, 'next: ', cur.label) : null] : null));
}
st.onChange(() => { paintBar(); paintLine(); });
addEventListener('tier', () => { paintBar(); live && live.setTier && live.setTier(st.tier()); });
addEventListener('storage', (e) => { if (e.key === 'tara.tier') dispatchEvent(new CustomEvent('tier')); });

/* ------------------------------------------------------------ routes */
export function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
const OLD = /^(week-\d|alignment-science|capstone-weeks|packs|cases|demos?|demo-|map|sprint|manual|drill|plan|view|day-|node=|q=|today|weeks|practice|search)/;

async function route() {
  let h = location.hash.replace(/^#/, ''); try { h = decodeURIComponent(h); } catch { /* a stray percent sign */ } const my = ++token;
  if (!h || h === 'today') h = 'path';
  if (/^today\/week-(\d+)|^weeks\/(\d+)/.test(h)) { location.replace('#path/w' + +(RegExp.$1 || RegExp.$2)); return; }
  if (OLD.test(h)) { location.replace('#read/' + h); return; }
  const [p, ...rest] = h.split('/'), arg = rest.join('/');
  if (p === 'idea' && !st.idea(arg.replace(/\/film$/, ''))) { const n = st.next(); location.replace(n ? '#idea/' + n.id : '#path'); return; }
  const mods = { path: './path.js', to: './path.js', idea: './idea.js', recall: './recall.js', build: './build.js', library: './library.js', read: './library.js' };
  if (!mods[p]) { location.replace('#path'); return; }
  let mod; try { mod = await import(mods[p]); } catch (e) { console.error(e); if (my === token) toast('That page did not load. Check the connection.', 'Try again', route); return; }
  if (my !== token) return;
  const name = p === 'to' ? 'path' : p === 'read' ? 'library' : p;
  if (live && live.stay && live.stay(p, arg)) { place = name; paintBar(); paintLine(); return; }
  if (live && live.destroy) live.destroy();
  live = null; place = name; clear(view); document.body.dataset.place = name; scrollTo(0, 0);
  const box = el('div.page'); view.append(box);                       // a page that arrives late lands in a box nobody sees
  const m = await mod.mount(box, { L, st, go, arg, kind: p }) || {};
  if (my !== token) { m.destroy && m.destroy(); box.remove(); return; }
  live = m; paintBar(); paintLine();
  document.title = [m.title || PLACES.find((q) => q[0] === name)[1], 'TARA'].join(' \u00b7 ');
  if (visits++ && !box.contains(document.activeElement)) view.focus({ preventScroll: true });
}
addEventListener('hashchange', route);

/* ------------------------------------------------------------ keys, messages from framed pages, updates */
function openFind() { import('./find.js').then((m) => m.find({ go })); }
addEventListener('keydown', (e) => {
  if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); openFind(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  if ($('dialog[open]')) return;
  if (e.key === '/') { e.preventDefault(); openFind(); }
  else if (e.key >= '1' && e.key <= '3' && !(live && live.keepDigits)) st.setTier(+e.key);
  else if (live && live.key) live.key(e);
});
addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'tara:tier' && +e.data.n && +e.data.n !== st.tier()) st.setTier(+e.data.n); });
document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href="#view"]'); if (a) { e.preventDefault(); view.focus(); } });
register({ onUpdate(apply) { toast('A newer version is ready.', 'Switch to it', apply); }, onInstallable() {}, onInstalled() { toast('Installed. It works offline now.'); } });

(window.requestIdleCallback || setTimeout)(() => import('./find.js').catch(() => {}));
paintBar(); await route(); document.body.classList.add('ready');
if (st.state().brought) { toast(`Welcome back. ${st.state().brought} ideas you had already marked are lit.`); st.state().brought = 0; st.save(); }
