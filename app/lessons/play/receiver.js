/* The receiver: an attention head. Tune what one word is listening for, then listen in on a real model's. */
import { el } from '../../ui.js';
import { knob, f1, good, tone, tick } from '../parts.js';
import { HEADS } from '../real.js';
import { WORDS, look } from '../kit.js';
const NOTE = [262, 330, 392, 523, 587, 659, 784, 880];

export default {
  tone: 'sky', name: 'The receiver', h: 'This lets you listen in on one word.', lede: '\u201cIt\u201d means nothing by itself. It has to ask the words before it. You choose what it asks for.',
  mount(I) {
    let q = [0, 0], phase = 0, ch = 0, hush = 0; const met = new Set();
    const share = () => look({ q }).sh, pct = (v) => (v > 0 && v < .01 ? '<1%' : Math.round(v * 100) + '%');
    const chord = (sh, base = 0) => { if (performance.now() - hush < 90) return; hush = performance.now(); sh.forEach((v, i) => v > .04 && tone(NOTE[i + base], { len: .5, vol: .06 * v, type: 'sine' })); };
    const row = (w, tag) => { const b = el('i'), p = el('b'); return { node: el('div.vu', el('span', w), tag ? el('small', tag) : null, el('div', b), p), set(v, on) { b.style.setProperty('--w', v); p.textContent = pct(v); this.node.classList.toggle('top', !!on); } }; };
    const line = el('p.sentence'), rows = WORDS.map((d, i) => row(i === 3 ? 'it' : d.w, `thing ${d.k[0]}, doer ${d.k[1]}`)), list = el('div.vus', rows.map((r) => r.node)), eq = el('p.eq');
    const dials = ['a thing', 'a doer'].map((t, j) => knob(`Listen for ${t}`, () => q[j], (v) => { q[j] = v; up(1); }, { min: -3, max: 3, step: .5 }));
    const lab = (k, t) => { k.node.append(el('span', t)); return k.node; }, panel = el('div.row', lab(dials[0], 'a thing'), I.grille(), lab(dials[1], 'a doer'));
    const screen = el('div.screen', line, list); I.dev.append(screen, panel, eq);
    const put = (end) => { line.innerHTML = `The council blocked the road because <mark>it</mark> <u>${end}</u>.`; };
    put('flooded'); I.say('The council blocked the road because it flooded. Tune the dials until \u201cit\u201d is listening to the road.');
    function up(sound) {
      dials.forEach((d) => d.up()); const sh = share(), top = sh.indexOf(Math.max(...sh)), flat = Math.max(...sh) - Math.min(...sh) < .01; rows.forEach((r, i) => r.set(sh[i], i === top && !flat)); if (sound) chord(sh);
      const k = phase < 1 ? 2 : 0, d = WORDS[k]; eq.innerHTML = `${d.w}: ${f1(q[0])} \u00d7 ${d.k[0]} &nbsp;+&nbsp; ${f1(q[1])} \u00d7 ${d.k[1]} &nbsp;=&nbsp; <b>${f1(q[0] * d.k[0] + q[1] * d.k[1])}</b>`;
      if (phase === 0 && sh[2] > .8) { phase = .5; good(); I.say('Loud and clear. A road is a thing and not a doer, so it matched best, and the best match gets most of the volume.'); I.ask('Change the ending', () => { phase = 1; put('panicked'); I.look(); up(); I.say('Now the council blocked the road because it panicked. Roads don\u2019t panic. Retune.'); }); }
      if (phase === 1 && sh[0] > .8) { phase = 1.5; good(); I.say('There\u2019s the council. No other word changed. Only the question did.'); I.ask('Listen to a real AI', real, 'GPT-2 has 144 of these, all listening at once. Nobody set their dials. Training did.'); }
    }
    const SAY = ['99% on the very start of the text. This one\u2019s resting. Plenty of them do.', 'Mostly \u201cbecause\u201d, the word right before it.', 'Here\u2019s one. It thinks \u201cit\u201d is the road.', 'This one only listens to itself. We\u2019ve all met one.', 'This one wants to know what happened: \u201cblocked\u201d.', 'Here\u2019s the other. It\u2019s 90% sure \u201cit\u201d is the council.', 'The word before, every time, 100%. That\u2019s its whole job.', 'Half council, half blocking. Undecided, or doing a job nobody\u2019s worked out yet.'];
    function real() {
      phase = 3; const H = HEADS.words.map((w) => row(w)), sel = el('b'), tune = (d) => { ch = (ch + d + 8) % 8; tick(); show(1); };
      line.innerHTML = 'The council blocked the road because <mark>it</mark>'; list.replaceChildren(...H.map((r) => r.node)); list.classList.add('tight'); eq.hidden = true;
      panel.className = 'row chan'; panel.replaceChildren(el('button', { 'aria-label': 'Previous one', onclick: () => tune(-1) }, '\u2039'), el('div', el('small', 'listening to'), sel), el('button', { 'aria-label': 'Next one', onclick: () => tune(1) }, '\u203a')); I.look();
      function show(s) {
        const [l, h, p] = HEADS.list[ch], top = p.indexOf(Math.max(...p)); H.forEach((r, i) => r.set(p[i] / 100, i === top)); sel.textContent = `layer ${l + 1}, head ${h + 1}`; if (s) chord(p.map((v) => v / 100));
        if (s) I.say(SAY[ch]); if (ch === 2 || ch === 5) met.add(ch);
        if (met.size === 2 && phase === 3) { phase = 4; good(); I.say(`${SAY[ch]} Same AI, same sentence, two different answers.`); I.ask('So what did I just do?', finish, 'Nobody built either of them. Somebody had to go and look.'); }
      }
      show(0); I.say('Here are eight of its 144. Find one that thinks \u201cit\u201d is the road, and one that\u2019s sure it\u2019s the council.');
    }
    function finish() {
      const box = el('div.flow'); I.more(box);
      I.end(box, {
        h: 'You just worked an attention head.',
        p: ['One word asks, every earlier word is matched, and the best match is copied across the most. In a model like GPT-2 it\u2019s the only way anything gets from one word to another.', 'That makes it a good place to stand. If an assistant starts listening to a stranger\u2019s instructions instead of yours, you can see it happen here. It shows where a model looked, though, and not always why.'],
        today: 'Open the real GPT-2 in the Lab, type a sentence with an \u201cit\u201d in it, and flick through the heads yourself.',
        fine: 'The first two sentences use made-up tags so the sums stay small. The eight heads are GPT-2 small\u2019s own, measured on this sentence. It only reads backwards, so it never sees how the sentence ends.',
      });
    }
    up();
  },
};
