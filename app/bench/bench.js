/* The Build bench: rebuild the one small function at the heart of an idea, and see your tensor beside the target.
   mountBench(host, { id, tier, onDone(id), onBack(), onIdea(ideaId), open?(id) }) -> { destroy(), setTier(n) }
   mountBenchList(host, { line, done:Set, open(id) }) -> { destroy() } */
import { warm, run, stop, listen } from './runtime.js';
import { makeEditor, paintAll, fit } from './editor.js';
import { draw, scale, compare, boxes, shapeText, fmt } from './draw.js';

const KEY = 'tara.bench.v1';
const url = (p) => new URL(p, import.meta.url);
const files = new Map();
const json = (p) => {
  if (!files.has(p)) {
    const got = fetch(url(p)).then((r) => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); });
    got.catch(() => files.delete(p));
    files.set(p, got);
  }
  return files.get(p);
};
const text = (x) => (Array.isArray(x) ? x.join('\n') : x || '');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let styled = null;
function css() {
  if (styled) return styled;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = url('bench.css');
  l.dataset.bn = '';
  styled = new Promise((ok) => { l.onload = l.onerror = ok; setTimeout(ok, 4000); });
  document.head.append(l);
  return styled;
}
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (f) => { const d = load(); d.drafts = d.drafts || {}; f(d); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private window: drafts last as long as the page */ } };

