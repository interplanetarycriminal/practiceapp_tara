/* app/instrument.js: the Plain way into a lesson. One object on a bright ground. You use it, and the words answer you.
   Each instrument is in app/lessons/play/ and says what it does through the few verbs below; docs/LESSON-SPEC.md has the rules.
     dev      the object itself                 tray   what sits beside it
     say(t)   the one line that talks back      ask(label, fn, lead)   a line and one button; the next thing happens when it is pressed
     more(..) add to the page below             end(box, {..})         what you made, what it is for, where to go next */
import { el, $, icon, reduced } from './ui.js';
import { soundButton } from './lessons/parts.js';
import { LESSONS } from './lessons/index.js';

export const TIERS = ['', 'Use it', 'Open it up', 'Take it apart'];
/* the slim bar over every lesson: back, what this is, how deep, sound */
export function strip({ st, x, label }) {
  const t = st.tier();
  return el('header.strip', el('a.sq', { href: '#path/w' + x.w, 'aria-label': `Back to week ${x.w}`, title: `Back to week ${x.w}` }, icon('left')), el('b.what', label || x.label),
    el('div.tiers', { role: 'group', 'aria-label': 'How far in' }, [1, 2, 3].map((i) => el('button', { 'aria-pressed': String(t === i), title: ['', 'Plain', 'Generalist', 'Expert'][i], onclick: () => st.setTier(i) }, TIERS[i]))), soundButton());
}
export function mountInstrument(view, { st, go, arg: id, play }) {
  const x = st.idea(id), ids = Object.keys(LESSONS); let gone = false; const leave = [];
  const dev = el('div.dev'), say = el('p.say', { 'aria-live': 'polite' }), tray = el('div.tray'), more = el('div.flow'), ask = el('div.flow.asks');
  const root = el('article.inst', { 'data-tone': play.tone }, strip({ st, x }), el('div.room', el('div.intro', el('p.name', x.label), el('h1', play.h), el('p.lede', play.lede)), dev, el('div.talk', say, tray, more, ask)));
  view.replaceChildren(root); document.body.classList.add('inlesson'); st.hold({ id, step: 'lesson', scene: 0, tier: 1, where: play.name.toLowerCase() });
  const scroll = (n, block) => setTimeout(() => !gone && n.isConnected && n.scrollIntoView({ block, behavior: reduced() ? 'auto' : 'smooth' }), 60);
  const inView = (n) => { const r = n.getBoundingClientRect(); return r.bottom <= innerHeight - 8; };
  const I = {
    dev, tray, frame: (f) => requestAnimationFrame(() => !gone && f()), pace: (n, all) => (reduced() ? all : n), onLeave: (f) => leave.push(f),
    grille: () => el('div.grille', { 'aria-hidden': 'true' }, Array.from({ length: 16 }, () => el('i'))),
    say(t) { if (say.textContent === t) return; say.textContent = t; if (!reduced()) say.animate?.([{ opacity: .2 }, { opacity: 1 }], { duration: 200 }); },
    ask(label, fn, lead) { const b = el('button.go', { onclick: () => { ask.replaceChildren(); fn(); } }, label); ask.replaceChildren(...(lead ? [el('p', lead)] : []), b); if (!inView(b)) scroll(b, 'end'); },
    more(...k) { more.replaceChildren(...k); }, look() { more.replaceChildren(); scroll(dev, 'start'); },
    end(box, e) {
      const n = ids[ids.indexOf(id) + 1], y = n && st.idea(n), lit = (shaky) => { const first = !st.isDone(id), r = st.light(id, { shaky }); if (first || r.arrived) st.session.set('tara.lit', id); go(n && !shaky ? '#idea/' + n : '#path'); };
      box.append(...(e.pre || []), el('h2', e.h), ...e.p.map((t) => el('p', t)), el('p.today', el('b', 'Try it today. '), e.today),
        el('div.outs', el('button.go', { onclick: () => lit(false) }, y ? `Got it. Next: ${y.label}` : 'Got it'), el('button.go.alt', { onclick: () => { st.light(id); st.setTier(2); } }, 'Open it up')), el('button.plainlink', { onclick: () => lit(true) }, 'Bring this back to me later'), el('p.fine', e.fine));
      if (!e.stay) scroll(box, 'start');
    },
  };
  play.mount(I);
  return { id, title: x.label, stay: () => false, setTier() { go('#idea/' + id); }, key(e) { if (e.key === 'Escape') go('#path/w' + x.w); }, destroy() { gone = true; document.body.classList.remove('inlesson'); leave.forEach((f) => f()); } };
}
