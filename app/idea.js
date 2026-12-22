/* app/idea.js: the player. One idea, about three minutes, always the same five steps:
   Guess (before being told), Story (scenes at your pace), Play (turn the real knobs), Check, Keep.
   The picture is always on the left (on top on a phone), the words always on the right. */
import { el, $, clear, icon, phone, reduced, strip, toast, esc, md } from './ui.js';
import { WHY } from './purpose.js';
import { LESSONS, load as loadLesson } from './lessons/index.js';
import { spec as loadSpec, guess as loadGuess, questions, ask } from './ask.js';

const STEPS = [['guess', 'Guess'], ['story', 'Story'], ['play', 'Play'], ['check', 'Check'], ['keep', 'Keep']];
const NEED = { library: 'You will always call this from a library. Know what it does, then move on.', contested: 'Still an open question. The film says what is known and what is not.' };
const ARENA = ['chapter0_fundamentals', 'chapter1_transformer_interp', 'chapter2_rl', 'chapter3_llm_evals', 'chapter4_alignment_science'];
let audio = null;

export async function mount(view, ctx_) {
  const { L, st, go } = ctx_, [id, film] = ctx_.arg.split('/');
  /* Ideas that have been rebuilt open as a lesson you do (app/lesson.js); their story is still here at #idea/<id>/film. */
  if (LESSONS[id] && film !== 'film') { try { const [mod, m] = await Promise.all([loadLesson(id), import('./lesson.js')]); return m.mount(view, { ...ctx_, mod }); } catch (e) { console.error(e); } }
  const x = st.idea(id), act = L.acts[L.weeks[x.w].act], F = window.IFilm; let gone = false;
  view.append(el('div.player.loading', el('p', x.label)));
  let sp, gs; try { [sp, gs] = await Promise.all([loadSpec(id), loadGuess(id)]); } catch (e) {
    clear(view).append(el('div.card.solo', el('h1', x.label), el('p', x.plain), el('p.quiet', 'The film for this one is not on this device yet. Connect once and it stays.'), el('a.fu-btn', { href: '#path' }, 'Back to the path'))); return { id, title: x.label };
  }
  if (!view.isConnected) return {};                        // they have already moved on
  const scenes = window.NodeScenes.chapters(sp, { id, label: x.label, plain: x.plain, need: x.need, week: x.w, title: x.title }), coda = window.NodeScenes.coda(sp);
  scenes.shift();                                          // the title card: this page has its own title
  const mapping = scenes.find((s) => s.name === 'The mapping') || scenes[scenes.length - 1];
  const steps = STEPS.filter(([k]) => (k !== 'guess' || gs) && (k !== 'play' || coda));

  let step = 0, scene = 0, max = 0, t = 0, lt = 0, last = 0, raf = 0, drawing = scenes[0], mode = 'film', myGuess = null, keyer = null, clean = true, qi = 0, qs = null, dead = false, spoken = 0, voiceNow = null;
  const held = st.place(id), was = held && STEPS.some(([k]) => k === held.step) ? held : null, notes = { own: (was && was.own) ?? (st.state().done[id] || {}).own ?? '' };
  if (was && Number.isInteger(was.guess) && gs && gs.options[was.guess]) myGuess = was.guess;
  /* Leaving never costs anything: the step, the scene, the guess and their own words are all still here next time. */
  const hold = () => { if (step || scene || myGuess != null) st.hold({ id, step: step_(), scene, guess: myGuess, own: notes.own, where: step_() === 'story' ? `scene ${scene + 1} of ${scenes.length}` : `at ${STEPS.find(([k]) => k === step_())[1]}` }); };

  /* ------------------------------------------------ frame */
  const cv = el('canvas', { role: 'img' }), stage = el('div.stage', cv), words = el('div.words'), foot = el('div.foot');
  const rail = el('ol.rail'), tools = el('div.tools');
  const root = el('article.player', { 'data-act': act.id },
    el('header.ptop', el('a.up', { href: '#path/w' + x.w, title: 'Back to week ' + x.w }, icon('left'), el('span', `Week ${x.w}`)), el('div.ttl', el('b', x.label), el('span', x.title)), rail, tools),
    stage, el('section.side2', words, foot));
  clear(view).append(root);
  const ctx = cv.getContext('2d'); let W = 1, H = 1, dpr = 1;
  const size = () => { const r = stage.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = Math.max(1, r.width); H = Math.max(1, r.height); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); draw(0); };
  const ro = new ResizeObserver(size); ro.observe(stage);

  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.save();
    try { if (mode === 'play') coda.draw(ctx, t, W, H, api, dt); else drawing.draw(ctx, drawing.start + lt, lt, W, H); } catch (e) { if (!dead) { dead = true; console.error(e); } }
    ctx.restore();
  }
  function frame(now) { const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt; lt += dt; draw(dt); if (mode === 'film' && step_() === 'story') tick(); raf = requestAnimationFrame(frame); }
  const start = () => { if (!raf && !document.hidden && !gone) { last = 0; raf = requestAnimationFrame(frame); } }, stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const vis = () => (document.hidden ? stop() : start()); document.addEventListener('visibilitychange', vis);
  const show = (s, at = 0) => { mode = 'film'; drawing = s; lt = reduced() ? Math.max(at, s.dur * .85) : at; cv.setAttribute('aria-label', strip(s.cap[2] || s.name)); };
  const step_ = () => steps[step][0];

  /* ------------------------------------------------ sound, voice, hands-free */
  if (!audio) audio = new F.Audio();
  const api = { audio, get W() { return W; }, get H() { return H; } };
  const music = (on) => { st.pref('music', on); audio.setMute(!on); if (on) audio.start(); audio.pause(!on); tool(); };
  if (st.pref('music')) { audio.muted = false; if (navigator.userActivation?.hasBeenActive) { audio.setMute(false); audio.start(); audio.pause(false); } }
  const voice = 'speechSynthesis' in window;
  function speak(html) { if (!voice) return; speechSynthesis.cancel(); spoken = 0; if (!st.pref('read')) return; const u = new SpeechSynthesisUtterance(strip(html).replace(/_/g, ' ')); u.rate = 1.05; voiceNow = u; u.onend = u.onerror = () => { if (voiceNow === u) spoken = 1; }; spoken = -1; speechSynthesis.speak(u); }
  function tool() {
    const had = [...tools.children].indexOf(document.activeElement);
    const b = (on, ic, name, fn) => el('button.sq', { 'aria-pressed': String(!!on), 'aria-label': name, title: name, onclick: fn }, icon(ic));
    clear(tools).append(voice ? b(st.pref('read'), 'sound', 'Read it to me', () => { st.pref('read', !st.pref('read')); tool(); if (step_() === 'story') speak(caption()); else speechSynthesis.cancel(); }) : '',
      b(st.pref('auto'), 'play', 'Turn the pages for me', () => { st.pref('auto', !st.pref('auto')); lt = Math.min(lt, 1); tool(); }), el('button.sq.note', { 'aria-pressed': String(!!st.pref('music')), 'aria-label': 'Music', title: 'Music', onclick: () => music(!st.pref('music')) }, '\u266b'));
    if (had >= 0) tools.children[had]?.focus();
  }
  function tick() {
    if (!st.pref('auto') || document.hidden || $('dialog[open]')) return;
    const need = Math.max(drawing.dur, 2 + strip(caption()).split(/\s+/).length / 3.1);
    if (spoken === -1 ? lt > 40 : lt > (spoken === 1 ? 2.5 : need)) next();
  }

  /* ------------------------------------------------ the five steps */
  function paintRail() {
    clear(rail).append(...steps.map(([k, name], i) => el('li', el('button', { 'aria-label': name, title: name, 'aria-current': i === step ? 'step' : null, class: i < step ? 'done' : null, onclick: () => to(i) }, el('i', i < max && i !== step ? icon('check') : String(i + 1)), el('span', name)))));
  }
  function footer(label, fn, opts = {}) {
    clear(foot).append(step || scene ? el('button.fu-iconbtn.back', { 'aria-label': 'Back', onclick: back }, icon('left')) : '', opts.mid || el('span'), label ? el('button.fu-btn.fu-btn--big.next', { onclick: fn, 'data-next': '' }, label) : opts.right || '');
  }
  function to(i, atEnd, at) {
    step = i; max = Math.max(max, i); keyer = null; root.dataset.step = step_(); if (voice) speechSynthesis.cancel();
    paintRail(); clear(words); words.scrollTop = 0; ({ guess, story: () => { scene = atEnd ? scenes.length - 1 : at || 0; story(); }, play, check, keep })[step_()]();
    size(); hold();
  }
  function next() {
    if (step_() === 'story' && scene < scenes.length - 1) { scene++; audio.paper(); story(); return; }
    if (step < steps.length - 1) to(step + 1);
  }
  function back() {
    if (step_() === 'story' && scene > 0) { scene--; story(); return; }
    if (step) to(step - 1, true); else go('#path/w' + x.w);
  }

  function guess() {
    show(scenes[0]); const why = el('div.why', { 'aria-live': 'polite' });
    const order = gs.options.map((o, i) => [o, i]).sort(() => Math.random() - .5);
    if (x.br) words.append(el('p.bridge', x.br));
    words.append(el('p.kick', 'your guess first'), el('h2', { html: md(gs.q) }), el('div.opts', order.map(([o, i], n) => el('button.opt', { 'aria-pressed': String(myGuess === i), onclick: (e) => { myGuess = i; hold(); $('.opts', words).querySelectorAll('.opt').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); clear(why).append(el('p', 'Noted. The story will show you.')); audio.blip(660); footer('See what happens', next); $('[data-next]', foot).focus({ preventScroll: true }); } }, el('kbd', 'ABCDEF'[n]), el('span', { html: md(o.t) })))), why);
    if (x.need in NEED) words.append(el('p.quiet', NEED[x.need]));
    words.append(el('p.whyai', el('b', 'Why it matters for safety'), WHY[x.w]));
    keyer = (e) => { const b = $('.opts', words).children['abcdef'.indexOf(e.key.toLowerCase())]; if (b) b.click(); };
    footer(myGuess == null ? null : 'See what happens', next, { right: el('button.fu-btn.fu-btn--ghost.next', { onclick: next, 'data-next': '' }, 'No idea, just show me') });
  }

  const caption = () => { const c = scenes[scene].cap, n = st.tier(); return c[n] || c[2] || c[1] || ''; };
  function story() {
    const s = scenes[scene], end = scene === scenes.length - 1; show(s); clear(words); words.scrollTop = 0;
    const cap = el('p.cap', { html: caption() }); link(cap);
    words.append(el('p.kick', `${scene + 1} of ${scenes.length}`), el('h2', s.name), cap,
      end && gs ? answer() : '', s.need === 'library' ? el('p.quiet', 'A library does this part for you.') : s.need === 'contested' ? el('p.quiet', 'People still argue about this part.') : '');
    footer(scene < scenes.length - 1 ? 'Next' : coda ? 'Now you try' : 'Check it', next, { mid: el('div.dots', scenes.map((c, i) => el('button', { 'aria-label': `Scene ${i + 1}, ${c.name}`, 'aria-current': i === scene ? 'step' : null, class: i < scene ? 'done' : null, onclick: () => { scene = i; story(); } }))) });
    speak(caption()); hold();
  }
  /* the guess, settled as soon as the story is told */
  const answer = () => { const ok = gs.options.findIndex((o) => o.ok);
    return el('div.then', el('p', el('b', myGuess == null ? 'The opening question. ' : myGuess === ok ? 'You guessed it before the story started. ' : 'Your guess was a good place to start. '), el('span', { html: md(gs.options[ok].t) + '.' })), el('p', { html: md(gs.why) })); };

  function play() {
    mode = 'play'; t = 0; const panel = el('div.knobs');
    const three = x.obj ? 'objects/' + x.obj : x.d3 ? 'objects/node.html?id=' + id : null;
    words.append(el('p.kick', 'your hands on it'), panel, el('p.cap.small', { html: (coda.caption || {})[st.tier()] || '' }), three ? el('button.fu-btn.fu-btn--ghost', { onclick: () => frameUp(three, 'In 3D: ' + ((sp.object && sp.object.title) || x.label)) }, icon('cube'), 'Hold it in 3D') : '');
    coda.start(api, panel); cv.setAttribute('aria-label', 'Interactive picture: ' + ((sp.coda || {}).title || x.label));
    footer('Got the feel of it', next);
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => { if (mode === 'play') { if (coda.down) { cv.setPointerCapture(e.pointerId); coda.down(...pos(e), api); } } else if (step_() === 'story') { if (pos(e)[0] < W * .3) back(); else next(); } });
  cv.addEventListener('pointermove', (e) => { if (mode === 'play' && coda.move) coda.move(...pos(e), api, e.buttons > 0); });
  cv.addEventListener('pointerup', (e) => { if (mode === 'play' && coda.up) coda.up(...pos(e), api); });

  async function check() {
    show(mapping, 30); if (!qs) { qs = await questions(x, st.tier() === 1 ? 2 : 3, st.tier()); if (gone || step_() !== 'check') return; }
    if (!qs.length) { next(); return; }
    qi = Math.min(qi, qs.length - 1); one();
    function one() {
      clear(words); words.scrollTop = 0; const box = el('div'); words.append(el('p.kick', qs.length > 1 ? `one more look, ${qi + 1} of ${qs.length}` : 'one more look'), box);
      const more = qi < qs.length - 1, on = () => { if (more) { qi++; one(); } else next(); };
      const k = ask(box, qs[qi], (first) => { if (!first) clean = false; audio.blip(first ? 990 : 660); footer(more ? 'Next' : 'Keep it', on); $('[data-next]', foot).focus({ preventScroll: true }); $('.why', box).scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); });
      keyer = (e) => k.key(e); footer(null, null, { right: el('button.fu-btn.fu-btn--ghost.next', { onclick: on, 'data-next': '' }, 'Skip this one') });
    }
  }

  function keep() {
    show(mapping, 30); const h = sp.hamming || {};
    const line = (k, v) => v ? el('div', el('dt', k), el('dd', { html: esc(v) })) : '';
    words.append(el('p.kick', 'the part to keep'), el('h2', x.label), el('dl.www', line('What', h.what || x.plain), line('When', h.when), line('Why', h.why)));
    const own = el('textarea.fu-input', { rows: 2, placeholder: 'Your own words, if you like. Recall will show them back to you.', 'aria-label': 'In your own words' }); own.value = notes.own; own.oninput = () => { notes.own = own.value; hold(); };
    words.append(own);
    if ((sp.where_else || []).length) words.append(el('details', el('summary', 'The same trick somewhere else'), el('ul', sp.where_else.map((w) => el('li', { html: esc(w) })))));
    const doors = [];
    (x.build || []).slice(0, 2).forEach((b) => doors.push(['build', 'Build it in Python', names[b] || 'three minutes, in the browser', '#build/' + b]));
    if (x.film) doors.push(['play', 'The long film', 'two to three minutes', () => frameUp('intuition/' + x.film, x.label)]);
    (x.lab || []).slice(0, 1).forEach((l) => doors.push(['lab', 'See it in a real GPT-2', l.name, `lab/index.html?from=idea/${id}#tool/${l.id}`]));
    if (x.case) doors.push(['search', 'When it went wrong for real', 'a case study', '#read/cases/' + x.case]);
    if (x.pack) doors.push(['library', 'The long read', x.pack[1], '#read/' + x.pack[0]]);
    const say = `I am learning technical AI alignment with the TARA and ARENA curriculum and just met the idea "${x.label}" (${x.plain}). Talk it through with me: start by asking me to explain it in my own words, then sharpen my intuition with one accurate everyday analogy at a time, and only bring in the maths once the picture is right.`;
    doors.push(['recall', 'Talk it through with Claude', 'opens claude.ai in a new tab', 'https://claude.ai/new?q=' + encodeURIComponent(say)]);
    const sec = L.sections[x.sec]; if (sec) doors.push(['path', 'ARENA\u2019s own exercises', x.sec.slice(1, -1) + ' ' + sec.title, `https://learn.arena.education/${ARENA[sec.ch]}/`]);
    words.append(el('details.go-on', el('summary', 'Go further'), el('div.doorgrid', doors.map(([i, a, b, h]) => typeof h === 'function' ? el('button.more', { onclick: h }, icon(i), el('span', el('b', a), el('small', b))) : el('a.more', { href: h, ...(/^https/.test(h) ? { target: '_blank', rel: 'noopener' } : {}) }, icon(i), el('span', el('b', a), el('small', b)))))));
    const chips = (list) => list.map((i) => st.idea(i)).filter(Boolean).slice(0, 6).map((y) => el('a.chip' + (st.isDone(y.id) ? '.on' : ''), { href: '#idea/' + y.id, title: y.plain }, y.label));
    const lean = chips(x.pre), opens = chips(x.next); if (lean.length || opens.length) words.append(el('div.links2', lean.length ? el('div', el('h3', 'Leans on'), lean) : '', opens.length ? el('div', el('h3', 'Opens up'), opens) : ''));
    if (sp.credit) words.append(el('p.fine', sp.credit));
    const lit = (shaky) => { const v = own.value.trim(), was = st.isDone(id), r = st.light(id, { shaky, own: v || undefined }); if (!was || r.arrived) st.session.set('tara.lit', id); audio.blip(1175); if (r.arrived) st.session.set('tara.arrived', id); go('#path'); };
    footer(null, null, { mid: el('button.fu-btn.fu-btn--ghost.maybe', { onclick: () => lit(true) }, 'Come back to this'), right: el('button.fu-btn.fu-btn--big.next', { onclick: () => lit(false), 'data-next': '' }, st.isDone(id) ? 'Still clear' : 'I\u2019ve got this') });
    if (!clean) words.append(el('p.quiet', '\u201cCome back to this\u201d marks it done too, and brings it back tomorrow.'));
  }

  /* ------------------------------------------------ words you can tap, pages you can open */
  function link(node) {
    let n = 0; const seen = new Set([id]);
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), texts = []; while (walk.nextNode()) if (!walk.currentNode.parentElement.closest('code')) texts.push(walk.currentNode);
    for (let tx of texts) for (let m; n < 3 && (m = terms(L).exec(tx.data));) {
      const y = L.by[terms.map[m[0].toLowerCase()]]; if (!y || seen.has(y.id)) { tx = tx.splitText(m.index + m[0].length); continue; }
      seen.add(y.id); n++; const hit = tx.splitText(m.index); tx = hit.splitText(m[0].length);
      hit.replaceWith(el('button.term', { onclick: (e) => pop(e.currentTarget, y) }, m[0]));
    }
  }
  function pop(at, y) {
    $('.pop')?.remove(); const p = el('div.pop', { role: 'dialog', 'aria-label': y.label }, el('b', y.label), el('p', y.plain), el('a.link', { href: '#idea/' + y.id }, `Open it, ${y.min} min`));
    words.append(p); const r = at.getBoundingClientRect(), w = words.getBoundingClientRect(); p.style.top = r.bottom - w.top + words.scrollTop + 8 + 'px';
    setTimeout(() => addEventListener('pointerdown', function off(e) { if (!p.contains(e.target)) { p.remove(); removeEventListener('pointerdown', off); } }), 0);
  }
  function frameUp(src, title) {
    stop(); audio.pause(true); if (voice) speechSynthesis.cancel();
    const d = el('dialog.sheet', { 'aria-label': title }, el('div.sheet__top', el('b', title), el('button.fu-iconbtn', { 'aria-label': 'Close', onclick: () => d.close() }, icon('close'))), el('iframe', { src, title, allow: 'autoplay; fullscreen' }));
    history.pushState({ sheet: 1 }, ''); let popped = false; const pop_ = () => { popped = true; d.close(); }; addEventListener('popstate', pop_);        // Back closes the sheet, not the idea
    d.onclose = () => { removeEventListener('popstate', pop_); if (!popped && history.state && history.state.sheet) history.back(); d.remove(); if (!gone) { start(); if (st.pref('music')) audio.pause(false); } }; root.append(d); d.showModal();
  }

  const back_ = was ? steps.findIndex(([k]) => k === was.step) : 0; max = Math.max(0, back_);
  tool(); to(Math.max(0, back_), false, was ? Math.min(was.scene || 0, scenes.length - 1) : 0); start();
  return {
    id, title: x.label, stay() { return false; },
    key(e) {
      const f = document.activeElement, onBtn = f && f.matches && f.matches('button,a,input,summary') && f !== document.body;
      if (e.key === 'ArrowRight') { e.preventDefault(); ($('[data-next]', foot))?.click(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
      else if ((e.key === 'Enter' || e.key === ' ') && !onBtn && !(step_() === 'check' && !$('.settled', words))) { e.preventDefault(); $('[data-next]', foot)?.click(); }
      else if (e.key === 'Escape') { if ($('.pop')) $('.pop').remove(); else go('#path/w' + x.w); } else if (keyer) keyer(e);
    },
    setTier() { if (step_() === 'story') { const s = lt; story(); lt = s; } else if (step_() === 'play') { $('.cap', words).innerHTML = (coda.caption || {})[st.tier()] || ''; } else if (step_() === 'check') { qs = null; qi = 0; to(step); } },
    destroy() { gone = true; stop(); ro.disconnect(); document.removeEventListener('visibilitychange', vis); if (voice) speechSynthesis.cancel(); audio.pause(true); },
  };
}

export const names = {}; fetch('app/bench/index.json').then((r) => r.json()).then((j) => j.exercises.forEach((e) => { names[e.id] = `${e.title}, ${e.minutes} min`; })).catch(() => {});

/* every idea's name and nicknames, longest first; common words are left alone */
const PLAINWORDS = new Set(['attention', 'heads', 'agent', 'solver', 'scorer', 'sampling', 'model', 'token', 'tokens', 'layer', 'reward', 'policy', 'state', 'action', 'value', 'values', 'dataset', 'return', 'returns', 'episode', 'environment', 'steering', 'patching', 'linear', 'module', 'modules', 'broadcast', 'features', 'feature', 'judge', 'grader', 'hooks', 'probe', 'project', 'talk', 'paper', 'repeat', 'block', 'blocks', 'stride', 'strides', 'react', 'inspect', 'reinforce', 'cache', 'circuit', 'circuits', 'momentum', 'advantage', 'baseline', 'padding', 'interference', 'superposition', 'embedding', 'temperature']);
function terms(L) {
  if (!terms.re) { terms.map = {}; for (const y of L.ideas) for (const a of [y.label, ...(y.aka || [])]) { const k = a.toLowerCase(); if (k.length > 4 && !PLAINWORDS.has(k) && !(k in terms.map)) terms.map[k] = y.id; }
    terms.re = new RegExp('(?<![\\w-])(?:' + Object.keys(terms.map).sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\w-])', 'i'); }
  return terms.re;
}