const LAMP = '<svg class="bn-bulb" viewBox="0 0 32 32" aria-hidden="true"><path class="bn-glow" d="M16 1v4M4.5 5.5l3 3M27.5 5.5l-3 3M1.5 16h4M30.5 16h-4"/><path class="bn-glass" d="M16 7a8.5 8.5 0 0 0-4.6 15.6V25h9.200v-2.400A8.5 8.5 0 0 0 16 7z"/><path class="bn-cap" d="M12.5 28.500h7"/></svg>';
const PLAY = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.500v13l10.5-6.500z" fill="currentColor"/></svg>';
const BACK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export async function mountBench(host, opts) {
  const { id, onDone = () => {}, onBack = () => {}, onIdea = () => {}, open } = opts;
  let tier = String(opts.tier || 2);
  const dressed = css();
  host.innerHTML = '<div class="bn-root"><p class="bn-wait">setting out the tools...</p></div>';
  const root = host.firstElementChild;
  let gone = false;
  warm();
  let ex; let baked; let index;
  try {
    [ex, baked, index] = await Promise.all([json(`ex/${id}.json`), json(`want/${id}.json`).catch(() => null), json('index.json').catch(() => ({ exercises: [] })), dressed]);
  } catch {
    root.innerHTML = '<div class="bn-oops"><p>that exercise did not open. it may not be saved for offline yet.</p><button type="button" class="fu-btn">Back to Build</button></div>';
    root.querySelector('button').onclick = () => onBack();
    return { destroy() { host.innerHTML = ''; }, setTier() {} };
  }
  if (gone) return { destroy() {}, setTier() {} };

  const list = index.exercises || [];
  const me = list.find((x) => x.id === id) || {};
  const next = list[list.findIndex((x) => x.id === id) + 1];
  // how many characters fit on a line, so comments can be laid out to suit
  const wideRoot = root.clientWidth;
  const room = Math.max(28, Math.floor(wideRoot >= 860 ? ((wideRoot - 74) * 0.47 - 66) / 9.02 : (wideRoot - 78) / 9.62));
  const starter = fit(text(ex.starter), room);
  const draft = (load().drafts || {})[id];
  let want = baked;
  let last = null;          // the last result from Python
  let hints = 0;
  let busy = false;
  let tries = 0;
  let done = false;

  root.innerHTML = `
    <header class="bn-head">
      <button type="button" class="fu-btn fu-btn--ghost fu-btn--small bn-back">${BACK}Build</button>
      <span class="fu-plate bn-plate">week ${ex.week}</span>
      <span class="bn-min">about ${ex.minutes} min</span>
      <button type="button" class="fu-btn fu-btn--link bn-idea" title="Open the idea behind this">the idea: ${esc(me.ideaTitle || me.ideaLabel || ex.idea)}</button>
    </header>
    <div class="bn-cols">
      <div class="bn-left">
        <section class="bn-brief"><h1>${esc(ex.title)}</h1><p class="bn-say"></p><p class="bn-why"><b>Where it lives</b> ${esc(ex.why)}</p></section>
        <section class="bn-stage" aria-label="Pictures"></section>
      </div>
      <div class="bn-right">
        <section class="bn-code" aria-label="Your code">
          <div class="bn-bar"><span class="bn-bar-t">your function</span><span class="bn-py" role="status"></span></div>
          <div class="bn-edhost"></div>
          <div class="bn-keys" aria-label="Code keys">${[['tab', 'tab'], ['()', '( )'], ['[]', '[ ]'], [':', ':'], [',', ','], ['=', '='], ['@', '@'], ['-', '−'], ['*', '*'], ['/', '/'], ['_', '_'], ['.', '.'], ['"', '"']].map(([k, t]) => `<button type="button" data-k='${k}'>${t}</button>`).join('')}</div>
        </section>
        <div class="bn-act">
          <button type="button" class="fu-btn fu-btn--big bn-run">${PLAY}<span>Run</span></button>
          <button type="button" class="fu-btn bn-hint">Hint</button>
          <button type="button" class="fu-btn fu-btn--big bn-next" hidden></button>
          <kbd class="fu-kbd bn-kbd">${/Mac|iP/.test(navigator.platform || '') ? '⌘' : 'Ctrl'} Enter</kbd>
          <div class="bn-dots" aria-hidden="true">${ex.checks.map(() => `<i>${LAMP}</i>`).join('')}</div>
        </div>
        <ul class="bn-lamps">${ex.checks.map((c, i) => `<li><button type="button" class="bn-lamp" data-i="${i}">${LAMP}<span>${esc(c.name)}</span></button></li>`).join('')}</ul>
        <div class="bn-msg" aria-live="polite"></div>
        <div class="bn-help"></div>
        <div class="bn-more"><button type="button" class="fu-btn fu-btn--link bn-way" hidden>Show me one way</button><button type="button" class="fu-btn fu-btn--link bn-again">Start again</button></div>
      </div>
    </div>`;
  const $ = (q) => root.querySelector(q);
  const stage = $('.bn-stage');
  const msg = $('.bn-msg');
  const say = () => { $('.bn-say').textContent = ex.brief[tier] || ex.brief['2']; };
  say();

  const ed = makeEditor($('.bn-edhost'), {
    value: draft || starter,
    label: 'Your Python code. Tab indents; press Escape then Tab to leave.',
    onChange: (v) => save((d) => { if (v === starter) delete d.drafts[id]; else d.drafts[id] = v; }),
    onRun: () => go(),
  });
  $('.bn-keys').addEventListener('pointerdown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  $('.bn-keys').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ed.type(b.dataset.k); });

  // ---- pictures -------------------------------------------------------------------------------

  const panel = (name, cls = '') => {
    const f = document.createElement('figure');
    f.className = `bn-panel ${cls}`;
    f.innerHTML = `<figcaption>${name}</figcaption><div class="bn-pic"></div>`;
    return f;
  };
  let wide = 0;

  function paintStage(fresh) {
    const W = stage.clientWidth - 32;
    if (W < 40) return;
    wide = stage.clientWidth;
    stage.innerHTML = '';
    stage.classList.toggle('is-fresh', !!fresh && !calm());
    const pairs = ex.shows.filter((x) => !x.given).length;
    const phone = W < 480;
    ex.shows.forEach((spec, i) => {
      const w = want && want[i];
      const block = document.createElement('div');
      block.className = 'bn-show';
      const given = !!spec.given;
      const cols = w && w.shape ? w.shape[w.shape.length - 1] : 1;
      const long = (spec.kind === 'heat' && cols > 14) || spec.kind === 'bars' || spec.kind === 'line' || (spec.kind === 'text' && !!w && w.t === 'text' && w.data.some((t) => t.length > 24));
      const stack = phone && long;
      const side = given && !(long && phone) && !(spec.kind === 'heat' && (cols > 8 && phone && spec.cols));     // words beside the picture
      const width = given ? (side ? Math.floor(W * (phone ? 0.52 : 0.5)) : W) : stack ? W : Math.floor((W - 20) / 2);
      const tall = given ? (phone ? 150 : 172) : phone ? (stack ? 120 : 230) : pairs > 1 ? 180 : ex.shows.length > 1 ? 236 : 300;
      block.innerHTML = given
        ? `<div class="bn-pic"></div><div class="bn-words"><p class="bn-lab">what you start with</p><h2>${esc(spec.title)}</h2><p class="bn-note">${esc(spec.note || '')}</p></div>`
        : `<h2>${esc(spec.title)}</h2><div class="bn-pair${stack ? ' is-stack' : ''}"></div><p class="bn-note">${esc(spec.note || '')}</p>`;
      if (given) block.classList.add('is-given', ...(side ? ['is-side'] : []));
      const pair = block.querySelector('.bn-pair') || block.querySelector('.bn-pic');
      const note = block.querySelector('.bn-note');
      stage.append(block);
      if (!w || w.t === 'error') { pair.innerHTML = '<p class="bn-soon">the target picture is on its way...</p>'; return; }
      const wantOnly = w.t === 'array' ? scale(spec.range, w) : null;
      const base = { width, tall, scale: wantOnly, maxCell: 54 };
      if (given) {
        pair.append(draw(w, spec, base));
        return;
      }
      const m = last && last.shows[i];
      const c = m && m.t !== 'error' && m.t !== 'none' ? compare(m, w) : null;
      const pm = panel('yours', 'is-mine');
      const pw = panel('the target', 'is-want');
      const read = (a) => {
        if (!a) { note.textContent = spec.note || ''; note.classList.remove('is-read'); return; }
        const at = a.one ? a.col : `${a.row}, ${a.col}`;
        note.innerHTML = `<b>${esc(at)}</b> ${c && c.drawn ? `yours ${fmt(m.data[a.k])} · ` : ''}target ${fmt(w.data[a.k])}`;
        note.classList.add('is-read');
      };
      // on a phone the two grids share one set of row names, so the cells can be bigger
      const names = spec.kind === 'heat' && phone && w.shape && w.shape.length === 2 && (w.rows || spec.rows);
      if (names && !spec.loose && !stack) {
        const left = Math.min(W * 0.34, Math.max(...names.map((t) => t.length * 7)) + 8);
        base.cell = Math.min(54, (W - 14 - left - (spec.cols ? 28 : 0)) / (2 * cols));
        base.left = left;
        pair.classList.add('is-shared');
      }
      const tw = draw(w, spec, { ...base, left: base.cell ? 0 : undefined, onCell: read });
      pw.querySelector('.bn-pic').append(tw);
      const hold = pm.querySelector('.bn-pic');
      const foot = document.createElement('p');
      foot.className = 'bn-foot';
      if (c && c.drawn) {
        hold.append(draw(m, spec, { ...base, onCell: read, off: spec.loose ? null : c.off, ghost: w }));
        if (c.same) { pm.classList.add('is-same'); foot.innerHTML = `${TICK} that’s it`; }
        else if (spec.loose) foot.textContent = last.ok ? 'another order that works' : 'not this one yet';
        else foot.textContent = c.count && c.off.length <= 400 ? `${c.count === c.off.length ? 'every one differs' : `${c.count} of ${c.off.length} differ`}` : 'not the same yet';
        if (spec.loose && last.ok) pm.classList.add('is-same');
      } else if (c && c.shape) {
        hold.append(boxes([m, w], ['yours', 'wanted'], base));
        foot.textContent = 'the shape is different';
      } else {
        const e = document.createElement('div');
        e.className = 'bn-empty';
        e.innerHTML = `<span>${last ? (m && m.t === 'none' ? 'nothing came back' : 'nothing to draw yet') : 'yours lights up here'}</span>`;
        hold.append(e);
        requestAnimationFrame(() => { const b = tw.getBoundingClientRect(); if (b.height) { e.style.width = `${Math.max(110, Math.min(b.width, width))}px`; e.style.height = `${Math.max(60, b.height)}px`; } });
        foot.innerHTML = '&nbsp;';
      }
      const blankFoot = document.createElement('p');
      blankFoot.className = 'bn-foot';
      blankFoot.innerHTML = '&nbsp;';
      pm.append(foot);
      if (!stack) pw.append(blankFoot);
      // stacked bars on a phone: yours already carries the target as a dashed outline
      if (stack && c && c.drawn && (c.same || spec.kind === 'bars' || spec.kind === 'line')) {
        pair.append(pm);
        pm.querySelector('figcaption').textContent = c.same ? 'yours and the target' : 'yours, target dashed';
      } else pair.append(pm, pw);
    });
  }

  // ---- what happened --------------------------------------------------------------------------

  const note = (cls, html) => { msg.className = `bn-msg ${cls}`; msg.innerHTML = html; };
  const printed = (o) => (o ? `<details class="bn-out" open><summary>you printed</summary><pre>${esc(o)}</pre></details>` : '');

  function lamps(res) {
    root.querySelectorAll('.bn-lamp').forEach((b, i) => {
      const on = !!(res && res.checks[i] && res.checks[i].ok);
      b.classList.toggle('is-on', on);
      b.style.setProperty('--d', `${120 + i * 130}ms`);
      b.setAttribute('aria-label', `${ex.checks[i].name}: ${on ? 'lit' : 'not lit yet. show what to look at'}`);
      root.querySelectorAll('.bn-dots i')[i].classList.toggle('is-on', on);
    });
  }

  function lampHint(i) {
    const c = ex.checks[i];
    const r = last && last.checks[i];
    if (r && r.ok) { note('is-good', `<p><b>${esc(c.name)}.</b> This one is lit.</p>`); return; }
    const broke = r && r.error ? `<p class="bn-raw">${esc(r.error.kind)}: ${esc(r.error.msg)}</p>` : '';
    const said = r && r.say && !(/^shape is/.test(r.say) && msg.dataset.odd) ? `<p class="bn-raw">${esc(r.say)}</p>` : '';
    note('is-next', `<p><b>Next check: ${esc(c.name)}.</b> ${esc(c.hint)}</p>${said}${broke}${last ? printed(last.out) : ''}`);
  }

  function report(res) {
    const e = res.error;
    const odd = ex.shows.findIndex((x, i) => x.mine && res.shows[i] && res.want[i] && res.shows[i].t === 'array' && compare(res.shows[i], res.want[i]).shape);
    if (res.ok) { celebrate(res); return; }
    const lines = ed.get().split('\n');
    const gap = lines.findIndex((l) => /(^|[^.])\.\.\.($|[^.])/.test(l.replace(/#.*$/, '')));
    if (res.blank && gap >= 0 && !(e && /Syntax|Indentation/.test(e.kind))) {
      ed.mark(gap + 1);
      note('is-next', `<p><b>Line ${gap + 1} still has a ... to fill in.</b> Click it and type over it.</p>${printed(res.out)}`);
      return;
    }
    if (e) {
      ed.mark(e.line);
      const where = e.line ? `Line ${e.line}` : 'Python stopped';
      const code = e.line && lines[e.line - 1] ? `<pre class="bn-line">${paintAll(lines[e.line - 1].trim())}</pre>` : '';
      note('is-stop', `<p><b>${where}.</b> ${esc(e.plain || e.msg.replace(/\.*$/, '.'))}</p>${code}${e.plain ? `<p class="bn-raw">${esc(e.kind)}: ${esc(e.msg)}</p>` : `<p class="bn-raw">${esc(e.kind)}</p>`}${printed(res.out)}`);
      return;
    }
    const go1 = res.checks.findIndex((c) => !c.ok);
    msg.dataset.odd = odd >= 0 ? '1' : '';
    lampHint(go1);
    if (odd >= 0) msg.insertAdjacentHTML('afterbegin', `<p><b>The shape is different.</b> Yours is <code>${shapeText(res.shows[odd].shape)}</code>, the target is <code>${shapeText(res.want[odd].shape)}</code>.</p>`);
  }

  function celebrate(res) {
    const first = !done;
    done = true;
    root.classList.add('is-done');
    note('is-done', `
      <div class="bn-yay"><span class="bn-spark" aria-hidden="true"></span><span class="bn-spark" aria-hidden="true"></span><span class="bn-spark" aria-hidden="true"></span><h2>That’s it. Every check passes.</h2></div>
      <p class="bn-lab">the same thing in PyTorch</p><pre class="bn-torch">${paintAll(fit(text(ex.torch), room + 4))}</pre>
      <p class="bn-lab">try next</p><p class="bn-then">${esc(ex.then)}</p>${printed(res.out)}`);
    // the way on becomes the big button; Run stays, quieter, for playing with it
    $('.bn-run').classList.remove('fu-btn--big');
    $('.bn-hint').hidden = true;
    const n = $('.bn-next');
    n.hidden = false;
    n.innerHTML = next && open ? `<span>Next<small>${esc(next.title)}</small></span>` : '<span>Back to Build</span>';
    n.onclick = () => (next && open ? open(next.id) : onBack());
    if (first) onDone(id);
  }

  const small = () => root.clientWidth < 860;
  const look = (el) => { if (small()) el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); };

  let runT = 0;
  function setBusy(on) {
    busy = on;
    clearTimeout(runT);
    const b = $('.bn-run');
    b.classList.toggle('is-busy', on);
    b.innerHTML = on ? `<span class="bn-spin" aria-hidden="true"></span><span>Running</span>` : `${PLAY}<span>Run</span>`;
    if (on) runT = setTimeout(() => { b.innerHTML = '<span class="bn-spin" aria-hidden="true"></span><span>Stop</span>'; b.classList.add('can-stop'); }, 900);
    else b.classList.remove('can-stop');
  }

  async function go() {
    if (busy) { if ($('.bn-run').classList.contains('can-stop')) stop(); return; }
    const code = ed.get();
    setBusy(true);
    ed.mark(0);
    if (small()) ed.el.blur();
    const got = await run(ex, code);
    if (gone) return;
    setBusy(false);
    if (got.stopped) { note('is-next', '<p>Stopped. Your code is just as you left it.</p>'); return; }
    if (got.dead) {
      if (pyWasReady) { note('is-stop', '<p><b>Python fell over and has been restarted.</b> Nothing you wrote is lost. Run again when you are ready.</p>'); warm(); } else asleep();
      return;
    }
    tries += 1;
    $('.bn-way').hidden = false;
    if (got.timeout) {
      const at = code.split('\n').findIndex((l) => /^\s*while\b/.test(l));
      ed.mark(at + 1);
      lamps(null);
      note('is-stop', `<p><b>Still going after 8 seconds, so I stopped it.</b> ${at >= 0 ? `Look at the while on line ${at + 1}: does anything inside it ever make it end?` : 'Is there a loop that never ends, or a very big array?'}</p>`);
      look(msg);
      return;
    }
    last = got.res;
    want = last.want;
    root.classList.remove('is-done');
    paintStage(true);
    lamps(last);
    report(last);
    look(last.error || last.blank ? msg : stage);
  }

  // ---- help -----------------------------------------------------------------------------------

  const help = $('.bn-help');
  function hint() {
    if (hints >= ex.hints.length) return;
    const p = document.createElement('p');
    p.className = 'bn-nudge';
    p.innerHTML = `<b>${hints + 1}</b><span>${esc(ex.hints[hints])}</span>`;
    help.append(p);
    hints += 1;
    const b = $('.bn-hint');
    if (hints >= ex.hints.length) { b.disabled = true; b.textContent = 'That was the last hint'; $('.bn-way').hidden = false; } else b.textContent = `Another hint`;
    look(p);
  }
  function way() {
    if (help.querySelector('.bn-sol')) { help.querySelector('.bn-sol').remove(); $('.bn-way').textContent = 'Show me one way'; return; }
    const d = document.createElement('div');
    d.className = 'bn-sol';
    d.innerHTML = `<p class="bn-lab">one way to write it</p><pre class="bn-torch">${paintAll(fit(text(ex.solution), room + 4))}</pre><p class="bn-solnote">Reading a good answer is learning too. Type it yourself, or drop it in and change something.</p><button type="button" class="fu-btn">Put it in my editor</button>`;
    d.querySelector('button').onclick = () => { ed.set(fit(text(ex.solution), room)); };
    help.append(d);
    $('.bn-way').textContent = 'Hide it again';
    look(d);
  }

  let sure = 0;
  $('.bn-run').onclick = () => go();
  $('.bn-hint').onclick = hint;
  $('.bn-way').onclick = way;
  $('.bn-back').onclick = () => onBack();
  $('.bn-idea').onclick = () => onIdea(ex.idea);
  $('.bn-again').onclick = (e) => {
    const b = e.currentTarget;
    if (ed.get() === starter) { ed.blank(); return; }
    if (!sure) { b.textContent = 'Clear my code? Press once more'; sure = setTimeout(() => { sure = 0; b.textContent = 'Start again'; }, 3500); return; }
    clearTimeout(sure); sure = 0; b.textContent = 'Start again';
    ed.set(starter);
    last = null; lamps(null); note('', ''); paintStage(false); ed.blank();
  };
  $('.bn-lamps').addEventListener('click', (e) => { const b = e.target.closest('.bn-lamp'); if (b) lampHint(+b.dataset.i); });

  // ---- Python waking up -----------------------------------------------------------------------

  let pyWasReady = false;
  function asleep() {
    note('is-stop', '<p><b>Python did not start here.</b> If this is your first visit, it needs a connection once. After that it works offline.</p><p><button type="button" class="fu-btn bn-retry">Try again</button></p>');
    msg.querySelector('.bn-retry').onclick = () => { note('', ''); warm(); };
  }
  const deaf = listen((st) => {
    const p = $('.bn-py');
    if (!p) return;
    p.dataset.phase = st.phase;
    p.style.setProperty('--p', `${(st.step / st.of) * 100}%`);
    p.textContent = st.phase === 'ready' ? 'Python is ready' : st.phase === 'dead' ? 'Python is not running' : `${st.say}...`;
    if (st.phase === 'ready') pyWasReady = true;
    if (st.phase === 'dead' && !pyWasReady && !busy) asleep();
  });

  lamps(null);
  paintStage(false);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!gone && !last) paintStage(false); });
  const ro = new ResizeObserver(() => { if (!gone && Math.abs(stage.clientWidth - wide) > 3) paintStage(false); });
  ro.observe(stage);
  if (!small() && matchMedia('(pointer: fine)').matches) ed.blank();
  if (!want) run(ex, '').then((g) => { if (!gone && g.res && !want) { want = g.res.want; paintStage(false); } });

  return {
    destroy() { gone = true; deaf(); ro.disconnect(); clearTimeout(sure); clearTimeout(runT); if (busy) stop(); host.innerHTML = ''; },
    setTier(n) { tier = String(n); say(); },
  };
}

