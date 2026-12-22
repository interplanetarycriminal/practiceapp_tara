/* app/library.js: everything long, on shelves. And #read/<page>, which opens one of them under the app's own bar. */
import { el, $, icon } from './ui.js';

export async function mount(view, { L, st, go, arg, kind }) {
  if (kind === 'read') return reader(view, go, arg, st);
  const read = (h) => '#read/' + h, shelf = (id, name, line, kids, open) => el('details.shelf', { open }, el('summary', el('h2', name), el('span', line)), el('div.books', kids));
  const book = (h, ic, t, s, w) => el('a.book', { href: h }, icon(ic), el('span', el('b', t), s ? el('small', s) : null), w != null ? el('em', 'W' + w) : null);
  const films = L.weeks.flatMap((w) => [...w.films, ...w.deep].map((f) => book(read('view/' + f.path), 'play', f.title, f.blurb, w.n))), demos = L.weeks.flatMap((w) => w.demos.map((d) => book(read('demo/' + d.slug), 'city', d.title, d.blurb, w.n)));
  const uniq = (a) => { const s = new Set(); return a.filter((n) => !s.has(n.getAttribute('href')) && s.add(n.getAttribute('href'))); };
  const packs = uniq(L.weeks.flatMap((w) => w.packs.map((p) => book(read(p[0]), 'library', p[1], null, w.n)))), objs = uniq(L.weeks.flatMap((w) => w.objects.map((o) => book(read('view/' + o.path), 'cube', o.title, o.blurb, w.n))));
  view.append(el('section.wide', el('p.kick', 'the long shelf'), el('h1', 'Library'), el('p.lede', 'The path is short on purpose. When you want more of something, it is here, in TARA\u2019s order.'),
    el('button.findbar', { onclick: () => import('./find.js').then((m) => m.find({ go })) }, icon('search'), 'Find an idea, a film, a demo'),
    shelf('packs', 'The long reads', `${packs.length} packs, one or two a week`, packs, true),
    shelf('films', 'Films', `${films.length} paper-collage films with live maths`, uniq(films)),
    shelf('demos', 'Demos to poke', `${demos.length} of them`, uniq(demos)),
    shelf('objects', '3D models', `${objs.length} to turn over in your hands`, objs),
    shelf('more', 'And the rest', 'cases, map, sprint', [book(read('cases'), 'search', 'Case studies', 'A hundred true stories of these ideas working, or failing.'), book(read('map'), 'path', 'The concept map', 'All 215 ideas and how they join.'), book(read('sprint'), 'build', 'Seven day sprint', 'The prerequisites from zero, an evening at a time.'), book(read('manual'), 'library', 'Study manual', 'Study habits, set-up and reference.'), book('#path/all', 'path', 'Every idea, both orders', 'TARA\u2019s weeks or ARENA\u2019s chapters.'), book('classic.html', 'again', 'The first version of this app', 'Kept as it was.')])));
  return {};
}
function reader(view, go, arg, st) {
  const f = el('iframe.reader', { title: 'Library page', src: 'library.html?embed=1#' + arg, allow: 'autoplay; fullscreen' }), back = el('div.readbar', el('button.link', { onclick: () => (history.length > 1 ? history.back() : go('#library')) }, icon('left'), 'Back'), el('span'));
  view.append(back, f); let seen = arg;
  const on = (e) => { if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data || e.data.type !== 'tara:route') return; back.lastChild.textContent = (e.data.title || '').replace(/ [·|].*$/, ''); const h = String(e.data.hash || '').replace(/^#/, ''); if (h && h !== seen) { seen = h; history.replaceState(null, '', '#read/' + h); } };
  addEventListener('message', on); document.body.classList.add('reading');
  return { title: 'Library', stay(p, a) { if (p !== 'read') return false; if (a !== seen) { seen = a; f.contentWindow.location.replace('library.html?embed=1#' + a); } return true; }, setTier(n) { f.contentWindow.postMessage({ type: 'tara:tier', n }, location.origin); }, destroy() { removeEventListener('message', on); document.body.classList.remove('reading'); } };
}
