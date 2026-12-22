/* app/find.js: "Take me to..." (press / anywhere) and the settings sheet. */
import { el, $, clear, icon, minutes, toast } from './ui.js';
import * as st from './store.js';
import * as pwa from '../shared/pwa.js';

const norm = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9.]+/g, ' ').trim();
const SMALL = new Set('a an and are ai can do does for how i in is it llm llms me model models my of on or should the they to what when why with you'.split(' '));
let index = null;
function build(L) {
  const out = []; const add = (kind, t, s, href, extra = '', w) => out.push({ kind, t, s, href, w, n: norm(t), all: norm([t, s, extra].join(' ')) });
  L.ideas.forEach((x) => out.push({ kind: 'idea', x, t: x.label, s: x.title, n: norm(x.label), aka: (x.aka || []).map(norm), find: (x.find || []).map(norm), all: norm([x.label, x.title, x.plain, x.al || '', x.sec, x.grp, ...(x.aka || []), ...(x.find || [])].join(' ')) }));
  L.weeks.forEach((w) => { add('week', `Week ${w.n}: ${w.name}`, w.title, '#path/w' + w.n, w.arena.join(' ')); [...w.films, ...w.deep].forEach((f) => add('film', f.title, f.blurb, '#read/view/' + f.path)); w.demos.forEach((d) => add('demo', d.title, d.blurb, '#read/demo/' + d.slug)); w.objects.forEach((o) => add('3D', o.title, o.blurb, '#read/view/' + o.path)); w.missions.forEach((m) => add('lab', m.title, 'mission in the live Lab', 'lab/index.html#missions/' + m.id)); w.packs.forEach((p) => add('read', p[1], 'the long read', '#read/' + p[0])); });
  Object.entries(L.sections).forEach(([k, s]) => add('ARENA', `${k.slice(1, -1)} ${s.title}`, 'every idea in this ARENA section', '#path/all/' + k.slice(1, -1), k));
  const seen = new Set(); return out.filter((o) => { const k = o.kind + (o.href || o.x.id) + o.t; return !seen.has(k) && seen.add(k); });
}
function score(o, q, ws) {
  const has = (t, w) => (' ' + t).includes(' ' + w); let s = 0, part; if (o.n === q || (o.aka && o.aka.includes(q))) s = 100; else if (o.n.startsWith(q)) s = 70; else if (o.aka && o.aka.some((a) => a.startsWith(q))) s = 60; else if (o.n.includes(q)) s = 50; else if (o.find && o.find.some((f) => f === q || f.startsWith(q) || q.includes(f))) s = 55; else if (ws.every((w) => has(o.all, w))) s = 20 + ws.filter((w) => has(o.n, w)).length * 8 + (o.find && ws.every((w) => o.find.some((f) => has(f, w))) ? 25 : 0); else if (ws.length > 1 && o.x && (part = ws.filter((w) => has(o.all, w)).length / ws.length) >= .5) s = 14 * part; else return 0;
  return s + (o.kind === 'idea' ? 6 : 0) + (o.x && !o.x.side ? 1 : 0);
}

