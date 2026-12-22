/* app/ask.js: one question, asked kindly. Used by the player and by Recall. Never a score; every try teaches. */
import { el, clear, icon, shuffle, md } from './ui.js';

const cache = {};
export function bank(week) { return cache[week] || (cache[week] = fetch(`app/data/q/w${week}.json`).then((r) => r.ok ? r.json() : {}).catch(() => { delete cache[week]; return {}; })); }
let specs = {};
export function spec(id) { return specs[id] || (specs[id] = fetch(`intuition/nodes/${id}.json`).then((r) => { if (!r.ok) throw new Error('spec ' + id); return r.json(); }).catch((e) => { delete specs[id]; throw e; })); }
let guesses;
export function guess(id) { guesses = guesses || fetch('app/data/guess.json').then((r) => r.json()).catch(() => { guesses = null; return {}; }); return guesses.then((g) => (g || {})[id] || null); }

const asMcq = (p) => ({ type: 'mcq', stem: p.q, options: p.options.map((o) => ({ text: o.t, correct: !!o.ok })), explanation: p.why });
/** Up to n questions about an idea, easiest first at depth 1, never the opening guess again. */
export async function questions(x, n, tier) {
  const [b, g, s] = await Promise.all([bank(x.w), guess(x.id), spec(x.id).catch(() => null)]);
  const own = Array.isArray(b[x.id]) ? b[x.id] : Object.values(b).flat().filter((q) => q && q.idea === x.id);
  const pre = ((s && s.object && s.object.predict) || []).filter((_, i) => !g || g.i !== i).map(asMcq);
  const want = tier === 1 ? 1 : tier === 2 ? 2 : 3;
  const far = (q) => Math.abs((q.difficulty || 1) - want) + (tier === 1 && q.type !== 'mcq' ? 1.5 : 0);
  const ranked = shuffle(own).sort((a, c) => far(a) - far(c));
  const picked = tier === 1 ? [...shuffle(pre).slice(0, 1), ...ranked, ...shuffle(pre).slice(1)] : [...ranked, ...shuffle(pre)];
  const seen = new Set(), out = [];
  for (const q of picked) if (!seen.has(q.stem)) { seen.add(q.stem); out.push(q); if (out.length === n) break; }
  return out;
}

/** Draws q into host. done(firstTry) runs once it is settled. Returns {key(e)} for A to F and Enter. */
export function ask(host, q, done) {
  const stems = [q.stem, ...(q.variants || [])], stem = stems[Math.floor(Math.random() * stems.length)];
  const why = el('div.why', { 'aria-live': 'polite' }); let settled = false, clean = true; const btns = [];
  const settle = (say) => { if (settled) return; settled = true; clear(why).append(el('p', el('b', say)), el('p', { html: md(q.explanation) })); host.classList.add('settled'); done(clean); };
  const box = el('div.ask', el('p.stem', { html: md(stem) })); clear(host).append(box);

  if (q.type === 'numeric') {
    const inp = el('input.fu-input', { type: 'text', inputmode: 'decimal', 'aria-label': 'Your number', placeholder: 'a number', autocomplete: 'off' }), hint = el('p.quiet');
    const go = () => {
      const m = inp.value.replace(/,/g, '').replace(/\u2212/g, '-').match(/^\s*(-?[\d.]+(?:e-?\d+)?)\s*(?:\/\s*(-?[\d.]+))?/i); if (!m) { hint.textContent = 'Any number will do. A rough one is fine.'; return; }
      const v = m[2] ? +m[1] / +m[2] : +m[1], tol = Math.max(+q.tolerance || 0, Math.abs(q.answer) * .005, 1e-9);
      if (Math.abs(v - q.answer) <= tol) settle('That\u2019s it.');
      else { hint.textContent = clean ? (v > q.answer ? 'Lower than that. One more go?' : 'Higher than that. One more go?') : ''; if (clean) { clean = false; inp.select(); } else settle(`It is ${q.answer}${q.unit ? ' ' + q.unit : ''}.`); }
    };
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); go(); } };
    box.append(el('div.num', inp, q.unit ? el('span', q.unit) : null, el('button.fu-btn', { onclick: go }, 'Try it')), hint, el('button.link', { onclick: () => { clean = false; settle(`It is ${q.answer}${q.unit ? ' ' + q.unit : ''}.`); } }, 'Show me'), why);
    setTimeout(() => innerWidth >= 860 && inp.focus({ preventScroll: true }), 30);
    return { key() {} };
  }
  if (q.type === 'ordering') {
    const right = q.items, pile = shuffle(right), slots = []; const list = el('ol.slots'), chips = el('div.chips');
    const paint = () => {
      clear(list).append(...slots.map((t, i) => el('li', settled ? el('span', { html: md(t) }) : el('button', { onclick: () => { slots.splice(i, 1); paint(); }, title: 'Put it back' }, el('span', { html: md(t) })))));
      clear(chips).append(...pile.filter((t) => !slots.includes(t)).map((t) => el('button', { onclick: () => { slots.push(t); paint(); check(); } }, el('span', { html: md(t) }))));
    };
    const check = () => {
      const bad = slots.findIndex((t, i) => t !== right[i]);
      if (slots.length < right.length) return;
      if (bad < 0) { settle('That\u2019s the order.'); paint(); } else { clean = false; slots.splice(bad); paint(); hint.textContent = bad ? `The first ${bad === 1 ? 'one is' : bad + ' are'} right. What comes after?` : 'Something else goes first.'; }
    };
    const hint = el('p.quiet', 'Tap them in order. Tap one again to put it back.'); paint();
    box.append(list, chips, hint, el('button.link', { onclick: () => { clean = false; slots.splice(0, 99, ...right); settle('Here is the order.'); paint(); } }, 'Show me'), why);
    return { key() {} };
  }
  const opts = shuffle(q.options);
  opts.forEach((o, i) => btns.push(el('button.opt', { onclick: () => pick(i) }, el('kbd', 'ABCDEF'[i]), el('span', { html: md(o.text) }))));
  function pick(i) {
    if (settled || btns[i].classList.contains('no')) return;
    if (opts[i].correct) { btns[i].classList.add('yes'); btns[i].append(icon('check')); btns.forEach((b, j) => { if (j !== i) b.disabled = true; }); settle(clean ? 'That\u2019s it.' : 'There it is.'); }
    else { clean = false; btns[i].classList.add('no'); btns[i].disabled = true; clear(why).append(el('p', 'Not this one. Have another look.')); if (btns.filter((b) => !b.disabled).length === 1) pick(opts.findIndex((o) => o.correct)); }
  }
  box.append(el('div.opts', btns), why);
  return { key(e) { const i = 'abcdef'.indexOf(e.key.toLowerCase()); if (i >= 0 && btns[i]) { e.preventDefault(); pick(i); } } };
}