// ---- the Build landing --------------------------------------------------------------------------

export async function mountBenchList(host, { line, done = new Set(), open, week }) {
  const dressed = css();
  host.innerHTML = '<div class="bn-root bn-list"><p class="bn-wait">setting out the tools...</p></div>';
  const root = host.firstElementChild;
  let all;
  try { all = (await json('index.json')).exercises; await dressed; } catch {
    root.innerHTML = '<div class="bn-oops"><p>the bench did not open. everything else still works.</p></div>';
    return { destroy() { host.innerHTML = ''; } };
  }
  const drafts = load().drafts || {};
  const weeks = [...new Set(all.map((x) => x.week))];
  const mine = week == null ? [] : all.filter((x) => x.week === week);
  const here = mine.find((x) => !done.has(x.id)) || mine[0] || all.find((x) => !done.has(x.id)) || all[0];
  const nDone = all.filter((x) => done.has(x.id)).length;
  const act = (w) => (line && line.weeks[w] ? line.acts[line.weeks[w].act].id : 'found');
  const card = (x) => `<button type="button" class="bn-card${done.has(x.id) ? ' is-done' : ''}${x === here ? ' is-here' : ''}" data-id="${x.id}">
      <span class="bn-thumb" data-want="${x.id}"></span>
      <span class="bn-card-t">${esc(x.title)}</span>
      <span class="bn-card-m">${done.has(x.id) ? '<span class="fu-tick is-on" aria-hidden="true"></span>built' : `${x.minutes} min${drafts[x.id] ? ' · started' : ''}`}</span>
    </button>`;
  root.innerHTML = `
    <header class="bn-lhead"><h1>Build</h1><p>Rebuild the one small function at the heart of an idea. Python runs right here; nothing to install.</p></header>
    <section class="bn-hero">
      <span class="bn-thumb" data-want="${here.id}" data-big="1"></span>
      <div class="bn-hero-b"><p class="bn-lab">${nDone === all.length ? 'all built. go round again' : nDone ? 'next on your path' : 'start here'}</p><h2>${esc(here.title)}</h2><p>${esc(here.why)}</p>
      <button type="button" class="fu-btn fu-btn--big" data-id="${here.id}">${drafts[here.id] ? 'Pick up where you stopped' : 'Start'}</button><span class="bn-min">about ${here.minutes} min</span></div>
    </section>
    ${weeks.map((w) => { const xs = all.filter((x) => x.week === w); const d = xs.filter((x) => done.has(x.id)).length; return `<details class="bn-week" data-week="${w}" data-act="${act(w)}"${w === here.week ? ' open' : ''}><summary><span class="fu-plate">week ${w}</span><h2>${esc(line && line.weeks[w] ? line.weeks[w].name : '')}</h2><span class="bn-row" aria-hidden="true">${xs.map((x) => `<i${done.has(x.id) ? ' class="is-on"' : ''}></i>`).join('')}</span><small>${d ? `${d} of ${xs.length} built` : `${xs.length} to build`}</small></summary><div class="bn-grid">${xs.map(card).join('')}</div></details>`; }).join('')}`;
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) open(b.dataset.id); });

  const thumb = async (el) => {
    const id = el.dataset.want;
    try {
      const [ex, want] = await Promise.all([json(`ex/${id}.json`), json(`want/${id}.json`)]);
      const i = ex.shows.findIndex((x) => x.mine);
      const v = { ...want[i], rows: null, cols: null };
      const spec = { ...ex.shows[i], rows: null, cols: null };
      const pic = draw(v, spec, { width: el.clientWidth - 24, tall: el.clientHeight - 24, scale: v.t === 'array' ? scale(spec.range, v) : null, maxCell: 60 });
      pic.removeAttribute('role'); pic.removeAttribute('aria-label'); pic.setAttribute('aria-hidden', 'true');
      el.replaceChildren(pic);
    } catch { /* a card without a picture is still a card */ }
  };
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); thumb(e.target); } }), { rootMargin: '300px' });
  root.querySelectorAll('.bn-thumb').forEach((t) => io.observe(t));
  return { destroy() { io.disconnect(); host.innerHTML = ''; } };
}