export function find({ go = (h) => { location.hash = h; } } = {}) {
  if ($('dialog.finder')) return; const L = st.line(); index = index || build(L); exNames();
  const inp = el('input', { type: 'search', placeholder: 'Take me to\u2026', 'aria-label': 'Take me to', autocomplete: 'off', spellcheck: 'false' }), list = el('div.hits', { role: 'listbox' });
  const d = el('dialog.finder', { 'aria-label': 'Find anything' }, el('div.finder__top', icon('search'), inp, el('button.sq', { 'aria-label': 'Close', onclick: () => d.close() }, icon('close'))), list); let hits = [], cur = 0;
  const open = (o) => { d.close(); if (!o) return; if (o.href) { if (o.href[0] === '#') go(o.href); else location.href = o.href; } else { const r = st.routeTo(o.x.id); go(r.length > 1 && !st.isDone(o.x.id) ? '#to/' + o.x.id : '#idea/' + o.x.id); } };
  const row = (o, i) => { const x = o.x; let tail = o.kind;
    if (x) { const r = st.routeTo(x.id), m = r.reduce((t, y) => t + y.min, 0); tail = st.isDone(x.id) ? 'done' : r.length > 1 ? `${r.length - 1} on the way, ${minutes(m)}` : `ready, ${x.min} min`; }
    return el('button.hit', { role: 'option', id: 'hit' + i, 'aria-selected': String(i === cur), onclick: () => open(o), onmousemove: () => { if (cur !== i) { cur = i; mark(); } } }, el('span', el('b', o.t), el('small', x ? (st.tier() === 1 && x.al ? x.al : x.plain) : o.s || '')), el('em', tail)); };
  const mark = () => { [...list.querySelectorAll('.hit')].forEach((h, i) => h.setAttribute('aria-selected', String(i === cur))); inp.setAttribute('aria-activedescendant', 'hit' + cur); };
  const paint = () => {
    const q = norm(inp.value); cur = 0;
    if (!q) { const pick = ['induction-heads', 'sparse-autoencoder', 'rlhf', 'emergent-misalignment', 'attention-head', 'indirect-object-identification', 'steering-vector', 'ppo-clip', 'lora'].map((i) => index.find((o) => o.x && o.x.id === i)).filter(Boolean).slice(0, 7); hits = pick; clear(list).append(el('p.quiet', 'Places people like to go first. Each one shows the shortest way there.'), ...hits.map(row)); return; }
    const all = q.split(' '), ws = all.filter((w) => !SMALL.has(w)).length ? all.filter((w) => !SMALL.has(w)) : all; hits = index.map((o) => [score(o, q, ws), o]).filter((h) => h[0]).sort((a, b) => b[0] - a[0]).slice(0, 24).map((h) => h[1]);
    clear(list).append(...(hits.length ? hits.map(row) : [el('p.quiet', 'Nothing by that name. Try a shorter word, or an ARENA section such as 1.3.')])); list.scrollTop = 0;
  };
  inp.oninput = paint; d.onclose = () => d.remove();
  inp.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); d.close(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(hits.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); mark(); list.querySelectorAll('.hit')[cur]?.scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter') { e.preventDefault(); open(hits[cur]); } };
  d.onclick = (e) => { if (e.target === d) d.close(); }; document.body.append(d); paint(); d.showModal(); inp.focus();
}
let named = false;
async function exNames() { if (named) return; named = true; try { const j = await (await fetch('app/bench/index.json')).json(); j.exercises.forEach((e) => index.push({ kind: 'build', t: e.title, s: e.why, href: '#build/' + e.id, n: norm(e.title), all: norm(e.title + ' ' + e.why + ' ' + e.id + ' ' + e.ideaLabel) })); } catch { named = false; } }

