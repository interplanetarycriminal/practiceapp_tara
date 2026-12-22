/* app/recall.js: ideas due another look. One question each, from a different angle, then steady for longer. */
import { el, $, clear, icon } from './ui.js';
import { questions, ask, spec } from './ask.js';

export async function mount(view, { L, st, go }) {
  const box = el('section.card.recall'); view.append(box); let list = st.due(), total = Math.min(list.length, 12), at = 0, key = null, gone = false; list = list.slice(0, 12);
  function rest() {
    const n = st.doneSet().size, t = st.soonest(), left = st.due().length;
    clear(box).append(el('div.lampbig', { class: 'lampbig on' }), el('h1', !n ? 'Nothing to recall yet' : at ? 'All done for today' : 'Nothing due today'),
      el('p', !n ? 'Finish an idea on the path and it comes back here in three days, then a week, then a fortnight, longer each time you still have it.' : left ? `${left} more would like a look, whenever you like.` : t && t > Date.now() ? `The next one is due ${when(t)}.` : 'Come back whenever.'),
      left ? el('button.fu-btn.fu-btn--big', { onclick: () => { list = st.due().slice(0, 12); total = list.length; at = 0; one(); } }, 'A few more') : el('a.fu-btn.fu-btn--big', { href: st.next() ? '#idea/' + st.next().id : '#path' }, n ? 'On to the next idea' : 'Start with the first idea'),
      n && !left ? el('button.link', { onclick: () => { list = [...st.doneSet()].sort(() => Math.random() - .5).slice(0, 6); total = list.length; at = 0; one(); } }, 'Shuffle six I already know') : '');
  }
  async function one() {
    key = null; if (at >= list.length) { rest(); return; }
    const id = list[at], x = st.idea(id); if (!box.firstChild) box.append(el('p.kick', x.label)); const [qs, sp] = await Promise.all([questions(x, 4, st.tier()), spec(id).catch(() => null)]); if (gone) return;
    const q = qs[Math.floor(Math.random() * qs.length)], host = el('div'), foot = el('div.foot'), own = (st.state().done[id] || {}).own;
    clear(box).append(el('div.prog', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': at, style: { '--f': at / total } }), el('p.kick', { 'data-act': L.acts[L.weeks[x.w].act].id }, x.label), host, foot);
    const on = (how) => { st.recalled(id, how); at++; one(); };
    const settle = (first) => {
      const h = (sp && sp.hamming) || {};
      host.append(el('div.then', el('p', el('b', 'What it is. '), h.what || x.plain), own ? el('p', el('b', 'You said: '), own) : ''));
      const days = st.DAYS[Math.min(st.DAYS.length - 1, ((st.state().done[id] || {}).s ?? 0) + 1)];
      clear(foot).append(el('a.link', { href: '#idea/' + id }, 'Open it'), el('span'), el('button.fu-btn.fu-btn--ghost', { onclick: () => on('no') }, 'Bring it back tomorrow'), el('button.fu-btn' + (first ? '.fu-btn--big' : ''), { 'data-next': '', onclick: () => on(first ? 'yes' : 'almost') }, first ? `Got it, see you in ${days} days` : 'Sooner next time'));
      $('[data-next]', foot).focus({ preventScroll: true }); foot.scrollIntoView({ block: 'nearest' });
    };
    if (q) key = ask(host, q, settle); else { host.append(el('h2', 'Say what this is, out loud or in your head.')); foot.append(el('button.fu-btn.fu-btn--big', { onclick: () => settle(true) }, 'Show me')); }
  }
  const when = (t) => { const d = Math.round((t - Date.now()) / 864e5); return d < 1 ? 'later today' : d === 1 ? 'tomorrow' : `in ${d} days`; };
  if (list.length) one(); else rest();
  return { key(e) { if (key) key.key(e); }, setTier() {}, destroy() { gone = true; } };
}
