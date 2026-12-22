/* src/v2/library.js: the library's front page, #library.
   Search, the fifteen weeks as one row of chips, and a fixed grid of doors with counts.
   The doors never move; the counts are read from the site's own indexes when they are at
   hand and otherwise show the numbers the site shipped with. */

'use strict';

var DOORS = [
  { id: 'packs',   title: 'Study packs',  hash: '#packs',                     count: '13 packs',                      sub: 'The long read for each stretch of the path, at your depth.', tint: 'mint' },
  { id: 'demos',   title: 'Demos',        hash: '#demos',                     count: '13 demos',                      sub: 'Poke one idea until it gives itself up.', tint: 'sea' },
  { id: 'films',   title: 'Films',        hash: '#view/intuition/index.html', count: '28 films · 215 concept films',  sub: 'One idea per film, the real numbers on screen.', tint: 'butter' },
  { id: 'room',    title: 'Model Room',   hash: '#view/objects/index.html',   count: '28 objects · 215 twins',        sub: 'Hold the idea in 3D and turn it over.', tint: 'lilac' },
  { id: 'cases',   title: 'Cases',        hash: '#cases',                     count: '104 cases',                     sub: 'What people did with each idea, in the path’s order.', tint: 'blush' },
  { id: 'map',     title: 'Concept map',  hash: '#map',                       count: '215 concepts',                  sub: 'Every idea at once, and how they lean on each other.', tint: 'sky' },
  { id: 'sprint',  title: 'Sprint',       hash: '#sprint',                    count: '7 evenings',                    sub: 'The prerequisites, with Python that runs on the page.', tint: 'butter' },
  { id: 'drill',   title: 'Drill',        hash: '#drill',                     count: '1,183 questions',               sub: 'A short draw from any week, with the why after each one.', tint: 'lilac' },
  { id: 'plan',    title: 'The fourteen weeks', hash: '#plan',                count: 'weeks 1 to 14',                 sub: 'How the TARA program runs, week by week, with ticks if you like them.', tint: 'sky' },
  { id: 'manual',  title: 'How to use this', hash: '#manual',                 count: 'one page',                      sub: 'What is here, when to reach for it, and what to skip.', tint: 'paper' }
];

function build(el) {
  if (el.getAttribute('data-built') === '1') return;
  el.setAttribute('data-built', '1');
  el.textContent = '';
  var E = APP.el;
  var pad = E('div', { 'class': 'app-sec-pad v2-lib' });

  pad.appendChild(E('h1', { 'class': 'v2-lib-h fu-h1', text: 'Library' }));

  var form = E('form', { 'class': 'v2-libsearch', role: 'search', autocomplete: 'off', id: 'v2-libsearchform', 'data-search-keep': '1' });
  var input = E('input', {
    'class': 'v2-libsearchbox fu-input', id: 'v2-libsearch', type: 'search', placeholder: 'search a concept, a case, a week',
    'aria-label': 'Search everything', spellcheck: 'false', enterkeyhint: 'search'
  });
  form.appendChild(input);
  pad.appendChild(form);
  wireSearch(form, input);

  var here = APP.weekNow();
  var weeks = E('nav', { 'class': 'v2-libweeks', 'aria-label': 'Study packs by week' });
  weeks.appendChild(E('span', { 'class': 'v2-libweeks-l', text: 'read for week' }));
  for (var n = 0; n <= 14; n++) {
    var w = E('a', { 'class': 'v2-libweek fu-ch-' + APP.chapterKey(n), href: '#packs/week-' + n, text: String(n), 'aria-label': 'Week ' + n + (n === here ? ', your week' : '') });
    if (n === here) w.setAttribute('data-here', '1');
    weeks.appendChild(w);
  }
  pad.appendChild(weeks);

  var grid = E('ul', { 'class': 'v2-doors', 'aria-label': 'Everything in the library' });
  DOORS.forEach(function (d) {
    var li = E('li', { 'class': 'v2-doorli' });
    var a = E('a', { 'class': 'v2-door fu-card fu-card--lift', href: d.hash, 'data-door': d.id, 'data-tint': d.tint });
    a.appendChild(E('span', { 'class': 'v2-door-t', text: d.title }));
    a.appendChild(E('span', { 'class': 'v2-door-c fu-label', 'data-count': d.id, text: d.count }));
    a.appendChild(E('span', { 'class': 'v2-door-s', text: d.sub }));
    li.appendChild(a);
    grid.appendChild(li);
  });
  pad.appendChild(grid);
  pad.appendChild(E('p', { 'class': 'v2-lib-foot' }, [
    E('a', { 'class': 'app-a', href: 'classic.html', target: '_blank', rel: 'noopener', 'data-v2-pass': '1', text: 'The first version of this library' }),
    document.createTextNode(' still opens, in a new tab.')
  ]));
  el.appendChild(pad);
}
var counted = false;

function wireSearch(form, input) {
  var t = 0;
  function wide() { try { return window.matchMedia('(min-width: 720px)').matches; } catch (e) { return true; } }
  /* On a phone (< 720px) the results come as a sheet from the top with its own
     field; the library's box hands over to it rather than typing under it. */
  input.addEventListener('focus', function () {
    if (wide()) return;
    var v = input.value;
    input.blur();
    if (APP.focusSearch) APP.focusSearch(v);
  });
  input.addEventListener('input', function () {
    clearTimeout(t);
    var v = input.value;
    t = setTimeout(function () {
      if (!v.trim()) { if (APP.closeSearch) APP.closeSearch(); return; }
      if (APP.searchAnchor) APP.searchAnchor(form);
      APP.openSearch(v);
    }, 140);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { input.blur(); if (APP.closeSearch) APP.closeSearch(); }
    if (e.key === 'ArrowDown') {
      var first = document.querySelector('#app-searchpanel .app-hit');
      if (first) { e.preventDefault(); first.focus(); }
    }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value.trim();
    if (!v) return;
    if (APP.searchAnchor) APP.searchAnchor(form);
    APP.navigate('search/' + encodeURIComponent(v));
  });
}

/* Counts from the site's own small indexes (cached by the service worker);
   the shipped numbers stay if any of them is missing. */
function countLive(el) {
  if (counted) return;
  counted = true;
  function set(id, text) {
    var c = el.querySelector('[data-count="' + id + '"]');
    if (c && text) c.textContent = text;
  }
  function getJSON(u) { return fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  Promise.all([getJSON('intuition/films.json'), getJSON('objects/objects.json'), getJSON('intuition/nodes/index.json')]).then(function (r) {
    var films = Array.isArray(r[0]) ? r[0].length : null;
    var objs = Array.isArray(r[1]) ? r[1].filter(function (o) { return o && o.ready !== false; }).length : null;
    var nodes = r[2] && Array.isArray(r[2].nodes) ? r[2].nodes : null;
    var nf = nodes ? nodes.filter(function (n) { return n.film; }).length : null;
    var no = nodes ? nodes.filter(function (n) { return n.object; }).length : null;
    if (films != null && nf != null) set('films', films + ' films · ' + nf + ' concept films');
    if (objs != null && no != null) set('room', objs + ' objects · ' + no + ' twins');
    if (nodes) set('map', nodes.length + ' concepts');
  });
  var packs = (APP.packSlugs || []).length, demos = (APP.demoSlugs || []).length;
  if (packs) set('packs', packs + ' packs');
  if (demos) set('demos', demos + ' demos');
}

APP.registerSection({
  id: 'library',
  title: 'Library',
  mount: function (el) {
    build(el);
    countLive(el);
  },
  onTier: function () {}
});
