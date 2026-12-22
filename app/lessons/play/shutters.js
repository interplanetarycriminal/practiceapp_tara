/* The shutters: the causal mask. A machine that is right every time, and you find out how. */
import { el } from '../../ui.js';
import { good, thunk, tone, tick } from '../parts.js';
import { GUESS } from '../real.js';
const HONEST = GUESS.p.slice(0, 3), mean = HONEST.reduce((a, b) => a + b) / 3;

export default {
  tone: 'lilac', name: 'The shutters', h: 'This machine gets every answer right.', lede: 'It guesses the next word in a sentence, and it has never been wrong. Find out how it\u2019s cheating.',
  mount(I) {
    const shut = new Set(); let done = false;
    const big = el('b', '100%'), head = el('div.read', el('span', 'practice score'), big), cells = [], scores = [];
    const grid = el('div.blinds', el('span'), GUESS.words.map((w) => el('span.h', w)), el('span'));
    HONEST.forEach((_, r) => { const sc = el('b.s'); scores.push(sc); grid.append(el('span.g', el('small', 'must guess'), GUESS.next[r]), ...GUESS.words.map((x, c) => { const b = el('button.sh', { onclick: () => flip(r, c) }, el('span', x), el('i')); cells.push(b); return b; }), sc); });
    I.dev.append(el('div.screen', head), grid);
    I.say('Nobody\u2019s that good. Look at the top row. It has to guess \u201ccat\u201d. What can it see through its windows? Tap one to shut it.');
    const ROW = ['There it goes. The answer was sitting in the next window. Without it: a hundredth of a percent, and fair enough. \u201cThe\u201d what?', '\u201cSat\u201d: one in a thousand. Cats do a lot of things.', '\u201cOn\u201d: 23%, and it earned that by reading \u201ccat sat\u201d.'];
    function flip(r, c) {
      const b = cells[r * 4 + c];
      if (c <= r) { tick(); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); I.say(c === r ? `That\u2019s the word it\u2019s standing on. It\u2019s allowed to know that.` : 'That one already happened. It\u2019s allowed to remember.'); return; }
      const k = r * 4 + c, open = shut.has(k); if (done && open) return; if (open) shut.delete(k); else shut.add(k); thunk(); paint();
      if (!open) I.say(c === r + 1 ? ROW[r] : 'Good spot. That\u2019s further ahead, but it\u2019s still the future.');
      if (shut.size === 6 && !done) { done = true; good(); setTimeout(() => { I.say(`A staircase, and ${Math.round(mean)}%. You made it much worse, and it\u2019s the best thing you could have done for it.`); I.ask('Why is that better?', write); }, open ? 0 : 1500); }
    }
    function paint() {
      const vals = HONEST.map((p, r) => (shut.has(r * 4 + r + 1) ? p : 100));
      cells.forEach((b, k) => { const r = Math.floor(k / 4), c = k % 4, s = shut.has(k); b.classList.toggle('shut', s); b.setAttribute('aria-pressed', String(s)); b.setAttribute('aria-label', `Guessing \u201c${GUESS.next[r]}\u201d, the window on \u201c${GUESS.words[c]}\u201d, ${s ? 'shut' : 'open'}`); });
      scores.forEach((s, r) => { s.textContent = vals[r] < .05 ? '0.01%' : (vals[r] < 1 ? vals[r] : Math.round(vals[r])) + '%'; s.classList.toggle('low', vals[r] < 99); });
      const m = vals.reduce((a, b) => a + b) / 3; big.textContent = Math.round(m) + '%'; tone(200 + m * 5, { len: .1, vol: .02 });
    }
    function write() {
      const slip = (t, s, x) => el('div.slip2', el('div', el('b', t), el('span', s)), el('p', x)), box = el('div.flow'); I.more(box);
      box.append(el('p', 'I trained two small models on the same Shakespeare, one with its windows open and one with them shut. Then I asked each to write something, where there is no next word to look at.'),
        slip('Windows open', '99% right in practice', '\u201cthe king kind.n hi kid.iind kinhiintrncedin bi kichiddindid king mifalade phon oulre\u201d'),
        slip('Windows shut', '49% right in practice', '\u201cthe king of any soul the to kame, how rome, for i have deared, be shall me but sumperator\u201d'));
      I.say('One of these has been copying. The other has started to learn English.');
      I.end(box, {
        h: 'You just fitted a causal mask.',
        p: ['Every model that writes a word at a time has these shutters, in every layer, so practice is as hard as the real thing.', 'The habit is worth even more than the shutters. When any score looks too good, ask what it could see. Tests of AI leak their answers all the time, and the person who checks is the person who knows what the AI can really do.'],
        today: 'Take one test you use on an AI and hunt for the answer hiding in the prompt, the examples or the file names.',
        fine: 'The shut-window scores are GPT-2 small\u2019s own guesses. The two writers are real: same size, same text, a few minutes of training each, guessing letter by letter. Their first line of output, unedited.',
      });
    }
    paint();
  },
};
