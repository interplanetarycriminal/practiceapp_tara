/* app/path.js: home. The paper city, and one panel that always answers "what now?" */
import { el, add, $, clear, icon, phone, reduced, minutes } from './ui.js';
import { keepsakes, card, shelf } from './keepsake.js';

let world = null, making = null, wide = null;          // the city is built once and kept
const host = $('#city');

export async function city({ L, st, go }) {
  if (world) return world;
  if (!making) making = import('./world/world.js').then(async (m) => {
    world = m.createWorld(host, { line: L, done: st.doneSet(), current: (st.next() || {}).id || null, inset: inset(), reduced: reduced(),
      onIdea: (id) => go('#idea/' + id), onWeek: (n) => go('#path/w' + n), onHover() {} });
    addEventListener('resize', () => world.setInset(inset()));
    await world.ready; return world;
  }).catch((e) => { making = null; throw e; });
  return making;
}
function inset() {
  const p = $('.side'); if (!p) return {};
  const r = p.getBoundingClientRect(), h = host.getBoundingClientRect();
  return r.width > innerWidth * .9 ? { bottom: Math.max(0, Math.round(h.bottom - r.top)) } : { left: Math.round(r.right - h.left) };
}

export async function mount(view, ctx) {
  const { L, st, go } = ctx; let gone = false, arg = ctx.arg, kind = ctx.kind, view_ = 'tara', mute = false;
  const side = el('section.side', { 'aria-label': 'Your path' }), grip = el('button.grip', { 'aria-label': 'Show more or less of the panel', onclick: () => { side.classList.toggle('is-tall'); setTimeout(() => world && world.setInset(inset()), 320); } }), body = el('div.side__body');
  const put = (...kids) => add(body, kids);
  side.append(grip, body); view.append(side); host.classList.add('on');

  /* A lamp was just lit in the player: watch it come on, and the light run to the next one. */
  let keeps = [];
  let lit = st.session.get('tara.lit'); st.session.drop('tara.lit');
  const arrived = st.session.get('tara.arrived'); st.session.drop('tara.arrived');

  const week = () => (/^w\d+$/.test(arg) && L.weeks[+arg.slice(1)] ? L.weeks[+arg.slice(1)] : null);
  function paint(keepScroll) {
    const top = body.scrollTop, had = body.contains(document.activeElement) && document.activeElement.dataset.k;
    clear(body);
    if (kind === 'to') routePanel(arg);
    else if (week()) weekPanel(week().n);
    else if (/^all\b/.test(arg)) allPanel(arg.slice(4));
    else homePanel();
    body.scrollTop = keepScroll === true ? top : 0; if (had) $(`[data-k="${had}"]`, body)?.focus({ preventScroll: true });
    look(undefined, keepScroll === true);
  }
  function look(ms, still) {
    if (!world) return; world.setInset(inset());
    const s = st.state(), n = st.next(); world.setDone(st.doneSet()); world.setCurrent(n ? n.id : null);
    world.setRoute(kind === 'to' ? st.routeTo(arg).map((x) => x.id) : s.route ? s.route.ids : null);
    if (still) return;
    if (kind === 'to') world.overview(ms); else if (week()) world.focusWeek(week().n, ms); else if (!lit) world.overview(ms);
  }

  /* ------------------------------------------------ pieces */
  const big = (label, sub, href, key) => el('a.fu-btn.fu-btn--big.go', { href, 'data-go': key ? '' : null }, el('span', label), sub ? el('small', sub) : null);
  const row = (x) => {
    const on = st.isDone(x.id), cur = (st.next() || {}).id === x.id;
    return el('a.idea' + (on ? '.on' : '') + (cur ? '.cur' : '') + (st.inLane(x) || x.side ? '' : '.extra'), { href: '#idea/' + x.id }, el('i.lamp', { 'aria-label': on ? 'lit' : cur ? 'you are here' : 'not lit yet' }),
      el('span', el('b', x.label), el('small', x.title)), x.need === 'library' ? el('em', { title: 'Something you will always call from a library. Know what it does and move on.' }, 'skim') : x.need === 'contested' ? el('em', 'open question') : null, el('time', x.min + ' min'));
  };
  const groups = (list) => { const g = []; for (const x of list) { const k = x.sec + x.grp; if (!g.length || g[g.length - 1].k !== k) g.push({ k, sec: x.sec, name: x.grp, xs: [] }); g[g.length - 1].xs.push(x); } return g; };
  const laneSwitch = () => {
    const s = st.state(), all = L.ideas.filter((x) => !x.side), core = all.filter((x) => x.need === 'core'), sum = (a) => a.reduce((t, x) => t + x.min, 0);
    const b = (v, name, a) => el('button', { 'data-k': 'lane' + v, 'aria-pressed': String(s.lane === v), onclick: () => st.setLane(v) }, el('b', name), el('small', `${a.length} ideas, ${minutes(sum(a))}`));
    return el('div.pick2', { role: 'group', 'aria-label': 'How much of the path' }, b('core', 'Fast lane', core), b('all', 'Whole path', all));
  };

  const keep = (n) => { const k = keeps.find((x) => x.week === n), c = st.weekCount(n); return k && c.total ? card(k, c) : null; };

  /* ------------------------------------------------ home */
  function homePanel() {
    const n = st.next(), s = st.state(), due = st.due().length;
    if (!st.started()) {
      put(el('p.kick', 'one machine, one path'), el('h1', 'Learn how AI thinks, and how to catch it when it goes wrong.'),
        el('p.lede', 'Every lamp is one idea, about three minutes. Guess, watch, poke it, keep it. Light them in order and the city makes sense.'),
        big('Light the first lamp', `${n.title}, ${n.min} min`, '#idea/' + n.id, true),
        el('div.doors', el('button.door', { onclick: () => import('./find.js').then((m) => m.find({ go })) }, icon('search'), el('span', el('b', 'Take me to an idea'), el('small', 'Name anything. Get the shortest way there.'))),
          el('details.door2', el('summary', icon('city'), el('span', el('b', 'I am already on a TARA week'), el('small', 'Pick it, and start from there.'))), el('div.weeks15', L.weeks.map((w) => el('button', { title: w.name, onclick: () => { mute = true; st.goWeek(w.n); mute = false; go('#path/w' + w.n); } }, String(w.n)))))),
        acts(true), el('p.fine', 'Free, no account. Your progress stays on this device.'));
      return;
    }
    const at = s.at && s.at.step && !st.isDone(s.at.id) ? s.at.id : null, total = st.lane().length, on = st.lane().filter((x) => st.isDone(x.id)).length;
    if (s.route) { const to = st.idea(s.route.to), left = s.route.ids.filter((x) => !st.isDone(x)).length; put(el('p.kick', `route to ${to.label}`), el('p.note', left === 1 ? 'This is the one you asked for.' : `${left} lamps to go. `, el('button.link', { onclick: () => st.setRoute(null) }, 'Leave the route'))); }
    if (lit && st.idea(lit)) put(el('p.lit', icon('check'), el('span', el('b', st.idea(lit).label), arrived ? ' is lit. That is where you were heading.' : ' is lit.')));
    const won = lit && st.idea(lit) && !st.idea(lit).side ? st.idea(lit).w : -1; if (won >= 0 && st.weekCount(won).left === 0 && keeps.length) put(el('p.kick', `every lamp of week ${won} is lit`), keep(won));
    const on_ = lit && !s.route && st.after(lit); if (n && on_ && on_.id !== n.id) put(el('button.link', { onclick: () => { lit = null; st.here(on_.id); } }, `Stay here instead: ${on_.label}`));
    if (n) put(s.route ? null : el('p.kick', `next, in week ${n.w}`), el('h1', n.title), el('p.lede', el('b', n.label + '. '), n.ask || n.plain), at === n.id ? big('Carry on', st.place(n.id).where, '#idea/' + n.id, true) : big(st.isDone(n.id) ? 'Open it again' : on ? 'Go on' : 'Start', `${n.label}, ${n.min} min`, '#idea/' + n.id, true),
      at && at !== n.id ? el('a.door', { href: '#idea/' + at }, icon('play'), el('span', el('b', `Finish ${st.idea(at).label}`), el('small', st.place(at).where))) : null);
    else put(el('p.kick', 'every lamp is lit'), el('h1', 'The whole city is yours.'), el('p.lede', 'Now the harbour: pick a question nobody has answered, and use the Lab to answer it.'), big('Open the Lab', 'live GPT-2, in your browser', 'lab/index.html', true));
    put(el('div.doors',
      due ? el('a.door.warm', { href: '#recall' }, icon('recall'), el('span', el('b', `${due} ${due === 1 ? 'lamp is' : 'lamps are'} flickering`), el('small', `A minute or two of Recall steadies ${due === 1 ? 'it' : 'them'}.`))) : null,
      el('button.door', { onclick: () => import('./find.js').then((m) => m.find({ go })) }, icon('search'), el('span', el('b', 'Take me to an idea'), el('small', 'The shortest way there from what you know.')))),
      el('p.tally', el('b', String(on)), ` of ${total} lamps lit`), keeps.length ? shelf(keeps, st.weekCount) : null, acts(), laneSwitch());
  }
  function acts(first) {
    return el('div.acts', L.acts.map((a) => { const cs = a.weeks.map((w) => st.weekCount(w)), d = cs.reduce((t, c) => t + c.done, 0), n = cs.reduce((t, c) => t + c.total, 0);
      return el('div.act', { 'data-act': a.id }, el('b', a.name), el('p', a.line), el('div.wk', a.weeks.map((w, i) => el('a', { href: '#path/w' + w, style: { '--f': cs[i].total ? cs[i].done / cs[i].total : 0 } }, el('i', String(w)), el('span', L.weeks[w].name))))); }),
      el('a.link', { href: '#path/all' }, 'Every idea on one page, in TARA\u2019s order or ARENA\u2019s'));
  }

  /* ------------------------------------------------ a week */
  function weekPanel(n) {
    const w = L.weeks[n], a = L.acts[w.act], mine = L.ideas.filter((x) => x.w === n), main = mine.filter((x) => !x.side), sideOnes = mine.filter((x) => x.side), c = st.weekCount(n);
    const nx = main.find((x) => st.inLane(x) && !st.isDone(x.id));
    put(el('div.crumb', el('a', { href: '#path' }, icon('left'), 'Whole city'), el('span', n > 0 ? el('a.sq', { href: '#path/w' + (n - 1), 'aria-label': 'Week ' + (n - 1) }, icon('left')) : null, n < 14 ? el('a.sq', { href: '#path/w' + (n + 1), 'aria-label': 'Week ' + (n + 1) }, icon('right')) : null)),
      el('p.kick', { 'data-act': a.id }, `week ${n}, ${a.name}`), el('h1', w.name), el('p.lede', w.title),
      nx ? big(c.done ? 'Go on' : 'Start this week', `${nx.label}, ${nx.min} min`, '#idea/' + nx.id, true) : el('p.note', c.total ? 'Every lamp here is lit.' : 'Nothing here in the fast lane.'),
      c.total ? el('p.tally', el('b', String(c.done)), ` of ${c.total} lit`, c.left ? `, ${minutes(c.left)} left` : '') : null, keep(n));
    $('.go', body)?.addEventListener('click', () => { if (nx) { mute = true; st.here(nx.id); mute = false; } });
    for (const g of groups(main)) put(el('div.grp', el('h2', g.name, g.sec ? el('small', 'ARENA ' + g.sec.slice(1, -1)) : null), g.xs.map(row)));
    const more = [];
    if (w.films[0]) more.push(['play', w.films[0].title, `the week\u2019s film, ${Math.max(1, Math.round(w.films[0].secs / 60))} min`, '#read/view/' + w.films[0].path]);
    const ex = [...new Set(main.flatMap((x) => x.build || []))]; if (ex.length) more.push(['build', `Build ${ex.length} of them in Python`, 'in the browser, nothing to install', '#build/w' + n]);
    w.demos.forEach((d) => more.push(['city', d.title, 'demo to poke at', '#read/demo/' + d.slug]));
    w.objects.slice(0, 2).forEach((o) => more.push(['cube', o.title, '3D model', '#read/view/' + o.path]));
    if (w.missions.length) more.push(['lab', w.missions.length === 1 ? w.missions[0].title : `${w.missions.length} missions on a real GPT-2`, w.missions.slice(0, 2).map((m) => m.title).join(', '), 'lab/index.html#missions/week-' + n]);
    w.packs.forEach((p) => more.push(['library', p[1], 'the long read', '#read/' + p[0]]));
    put(el('div.grp', el('h2', 'More of this week'), more.map(([i, t, s, h]) => el('a.more', { href: h }, icon(i), el('span', el('b', t), el('small', s))))));
    if (sideOnes.length) put(el('details.grp.sides', { open: sideOnes.some((x) => st.isDone(x.id)) }, el('summary', el('h2', `Side streets (${sideOnes.length})`), el('small', 'In ARENA, not on TARA\u2019s Saturdays. Go when curious.')), groups(sideOnes).map((g) => [el('h3', g.name, el('small', 'ARENA ' + g.sec.slice(1, -1))), g.xs.map(row)])));
    const ch = [...new Set(w.arena.map((s) => L.sections[s] && L.sections[s].ch))].filter((x) => x != null), URL_ = ['chapter0_fundamentals', 'chapter1_transformer_interp', 'chapter2_rl', 'chapter3_llm_evals', 'chapter4_alignment_science'];
    if (ch.length) put(el('p.fine', 'The full exercises are ARENA\u2019s own: ', ch.map((i) => el('a', { href: `https://learn.arena.education/${URL_[i]}/`, target: '_blank', rel: 'noopener' }, `chapter ${i}, ${L.chapters[i]}`)), '.'));
  }

  /* ------------------------------------------------ everything, two orders */
  function allPanel(sec) {
    if (sec) view_ = 'arena';
    const sw = (v, t) => el('button', { 'aria-pressed': String(view_ === v), 'data-k': v, onclick: () => { view_ = v; paint(); } }, el('b', t), el('small', v === 'tara' ? 'week by week' : 'chapter by chapter'));
    put(el('div.crumb', el('a', { href: '#path' }, icon('left'), 'Whole city')), el('h1', 'Every idea'), el('div.pick2', { role: 'group', 'aria-label': 'Order' }, sw('tara', 'TARA\u2019s order'), sw('arena', 'ARENA\u2019s order')));
    if (view_ === 'tara') for (const w of L.weeks) put(el('details.grp', { open: w.n === st.state().week }, el('summary', el('h2', `Week ${w.n}. ${w.name}`)), L.ideas.filter((x) => x.w === w.n).map(row)));
    else {
      const keys = Object.keys(L.sections).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
      L.chapters.forEach((name, c) => put(el('h2.chap', `Chapter ${c}. ${name}`), keys.filter((k) => L.sections[k].ch === c).map((k) => el('details.grp', { open: k === `[${sec}]`, 'data-sec': k }, el('summary', el('h2', L.sections[k].title, el('small', k.slice(1, -1)))), L.ideas.filter((x) => x.sec === k).map(row)))));
      if (sec) requestAnimationFrame(() => $(`[data-sec="[${CSS.escape(sec).replace(/\\/g, '')}]"]`, body)?.scrollIntoView({ block: 'start' }));
    }
  }

  /* ------------------------------------------------ take me to */
  function routePanel(id) {
    const x = st.idea(id); if (!x) { go('#path'); return; }
    const r = st.routeTo(id), m = r.reduce((t, i) => t + i.min, 0), before = r.length - 1;
    put(el('div.crumb', el('a', { href: '#path' }, icon('left'), 'Whole city')), el('p.kick', 'route to'), el('h1', x.label), el('p.lede', st.tier() === 1 ? x.ask || x.al : x.plain),
      before ? el('p.note', el('b', `${before} ${before === 1 ? 'lamp' : 'lamps'} on the way, ${minutes(m)}.`), ' Only what this idea leans on, in the order that makes each one easy.') : el('p.note', el('b', 'You are ready for it now.')),
      el('button.fu-btn.fu-btn--big.go', { 'data-go': '', onclick: () => { st.setRoute(id); go('#idea/' + r[0].id); } }, el('span', before ? 'Walk this route' : 'Open it'), el('small', r[0].label + ', ' + r[0].min + ' min')),
      before ? el('a.link', { href: '#idea/' + id }, 'Skip ahead and open it now') : null, el('div.grp.steps', r.map(row)));
  }

  keepsakes().then((k) => { if (k.length && !gone) { keeps = k; paint(true); } });
  paint(); const deaf = st.onChange(() => { if (!mute) paint(true); });
  city(ctx).then((w) => {
    if (gone) { if (!host.classList.contains('on')) w.pause(); return; }
    w.resume(); look(lit ? 0 : undefined);
    if (lit && st.idea(lit)) { const n = st.next(); w.focusIdea(lit, 0); w.light(lit); if (n && n.id !== lit) setTimeout(() => { if (!gone && lit) { w.setCurrent(n.id); Promise.resolve(w.travel(lit, n.id)).then(() => { }); } }, reduced() ? 0 : 900); }
  }).catch((e) => console.error(e));
  if (!phone()) setTimeout(() => $('[data-go]', body)?.focus({ preventScroll: true }), 60);

  return {
    stay(p, a) { if (p !== 'path' && p !== 'to') return false; kind = p; arg = a; lit = null; paint(); return true; },
    key(e) { if (e.key === 'Enter' && document.activeElement === document.body) $('[data-go]', body)?.click(); else if (e.key === 'Escape' && arg) go('#path'); },
    title: 'Path', setTier() { paint(true); },
    destroy() { gone = true; deaf(); host.classList.remove('on'); if (world) world.pause(); },
  };
}
