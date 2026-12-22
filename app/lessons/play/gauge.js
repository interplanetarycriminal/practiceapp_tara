/* The gauge: linear layer. Two dials read what a real model knows. */
import { el } from '../../ui.js';
import { knob, needle, f1, tickMark, good, tone, tick } from '../parts.js';
import { CITY } from '../real.js';
export const N = CITY.length, says = (i) => `${CITY[i][0]} is in ${CITY[i][1]}.`, score = (w, i) => w[0] * CITY[i][3] + w[1] * CITY[i][4], right = (w, i) => (score(w, i) > 0) === !!CITY[i][2];
const SANTIAGO = CITY.findIndex((c) => c[0] === 'Santiago' && !c[2]);
const LINES = ['None right. Being wrong about everything takes a kind of talent.', 'One right. A stopped clock would be proud.', 'Two right. It\u2019s guessing.', 'Three right. Still guessing, with more confidence.', 'Half right. So is a coin.', 'Five. Something in there is listening.', 'Six. You\u2019re close. Keep going that way.', 'Seven. One hold-out.'];

export default {
  tone: 'yellow', name: 'The gauge', h: 'This gauge can read what an AI knows.', lede: 'It\u2019s wired to a real one. All it needs is someone to set the dials.',
  mount(I) {
    const pick = [['Paris', 1], ['Lyon', 0], ['Tokyo', 1], ['Rome', 0], ['Brisbane', 1], ['Seoul', 0], ['Cairo', 1], ['Havana', 0]].map(([c, t]) => CITY.findIndex((s) => s[0] === c && s[2] === t));
    let w = [-1.6, .4], cur = pick[0], fresh = true, won = false, ran = false;
    const g = needle('not true', 'true'), dials = [0, 1].map((k) => knob(['Left dial', 'Right dial'][k], () => w[k], (v) => { w[k] = v; fresh = false; up(); })), eq = el('p.eq');
    I.dev.append(g.node, el('div.row', dials[0].node, I.grille(), dials[1].node), eq);
    const cards = pick.map((i) => el('button', { onclick: () => { cur = i; tick(); up(); } })); I.tray.append(el('div.cards', cards));
    const result = () => { const miss = CITY.map((_, i) => i).filter((i) => !right(w, i)), ok = N - miss.length; if (!ran) return; hit.textContent = `${ok} of ${N} right.`; dots.forEach((d, i) => { d.className = miss.includes(i) ? 'n' : 'y'; }); best.textContent = ok >= 323 ? 'Nobody can do better than that with two dials.' : 'The best two dials can do is 323.'; twist.hidden = !miss.includes(SANTIAGO); };
    function up() {
      dials.forEach((d) => d.up()); let n = 0;
      cards.forEach((b, k) => { const i = pick[k], ok = right(w, i); n += ok; b.className = ok ? 'ok' : ''; b.setAttribute('aria-pressed', String(i === cur)); b.setAttribute('aria-label', `${says(i)} The gauge has it ${ok ? 'right' : 'wrong'}.`); b.replaceChildren(el('span', says(i)), tickMark(ok)); });
      const s = score(w, cur); eq.innerHTML = `${f1(w[0])} \u00d7 ${f1(CITY[cur][3])} &nbsp;+&nbsp; ${f1(w[1])} \u00d7 ${f1(CITY[cur][4])} &nbsp;=&nbsp; <b>${f1(s)}</b>`; g.set(s * 17, `The needle says ${s > 0 ? 'true' : 'not true'}`);
      I.say(n === 8 ? (ran ? 'Still all eight. Nudge the dials and see if you can beat your score.' : 'All eight. That was you.') : fresh ? 'It thinks Paris isn\u2019t in France. Turn the dials until it gets all eight right.' : LINES[n]);
      if (n === 8 && !won) { won = true; good(); I.ask('Give it the rest', run, 'You only checked eight sentences. Here are 322 it has never been set for.'); }
      result();
    }
    let dots, hit, best, twist;
    function run() {
      dots = CITY.map(() => el('i')); hit = el('h2', '0'); best = el('span'); twist = el('p', { hidden: true, html: '<b>One of those misses is my favourite.</b> The answer sheet says Santiago isn\u2019t in the Dominican Republic. Your gauge says it is. There\u2019s a big city called Santiago there. The gauge was right.' });
      const rest = el('div.flow', { hidden: true }); I.more(el('div.pile', { 'aria-hidden': 'true' }, dots), hit, el('p', 'And you never taught it any geography. ', best), rest);
      let i = 0, ok = 0; const go = () => { for (let k = 0; k < I.pace(5, N) && i < N; k++, i++) { const y = right(w, i); ok += y; dots[i].className = y ? 'y' : 'n'; } hit.textContent = `${ok} of ${i}`; if (i % 15 === 0) tone(500 + i * 2, { len: .03, vol: .02 }); if (i < N) { I.frame(go); return; } ran = true; result(); good(); rest.hidden = false; }; go();
      I.end(rest, { stay: 1,
        pre: [twist], h: 'You just built a linear layer.',
        p: ['Two readings, each times a dial, added up. That\u2019s all it is. A model stacks that one move thousands of numbers wide.', 'It\u2019s also a real safety tool. Researchers set dials like yours to compare what a model knows with what it tells us, so people can rely on it for good reasons.'],
        today: 'Any rubric with weights is one of these. Take one you use, score three real things with it, then change one weight and watch the order flip.',
        fine: 'The model is Qwen 3.5, the 2-billion-weight version, run on a home graphics card. The readings are real, taken from the middle of it as it read each sentence. It has only been tried here on cities and countries.',
      });
    }
    up();
  },
};
