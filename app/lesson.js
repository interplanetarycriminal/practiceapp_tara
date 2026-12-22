/* app/lesson.js: a lesson you do. One working picture on the left, the same at every depth; three different lessons on the right.
     Plain       start the engine:  work the picture, one small move at a time, no symbols
     Generalist  use the part:      the same numbers as code, the shapes, the trap
     Expert      take it apart:     one page. The long way, what was removed, what is left, what breaks, how to prove it
   Content is in app/lessons/<file>.js and docs/LESSON-SPEC.md says how to write one. */
import { el, $, clear, icon, reduced } from './ui.js';
import { questions, ask } from './ask.js';
import { dial } from './lessons/kit.js';
import { PRIMERS } from './lessons/index.js';
import { evidence } from './lessons/evidence.js';
import { names } from './idea.js';

const NAME = ['', 'Plain', 'Generalist', 'Expert'], SAY = ['', 'start the engine', 'use the part', 'take it apart'];
const ARENA = ['chapter0_fundamentals', 'chapter1_transformer_interp', 'chapter2_rl', 'chapter3_llm_evals', 'chapter4_alignment_science'];
/* Our own text: **bold**, *stress*, `code`, [[refresher|words]] */
const mk = (s) => String(s).replace(/`([^`]+)`/g, (m, c) => `<code>${c.replace(/</g, '&lt;').replace(/\*/g, '&#42;')}</code>`).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^\w*])\*([^*\s][^*]*)\*(?![\w*])/g, '$1<em>$2</em>').replace(/\[\[(\w+)\|([^\]]+)\]\]/g, '<button class="term" data-primer="$1">$2</button>');
const val = (v, S) => (typeof v === 'function' ? v(S) : v);
/* comments sit as close as the longest line allows, so a block fits the panel */
const tidy = (text) => { const rows = String(text).split('\n').map((l) => { const m = /^(.*?\S)\s{2,}(#.*)$/.exec(l); return m ? [m[1], m[2]] : [l]; }), w = Math.max(...rows.filter((r) => r[1]).map((r) => r[0].length), 0), fits = rows.every((r) => !r[1] || w + 2 + r[1].length <= 50); return rows.map((r) => (r[1] ? (fits ? r[0].padEnd(w) : r[0]) + '  ' + r[1] : r[0])).join('\n'); };
const codeBox = (text) => { text = tidy(text); const p = el('pre.code'); p.innerHTML = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').split('\n').map((l) => l.replace(/(#.*)$/, '<i>$1</i>')).join('\n'); return p; };

export async function mount(view, { L, st, go, arg: id, mod }) {
  const x = st.idea(id), act = L.acts[L.weeks[x.w].act]; let gone = false;
  const stage = el('div.stage.desk'), sky = el('canvas', { 'aria-hidden': 'true' }), words = el('div.words'), foot = el('div.foot'), rail = el('ol.rail');
  const root = el('article.player.lesson', { 'data-act': act.id }, el('header.ptop', el('a.up', { href: '#path/w' + x.w, title: 'Back to week ' + x.w }, icon('left'), el('span', `Week ${x.w}`)), el('div.ttl', el('b', x.label), el('span', x.title)), rail), stage, el('section.side2', words, foot));
  clear(view).append(root); stage.append(sky);
  const paintSky = () => { const r = stage.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), F = window.IFilm, c = sky.getContext('2d'); sky.width = r.width * d; sky.height = r.height * d; c.scale(d, d); if (F) { F.sky(c, r.width, r.height); F.stars(c, r.width, r.height, 0, 'lesson' + id, 26); } };
  const ro = new ResizeObserver(paintSky); ro.observe(stage);

  /* ---- the picture: rebuilt only when the kind of picture changes */
  let S = {}, pic = null, kind = null, host = null, watch = null;
  const set = (patch) => { S = Object.assign(S, patch); pic && pic(); watch && watch(); };
  function picture(k, state) { for (const key in S) delete S[key]; Object.assign(S, structuredClone(state)); if (k !== kind) { host && host.remove(); host = el('div.lbh'); stage.append(host); kind = k; pic = k(host, S, set); } pic(); }

  /* ---- one run of beats, used by the lesson itself and by a refresher opened from inside it */
  let steps = [], at = 0, level = st.tier(), inner = null; const doneAt = new Set(), was = st.place(id); let own = (was && was.own) ?? (st.state().done[id] || {}).own ?? '';
  const hold = () => { if (!inner) st.hold({ id, step: 'lesson', scene: at, tier: level, own, where: level === 3 ? 'the expert page' : `step ${at + 1} of ${steps.length}` }); };
  function build() {
    const t = level === 2 ? mod.use : mod.plain;
    steps = level === 3 ? [['page', mod.nail]] : [['aim', t.aim], ...t.beats.map((b) => ['beat', b]), ['beat', { ...t.challenge, last: 1 }], ['keep', t.keep]];
    doneAt.clear(); at = was && was.tier === level && was.step === 'lesson' ? Math.min(was.scene || 0, steps.length - 1) : 0;
  }
  const move = (i) => { at = Math.max(0, Math.min(steps.length - 1, i)); show(); };
  const button = (label, fn, ghost) => el('button.fu-btn' + (ghost ? '.fu-btn--ghost' : '.fu-btn--big') + '.next', { onclick: fn, 'data-next': '' }, label);
  function dots() {
    clear(rail); if (steps.length < 2) return;
    rail.append(...steps.map(([k, b], i) => el('li', el('button', { 'aria-label': k === 'aim' ? 'Where this goes' : k === 'keep' ? 'Keep it' : b.h, title: k === 'aim' ? 'Where this goes' : k === 'keep' ? 'Keep it' : b.h, 'aria-current': i === at ? 'step' : null, class: doneAt.has(i) || i < at ? 'done' : null, onclick: () => move(i) }, el('i', doneAt.has(i) && i !== at ? icon('check') : k === 'aim' ? '\u2022' : k === 'keep' ? icon('recall') : String(i))))));
  }
  function show() {
    const [k, b] = steps[at]; watch = null; words.dataset.k = k; root.dataset.k = k; clear(words); words.scrollTop = 0; clear(foot); dots();
    ({ aim, beat, keep, page })[k](b); hold();
    const h = $('h2', words); if (h && at) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  const backBtn = () => el('button.fu-iconbtn.back', { 'aria-label': 'Back', onclick: () => (at ? move(at - 1) : inner ? inner.close() : go('#path/w' + x.w)) }, icon('left'));

  function aim(a) {
    if (inner) picture(a.pic || mod.pic, { ...mod.state, ...a.set }); else picture(evidence, mod.stake.pic);
    words.append(el('p.kick', inner ? 'a one-minute refresher' : `${NAME[level]}: ${SAY[level]}`), el('h2', a.h), el('p.cap', { html: mk(inner ? a.p : mod.stake.p[level]) }), inner ? '' : source());
    if (a.can) words.append(el('div.can', el('h3', 'When you\u2019re done you can'), el('ul', a.can.map((c) => el('li', { html: mk(c) })))));
    const lean = (a.leans || []).map((p) => PRIMERS[p] ? el('button.chip', { onclick: () => primer(p) }, PRIMERS[p].name) : el('a.chip' + (st.isDone(p) ? '.on' : ''), { href: '#idea/' + p }, st.idea(p).label));
    if (lean.length) words.append(el('div.lean', el('h3', 'It leans on these. Tap one if it feels shaky.'), el('div', lean)));
    foot.append(backBtn(), el('span'), button('Start', () => move(at + 1)));
  }
  const source = () => el('p.fine.src', 'From ', el('a', { href: mod.stake.src[1], target: '_blank', rel: 'noopener' }, mod.stake.src[0]));
  function beat(b) {
    picture(b.pic || mod.pic, { ...mod.state, ...b.set });
    const code = b.code ? el('div') : null, after = el('div.after', { 'aria-live': 'polite', hidden: true }), doBox = el('div.do'), i = at;
    let settled = false;
    const lastBeat = () => (steps[at + 1] || [])[0] === 'keep' || at === steps.length - 1;
    const footer = (ok) => clear(foot).append(backBtn(), el('span'), button(ok ? (at === steps.length - 1 ? 'Back to the lesson' : lastBeat() ? 'Keep it' : 'Next') : 'Skip ahead', () => (at === steps.length - 1 && inner ? inner.close() : move(at + 1)), !ok));
    const settle = () => { if (settled) return; settled = true; doneAt.add(i); after.hidden = false; after.innerHTML = mk(val(b.after, S)); doBox.classList.add('ok'); dots(); footer(true); after.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); };
    words.append(el('p.kick', b.last && !inner ? 'your turn, no hints' : `${at} of ${steps.length - (inner ? 1 : 2)}`), el('h2', b.h), el('p.cap', { html: mk(b.p) }));
    if (code) words.append(code);
    if (b.pick) {
      const box = el('div.opts'); doBox.append(el('p', { html: mk(b.pick.q) }), box);
      b.pick.a.map((t, j) => [t, j]).sort(() => Math.random() - .5).forEach(([t, j]) => box.append(el('button.opt', { onclick: (e) => { if (settled) return; if (j) { e.currentTarget.classList.add('no'); e.currentTarget.disabled = true; hint.innerHTML = mk(b.pick.no || 'Not this one. Have another look.'); } else { e.currentTarget.classList.add('yes'); clear(hint); settle(); } } }, el('span', { html: mk(t) }))));
      const hint = el('p.quiet', { 'aria-live': 'polite' }); doBox.append(hint);
    } else {
      doBox.append(el('p', { html: mk(b.do) }));
      const acts = (b.acts || []).map(([label, fn, off]) => { const k = el('button.fu-btn', { onclick: () => { const p = fn(S); if (p) set(p); } }, label); k._off = off; return k; });
      const help = b.solve ? el('button.link', { onclick: () => set(val(b.solve, S)) }, 'Show me') : null;
      if (acts.length || help) doBox.append(el('div.acts', acts, help));
      doBox._acts = acts;
      if (S.slider) { const [label, max, by] = S.slider, d = dial(label, () => S.lr, (v) => set({ lr: v }), { min: by, max, step: by }); doBox.insertBefore(el('label.stepsize', el('span', label), d.node), doBox.children[1] || null); doBox._dial = d; d.up(); }
    }
    words.append(doBox, after); footer(false);
    watch = () => { doBox._dial?.up(); if (code) clear(code).append(codeBox(b.code(S))); (doBox._acts || []).forEach((k) => { if (k._off) k.disabled = k._off(S); }); if (!settled && b.done && b.done(S)) settle(); else if (settled && b.live) after.innerHTML = mk(val(b.after, S)); };
    if (code) clear(code).append(codeBox(b.code(S)));
  }
  function keep(k) {
    picture(mod.pic, { ...mod.state, ...(k.set || {}) });
    const line = (a, b) => (b ? el('div', el('dt', a), el('dd', { html: mk(b) })) : '');
    words.append(el('p.kick', 'the part to keep'), el('h2', x.label), el('dl.www', line('What', k.what), line('When', k.when), line('Why', k.why)), k.names ? el('p.names', { html: mk(k.names) }) : '', el('div.today', el('h3', 'Use it today'), el('p', { html: mk(k.today) })), el('ol.sight', { 'aria-label': 'How this helps make AI safe' }, mod.stake.sight.map((t) => el('li', { html: mk(t) }))));
    finish();
  }
  const link = ([i, a, b, h]) => (typeof h === 'function' ? el('button.more', { onclick: h }, icon(i), el('span', el('b', a), el('small', b))) : el('a.more', { href: h, ...(/^https/.test(h) ? { target: '_blank', rel: 'noopener' } : {}) }, icon(i), el('span', el('b', a), el('small', b))));
  function finish() {
    const doors = [];
    (x.build || []).slice(0, 2).forEach((b) => doors.push(['build', 'Build it in Python', names[b] || 'three minutes, in the browser', '#build/' + b]));
    (x.lab || []).slice(0, 1).forEach((l) => doors.push(['lab', 'See it in a real GPT-2', l.name, `lab/index.html?from=idea/${id}#tool/${l.id}`]));
    doors.push(['play', 'The story version', 'the same idea, told as a scene', `#idea/${id}/film`]);
    if (x.pack) doors.push(['library', 'The long read', x.pack[1], '#read/' + x.pack[0]]);
    const sec = L.sections[x.sec]; if (sec) doors.push(['path', 'ARENA\u2019s own exercises', x.sec.slice(1, -1) + ' ' + sec.title, `https://learn.arena.education/${ARENA[sec.ch]}/`]);
    if (level < 3) { const own_ = el('textarea.fu-input', { rows: 2, placeholder: 'Your own words, if you like. Recall will show them back to you.', 'aria-label': 'In your own words' }); own_.value = own; own_.oninput = () => { own = own_.value; hold(); }; words.append(own_); }
    const more = el('details', el('summary', 'One or two questions on it')), qb = el('div'); more.append(qb); more.ontoggle = async () => { if (!more.open || qb.firstChild) return; const qs = await questions(x, 2, level); if (gone) return; if (!qs.length) { qb.append(el('p.quiet', 'None written yet.')); return; } let q = 0; const one = () => { const host_ = el('div'); clear(qb).append(host_); ask(host_, qs[q], () => { if (q < qs.length - 1) qb.append(el('button.fu-btn', { onclick: () => { q++; one(); } }, 'Another')); }); }; one(); };
    words.append(more, el('details.go-on', { open: level === 3 }, el('summary', 'Go further'), el('div.doorgrid', doors.map(link))));
    const chips = (level === 3 ? mod.nail.next : x.next || []).map((i) => st.idea(i)).filter(Boolean).slice(0, 5).map((y) => el('a.chip' + (st.isDone(y.id) ? '.on' : ''), { href: '#idea/' + y.id, title: y.plain }, y.label)); if (chips.length) words.append(el('div.links2', el('div', el('h3', 'Opens up'), chips)));
    const lit = (shaky) => { const first = !st.isDone(id), r = st.light(id, { shaky, own: own.trim() || undefined }); if (first || r.arrived) st.session.set('tara.lit', id); if (r.arrived) st.session.set('tara.arrived', id); go('#path'); };
    clear(foot).append(backBtn(), el('button.fu-btn.fu-btn--ghost.maybe', { onclick: () => lit(true) }, 'Come back to this'), button(st.isDone(id) ? 'Still clear' : 'I\u2019ve got this', () => lit(false)));
  }
  /* ---- the expert page: everything at once, nothing to click through */
  function page(p) {
    picture(mod.pic, { ...mod.state, ...p.set });
    const tab = el('div.gens', { role: 'tablist', 'aria-label': 'Three builds of the same thing' }), body = el('div.gen');
    const pick = (i) => { [...tab.children].forEach((b, j) => b.setAttribute('aria-selected', String(i === j))); const g = p.builds[i]; clear(body).append(codeBox(g.code), el('p', { html: mk(g.p) })); };
    tab.append(...p.builds.map((g, i) => el('button', { role: 'tab', onclick: () => pick(i) }, el('b', String(i + 1)), g.name)));
    words.append(el('p.kick', `${NAME[3]}: ${SAY[3]}`), el('p.one', { html: mk(p.one) }), el('p.cap.small', { html: mk(mod.stake.p[3]) }), source(), el('h3', 'Three builds, one engine'), tab, body, el('h3', 'Why it holds'), ...p.why.map((t) => el('p.cap.small', { html: mk(t) })), el('h3', 'What breaks'), el('ul.breaks', p.breaks.map((t) => el('li', { html: mk(t) }))), el('h3', 'Prove it'), codeBox(p.prove)); pick(0); finish();
  }
  /* ---- a refresher opens on top and gives the place back untouched */
  function primer(pid) {
    if (inner) return; const keepS = structuredClone(S), keepK = kind, kids = [...words.childNodes], feet = [...foot.childNodes], scroll = words.scrollTop, w0 = watch, a0 = at, s0 = steps, d0 = [...doneAt], dk = words.dataset.k, title = $('.ttl b', root), m = PRIMERS[pid];
    inner = { close() { inner = null; steps = s0; at = a0; doneAt.clear(); d0.forEach((d) => doneAt.add(d)); title.textContent = x.label; words.dataset.k = root.dataset.k = dk; clear(words).append(...kids); clear(foot).append(...feet); picture(keepK, keepS); watch = w0; watch && watch(); dots(); words.scrollTop = scroll; root.classList.remove('inner'); $('[data-next]', foot)?.focus({ preventScroll: true }); } };
    root.classList.add('inner'); title.textContent = m.name; steps = [['aim', m.aim], ...m.beats.map((b) => ['beat', { pic: m.pic, ...b, set: { ...m.state, ...b.set } }])]; steps[0][1] = { ...m.aim, pic: m.pic, set: { ...m.state } }; doneAt.clear(); at = 0; show();
  }
  words.addEventListener('click', (e) => { const b = e.target.closest('[data-primer]'); if (b) primer(b.dataset.primer); });

  build(); show();
  return {
    id, title: x.label, stay() { return false; },
    key(e) { const f = document.activeElement, on = f && f.matches && f.matches('button,a,input,summary,[role=application]'); if (e.key === 'Escape') { inner ? inner.close() : go('#path/w' + x.w); } else if (!on && (e.key === 'ArrowRight' || e.key === 'Enter')) { e.preventDefault(); $('[data-next]', foot)?.click(); } else if (!on && e.key === 'ArrowLeft') { e.preventDefault(); $('.back', foot)?.click(); } },
    setTier() { if (inner) inner.close(); level = st.tier(); build(); show(); },
    destroy() { gone = true; ro.disconnect(); },
  };
}
