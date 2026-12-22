/* The tracer: backprop. Pull a lever and the blame walks back to every dial at once. Then the same walk on a real model. */
import { el } from '../../ui.js';
import { knob, lever, f1, good, tone, thunk, tick } from '../parts.js';
import { TAPES } from '../real.js';
const X = [3, 1, 0, -1, 2], W = [2, -1, 1.5, 1, .5], READS = 5, WANT = 2, BLAME = X.map((x) => 2 * (READS - WANT) * x);

export default {
  tone: 'coral', name: 'The tracer', h: 'This finds what made an AI say that.', lede: 'Warm up on a small one. It should read 2, and it reads 5. One of these five dials is mostly to blame.',
  mount(I) {
    let runs = 0; const seen = new Set();
    const head = el('div.read', el('span', 'reads ', el('b', '5')), el('span', 'should be ', el('b', '2')), el('span.r', 'runs ', el('b', '0'))), bars = X.map(() => el('i')), nums = X.map(() => el('span', '?'));
    const light = (i) => { const v = BLAME[i]; bars[i].style.setProperty('--h', Math.abs(v) / 18); bars[i].classList.toggle('neg', v < 0); bars[i].classList.add('on'); nums[i].textContent = v < 0 ? '\u2212' + -v : v; };
    const cols = X.map((x, i) => { const k = knob(`Dial ${i + 1}`, () => W[i], () => {}); k.disabled = true; k.up(); k.cap.removeAttribute('tabindex'); return el('button.nudge', { 'aria-label': `Nudge dial ${i + 1}`, onclick: () => nudge(i) }, k.node); });
    const pull = lever('Pull it back', walk); pull.node.hidden = true;
    const screen = el('div.screen', head, el('div.lamps', bars.map((b, i) => el('div', nums[i], el('div.bar', b))))), panel = el('div.five', cols); I.dev.append(screen, panel, pull.node);
    const count = (n) => { runs = n; head.lastChild.lastChild.textContent = n; };
    I.say('Tap a dial to nudge it a hair, and see how far the mistake moves.');
    const NOTE = ['Eighteen. Turning that one up makes things a lot worse.', 'Six. A little to blame.', 'Nothing at all. Its reading is 0, so whatever you do to it never gets through.', 'Minus six. This one is pulling the right way.', 'Twelve. Guilty, but not the ringleader.'];
    function nudge(i) {
      if (pull.used) return; count(runs + 1); tick(); light(i); tone(320 + BLAME[i] * 14, { len: .14, vol: .04 }); cols[i].firstChild.animate?.([{ transform: 'rotate(0)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(0)' }], { duration: 260 }); seen.add(i);
      if (seen.size < 5) { I.say(NOTE[i]); return; }
      I.say(`Found it: the first dial. That took ${runs} runs, one for each dial.`);
      I.ask('Show me the quick way', () => { [...bars].forEach((b, j) => { b.classList.remove('on'); nums[j].textContent = '?'; }); count(0); pull.node.hidden = false; I.look(); I.say('Pull the lever back. It starts at the mistake and walks towards the dials.'); }, 'GPT-2 has 124 million dials. At one nudge a second, that\u2019s four years.');
    }
    function walk() {
      if (pull.used === 2) return; if (pull.used) { tape.pull(); return; }
      pull.used = 1; count(1); screen.classList.add('walk'); BLAME.forEach((v, i) => setTimeout(() => { light(4 - i); tone(300 + 60 * i, { len: .16, vol: .04 }); }, 260 + i * 90));
      setTimeout(() => { screen.classList.remove('walk'); I.say('Same five answers. One run.'); how(); }, 900);
    }
    function how() {
      pull.on = false; const box = el('div.flow', el('p', { html: 'It works backwards. The gauge is 3 too high, and that counts double, <b>6</b>, because mistakes are squared so that big ones hurt most. Then each dial multiplies the 6 by its own reading: 6 \u00d7 3 is 18, 6 \u00d7 1 is 6, 6 \u00d7 0 is nothing.' }));
      nums[4].textContent = '?'; bars[4].classList.remove('on');
      const opts = el('div.trio', [12, 8, 3].sort(() => Math.random() - .5).map((v) => el('button', { onclick: (e) => { if (v !== 12) { e.currentTarget.disabled = true; I.say(`Try 6 times its reading. The last dial\u2019s reading is 2.`); return; } light(4); good(); opts.remove(); I.say('Twelve. That\u2019s the whole trick: carry the blame back, and multiply by what came in.'); I.ask('Point it at a real AI', real); } }, v)));
      I.say('Your turn. I\u2019ve blanked the last lamp. Its reading is 2, so what is its blame?'); I.more(box, opts);
    }
    const tape = { i: 0, pull() {} };
    function real() {
      screen.className = 'screen tape'; panel.remove(); pull.used = 1; I.look(); load(0);
    }
    const OPEN = ['This is GPT-2, a real one, guessing the next word. It was 62% sure of \u201crain\u201d. Tap the word you think did most to put that in its head.', 'It says the Eiffel Tower is in Berlin. Which word sent it there?', 'It has decided who\u2019s on the phone. Tap the word that told it.'];
    const TELL = [(ok) => (ok ? 'Spot on. ' : 'It was \u201chome\u201d, by a nose. ') + 'But look how it\u2019s shared: leaving home, of course, started to. No single word did this.', (ok) => (ok ? 'Yes. ' : 'It was \u201cBerlin\u201d. ') + 'The friend is from there, so the tower is too. Take \u201cfrom Berlin\u201d out and it says London. One thing at a time.', (ok) => (ok ? 'You found it. ' : 'It was \u201cnurse\u201d. ') + 'Nobody said who the nurse was. Swap in a plumber and it says \u201che\u201d.'];
    function load(i) {
      const T = TAPES[i], top = Math.max(...T.w.map((a) => a[1])), best = T.w.findIndex((a) => a[1] === top); let guess = -1, done = false; tape.i = i; pull.on = false;
      const ws = T.w.map(([t, v], j) => { const b = el('button.w', { onclick: () => { if (done) return; guess = j; tick(); ws.forEach((o, k) => o.classList.toggle('pick', k === j)); pull.on = true; I.say('Good instinct or not, let\u2019s see. Pull the lever.'); } }, el('i', el('u')), el('span', t)); return b; });
      screen.replaceChildren(el('div.words3', ws, el('div.w.ans', el('i'), el('span', T.say)))); I.say(OPEN[i]);
      tape.pull = () => { if (done) return; done = true; pull.on = false; T.w.map((a, j) => j).reverse().forEach((j, k) => setTimeout(() => { const v = T.w[j][1], u = ws[j].firstChild.firstChild; u.style.setProperty('--h', Math.max(0, v) / top); ws[j].classList.add('lit'); if (v > .5) tone(260 + v * 60, { len: .14, vol: .035 }); }, 60 + k * 60));
        setTimeout(() => { ws[best].classList.add('top'); if (guess === best) good(); else thunk(); I.say(TELL[i](guess === best)); if (i < 2) I.ask(i ? 'One more' : 'Try another', () => load(i + 1)); else I.ask('So what did I just do?', finish); }, 200 + T.w.length * 60); };
    }
    function finish() {
      pull.used = 2; const box = el('div.flow'); I.more(box);
      I.end(box, {
        h: 'You just ran backpropagation.',
        p: ['Start at the result and walk back. Multiply as you go, and add up wherever two paths meet. One walk tells you how much everything had to do with it.', 'Training uses that blame to improve the dials. Researchers use the same walk to ask a model why it said something, so a hunch about nurses gets noticed and fixed.'],
        today: 'Next time a judge or a rubric gives a score you don\u2019t agree with, ask which line, nudged, would have moved it most. Fix that one first.',
        fine: 'The words are GPT-2 small\u2019s own guesses. The bars show how far each word pushed it towards the answer, averaged over 32 backward walks while the sentence fades in from blank (integrated gradients). They add up to the whole push, to within 2%.',
      });
    }
  },
};