/* ------------------------------------------------------------ settings */
export async function menu() {
  if ($('dialog.menu')) return;
  const d = el('dialog.menu', { 'aria-label': 'Settings' }), body = el('div.menu__body'); d.append(el('div.sheet__top', el('b', 'Settings'), el('button.sq', { 'aria-label': 'Close', onclick: () => d.close() }, icon('close'))), body);
  d.onclose = () => d.remove(); d.onclick = (e) => { if (e.target === d) d.close(); }; document.body.append(d); d.showModal();
  const root = document.documentElement, theme = () => st.local.get('tara.v2.theme') || 'auto';
  const seg = (label, opts, now, set) => { const g = el('div.seg', { role: 'group', 'aria-label': label }); const p = () => clear(g).append(...opts.map(([v, t]) => el('button', { 'aria-pressed': String(now() === v), onclick: (e) => { set(v); const i = [...g.children].indexOf(e.currentTarget); p(); g.children[i]?.focus(); } }, t))); p(); return el('div.setrow', el('span', label), g); };
  body.append(
    seg('How deep the words go', [[1, 'Plain'], [2, 'Generalist'], [3, 'Expert']], st.tier, st.setTier),
    seg('How much of the path', [['core', 'Fast lane'], ['all', 'Whole path']], () => st.state().lane, st.setLane),
    seg('Light', [['auto', 'Follow my device'], ['light', 'Day'], ['dark', 'Night']], theme, (v) => { if (v === 'auto') { st.local.drop('tara.v2.theme'); delete root.dataset.theme; } else { st.local.set('tara.v2.theme', v); root.dataset.theme = v; } }),
    seg('Read each scene to me', [[false, 'Off'], [true, 'On']], () => !!st.pref('read'), (v) => st.pref('read', v)));
  /* install */
  const inst = el('div.setblock'); body.append(inst);
  const paintInst = () => { const s = pwa.state(); clear(inst).append(el('h3', 'On this device'), s.installed ? el('p', 'Installed. Open it from your apps like any other program.') : s.installable ? el('button.fu-btn', { onclick: async () => { await pwa.install(); paintInst(); } }, 'Install as an app') : el('p.quiet', s.ios ? 'On an iPhone or iPad: Share, then Add to Home Screen.' : 'In Chrome or Edge, the install button sits at the right of the address bar. In Safari on a Mac: File, then Add to Dock.')); };
  paintInst();
  /* offline */
  const off = el('div.setblock', el('h3', 'Keep for offline')); body.append(off);
  import('../shared/offline.js').then(async (o) => {
    const gs = await o.groups(), have = await o.status(), mb = (b) => b > 1e6 ? Math.round(b / 1e5) / 10 + ' MB' : Math.round(b / 1e3) + ' KB';
    for (const g of gs) {
      const r = el('div.setrow'), name = () => el('span', g.label, el('small', ` ${mb(g.bytes)}`));
      const keep = async () => {
        const bar = el('progress', { max: 1, value: 0 }); clear(r).append(name(), bar);
        try { show((await o.save(g.id, (p) => { bar.value = p.saved / p.bytes; })).state); } catch (e) { console.warn(e); show('part'); toast('That did not finish. What arrived is kept; try again when the connection is steady.'); }
      };
      const show = (state) => clear(r).append(name(), state === 'saved'
        ? el('button.fu-btn.fu-btn--ghost.fu-btn--small', { onclick: async () => { await o.remove(g.id); show('none'); } }, 'Saved. Remove?')
        : el('button.fu-btn.fu-btn--small', { onclick: keep }, state === 'part' ? 'Finish saving' : state === 'changed' ? 'Update' : 'Save'));
      show((have[g.id] || {}).state); off.append(r);
    }
  }).catch(() => off.append(el('p.quiet', 'Offline saving works from the published site or the start file, over https or localhost.')));
  /* progress */
  const pick = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { try { st.importText(await pick.files[0].text()); toast('Progress added.'); } catch { toast('That file is not TARA progress.'); } pick.value = ''; } });
  const wipe = el('button.link', { onclick: () => { if (wipe.dataset.sure) { st.forget(); d.close(); toast('Cleared. You\u2019re back at the start.'); location.hash = '#path'; } else { wipe.dataset.sure = 1; wipe.textContent = 'Really clear all your progress? Tap again to do it.'; } } }, 'Start again from dark');
  body.append(el('div.setblock', el('h3', 'Your progress'), el('p.quiet', 'It lives on this device only. Move it with a file.'), el('div.row', el('button.fu-btn.fu-btn--small', { onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([st.exportText()], { type: 'application/json' })), download: 'tara-progress.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); } }, 'Save to a file'), el('button.fu-btn.fu-btn--small', { onclick: () => pick.click() }, 'Load from a file'), pick), wipe));
  body.append(el('div.setblock', el('h3', 'Keys'), el('p.quiet', el('kbd', '/'), ' find  ', el('kbd', '1'), el('kbd', '2'), el('kbd', '3'), ' depth  ', el('kbd', '\u2190'), el('kbd', '\u2192'), ' back and on  ', el('kbd', 'A'), ' to ', el('kbd', 'D'), ' answer  ', el('kbd', 'Esc'), ' up')),
    el('div.setblock', el('h3', 'About'), el('p.quiet', 'An independent study companion. The week order follows the TARA programme and the sections follow the ARENA curriculum; it is not made, endorsed or reviewed by either. The exercises proper live on ', el('a', { href: 'https://learn.arena.education/', target: '_blank', rel: 'noopener' }, 'ARENA\u2019s site'), '. Films credit the teachers whose explanations they borrow. The map is real: town data from GeoNames (CC BY 4.0), coastlines from Natural Earth.'), el('p.quiet', el('a', { href: 'https://github.com/interplanetarycriminal/practiceapp_tara', target: '_blank', rel: 'noopener' }, 'Source and how to run it yourself'), ' \u00b7 ', el('a', { href: 'classic.html' }, 'The first version'))));
}
