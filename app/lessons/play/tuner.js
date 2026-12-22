/* The self-setting gauge: SGD. The dials turn themselves, a pen draws how wrong it is, and you hold the throttle. */
import { el } from '../../ui.js';
import { knob, f1, good, tone, tick, thunk } from '../parts.js';
import { CITY } from '../real.js';
import { N, says } from './gauge.js';
const lrOf = (t) => .001 * 10 ** (t * .34);

export default {
  tone: 'green', name: 'The self-setting gauge', h: 'This gauge sets its own dials.', lede: 'Same gauge, same AI. This time you keep your hands off the dials. You hold the throttle.',
  mount(I) {
    let w = [-1.6, .4], t = 4, on = false, flip = 1, raf = 0, clock = 0, n = 0, phase = 0, line = [], after = 0, off = false, last = null;
    const want = (i) => (CITY[i][2] ? 1 : -1) * flip, read = (i) => w[0] * CITY[i][3] + w[1] * CITY[i][4], wrong = () => CITY.reduce((s, c, i) => s + (read(i) - want(i)) ** 2, 0) / N, hits = () => CITY.reduce((s, c, i) => s + ((read(i) > 0) === (want(i) > 0)), 0);
    const cv = el('canvas', { width: 640, height: 230, role: 'img' }), dials = [0, 1].map((k) => knob(['Left dial', 'Right dial'][k], () => w[k], () => {})); dials.forEach((d) => { d.disabled = true; d.cap.removeAttribute('tabindex'); });
    const tally = el('div.tally2', el('b', '0'), el('span', 'of 330')), slip = el('p.eq.slip'), go = el('button.run', { onclick: () => (on ? stop() : start()) }, 'Go');
    const th = el('input', { type: 'range', min: 0, max: 10, step: .5, value: t, 'aria-label': 'Throttle: how big each correction is' }); th.oninput = () => { t = +th.value; tick(); paint(); };
    const thr = el('label.throttle', el('span', 'gently'), th, el('span', 'flat out'));
    I.dev.append(el('div.paper', cv, el('small', 'how wrong it is')), el('div.row', dials[0].node, tally, dials[1].node), slip, el('div.deck', go, thr)); thr.classList.add('ghost'); th.disabled = true;
    /* the paper rolls past a fixed pen */
    const c = cv.getContext('2d'), Y = (v) => 212 - Math.min(9, Math.sqrt(Math.max(0, v))) * 66;
    function chart() {
      c.fillStyle = '#fdfaf0'; c.fillRect(0, 0, 640, 230); c.strokeStyle = '#d9e6dc'; c.lineWidth = 1; const sh = (line.length * 5) % 32; for (let x = 640 - sh; x > 0; x -= 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 230); c.stroke(); } for (let y = 20; y < 230; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(640, y); c.stroke(); }
      const L = line.slice(-116); c.strokeStyle = '#ff5a36'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); L.forEach((v, i) => { const x = 590 - (L.length - 1 - i) * 5, y = Y(v); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke();
      const y = Math.max(-20, Y(L.length ? L.at(-1) : wrong())); c.strokeStyle = '#1b1a17'; c.lineWidth = 5; c.beginPath(); c.moveTo(640, 116); c.lineTo(590, y); c.stroke(); c.fillStyle = '#1b1a17'; c.beginPath(); c.arc(590, y, 7, 0, 7); c.fill();
    }
    function paint() {
      dials.forEach((d) => d.up()); const h = hits(); tally.firstChild.textContent = off ? '\u2013' : h; tally.lastChild.textContent = off ? 'off the scale' : 'of 330'; chart(); cv.setAttribute('aria-label', `How wrong it is: ${wrong().toFixed(2)}`);
      slip.innerHTML = last ? `${says(last.i)}<br>read ${f1(last.s)}, wanted ${f1(last.y)}` : 'Not started.<br>Every sentence is waiting.';
    }
    function step() {
      const i = Math.floor(Math.random() * N), s = read(i), y = want(i), e = s - y, lr = lrOf(t); last = { i, s, y, e }; const was = [...w]; w = w.map((v, k) => v - lr * 2 * e * CITY[i][3 + k]); last.d = w.map((v, k) => v - was[k]); n++; line.push(wrong());
      if (n % 3 === 0) tone(220 + Math.min(900, line.at(-1) * 160), { len: .03, vol: .018 });
    }
    function start() { if (off || phase === 5) { w = [-1.6, .4]; line = []; off = false; } on = true; n = 0; after = 0; go.textContent = 'Stop'; clock = 0; raf = I.frame(loop); }
    function stop() { on = false; go.textContent = 'Go'; }
    function loop() { if (!on) return; if (clock++ % 3 === 0) { step(); paint(); watch(); } if (on) raf = I.frame(loop); }
    function watch() {
      if (line.at(-1) > 14) { off = true; stop(); thunk(); w = w.map((v) => Math.max(-9, Math.min(9, v))); paint(); if (phase === 2) { phase = 3; I.say('There it goes, clean off the paper. Each correction overshoots, so the next one has to be bigger.'); I.ask('Now what?', sheet, 'People who train real models keep an eye out for exactly that shape. The cure is the same too: ease off.'); } else I.say('Off the paper. Ease the throttle back and press Go.'); return; }
      const h = hits(); if (h >= 316) after++;
      if (phase === 0 && after > 24) { const k = n; stop(); phase = 1; good(); I.say(`${h} of 330, after reading ${k} sentences. It didn\u2019t need you, which is a bit rude.`); I.ask('How did it do that?', slow); }
      if (phase === 4 && after > 24) { stop(); phase = 6; good(); I.say(`${h} of 330, going by the sheet. It\u2019s now certain Paris isn\u2019t in France, and it learned that just as happily.`); I.ask('So what did I just do?', finish); }
      if (n > 420) { stop(); if (phase === 0) I.say('Slow going. Press Go again.'); else if (phase === 2) I.say(t < 5 ? 'It gets there, eventually. Now try more throttle.' : 'Still on the paper. More.'); }
    }
    I.say('Press Go, and watch the pen. High on the paper is wrong. Low is right.');
    function slow() {
      w = [-1.6, .4]; line = []; last = null; t = 6; th.value = t; go.hidden = true; I.look(); let k = 0; paint(); I.say('Same thing, one sentence at a time.');
      const b = el('button.go.alt', { onclick: () => { step(); paint(); thunk(); k++; const { e, d, i } = last, too = e > 0 ? 'high' : 'low'; I.say(`\u201c${says(i)}\u201d It read ${f1(Math.abs(e))} too ${too}, so the dials moved by ${f1(d[0])} and ${f1(d[1])}.`); if (k === 3) { b.textContent = 'And another'; box.append(el('p', 'That\u2019s the whole loop. Read one, see how far off, work out the blame, turn each dial a little the other way. Then forget it and read the next.')); I.ask('Give me the throttle', fast); } } }, 'Read one sentence'), box = el('div.flow', b); I.more(box);
      nextClear = () => box.remove();
    }
    let nextClear = () => {};
    function fast() { nextClear(); phase = 2; go.hidden = false; th.disabled = false; thr.classList.remove('ghost'); w = [-1.6, .4]; line = []; last = null; I.look(); paint(); I.say('How fast can it learn? Push the throttle until something breaks, then press Go.'); }
    function sheet() {
      phase = 5; t = 5; th.value = t; line = []; w = [-1.6, .4]; off = false; last = null; I.look(); paint(); I.say('One last thing. It learns from an answer sheet. What if the sheet is wrong?');
      const b = el('button.go.alt', { onclick: () => { flip = -1; phase = 4; b.remove(); tick(); w = [-1.6, .4]; line = []; paint(); I.say('Every true is marked false, and every false is marked true. Press Go.'); } }, 'Turn the answer sheet upside down'); I.more(b);
    }
    function finish() {
      const box = el('div.flow'); I.more(box); th.disabled = true;
      I.end(box, {
        h: 'You just trained a model.',
        p: ['Read one, see how far off, turn each dial a little, repeat. It\u2019s called stochastic gradient descent, and a loop like this one made every AI you\u2019ve ever talked to.', 'It never asks whether the sheet is right. It gets good at whatever you mark as good. So the people who write the answer sheet, and the people who check what was really learned, matter as much as the loop.'],
        today: 'Look at any training curve, in a paper or a fine-tuning dashboard. Smooth and slow is too gentle. Spiky or climbing is too fast. You can now say which.',
        fine: 'This really is training, live in your browser, on two readings taken from the middle of Qwen 3.5 (2 billion weights) as it read each sentence. A full-size model runs the same loop over billions of dials, usually with a smarter throttle for each one.',
      });
    }
    I.onLeave(() => { on = false; }); paint();
  },
};
