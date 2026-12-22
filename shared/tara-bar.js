/* shared/tara-bar.js: the one top bar on the pages that live outside the app's front door (the films, the
   3D objects and the Model Room, the Lab). Plain script, no build step, no dependencies. Load it with
   its stylesheet, then mount it:

     <link rel="stylesheet" href="<root>/shared/tara-bar.css">
     <script src="<root>/shared/tara-bar.js"></script>
     TaraBar.mount({ tab: 'library', title: 'Model Room', onTier: function (n) { ... } });

   The bar: the lockup (to the path), the app's five places (Path, Recall, Build, Lab, Library), the page's
   own slot (an "up" link, a title, page tools), the depth control (Plain / Generalist / Expert; keys
   1/2/3 unless typing; writes tara.tier + tara.resolution), the lamp, and on films and objects the
   2D | 3D switch. A phone on its side (narrower than 1080px and at most 500px tall) gets one row: the mark,
   the page's slot, the depth, 2D | 3D (no tabs).

   Coming from somewhere. A page opened with ?from=<app route> (?from=idea/softmax, ?from=path/w4) gets
   its up link pointed back at that route, whatever the page asked for, and hands ?from on through 2D | 3D.

   Framed. The app shows long reading in a frame (index.html > library.html?embed=1 > a film), so any page
   here may sit one or two frames deep. Framed by this site there is no bar: mount() renders at most a slim
   row (title, page tools, 2D | 3D). Links then steer the outer windows: an app route goes to the app's hash,
   a library address to the library's hash, the Lab takes the whole window.
   The click protocol: handle a click only when !e.defaultPrevented, and preventDefault() when you do, so a
   click never navigates twice.

   API (window.TaraBar; every call is safe before or without a mount):
     mount(opts) -> bar       opts: { tab: 'path'|'recall'|'build'|'lab'|'library', title,
                                titleTag ('div'|'h1'), titleHref, up: {href, label, title},
                                tools: [Element], dim: {active: '2d'|'3d', href, title},
                                host (fill this element), replace (replace this element),
                                onTier(n), keys (default true), slim (framed row, default true),
                                root (site root, when the script cannot find its own URL) }
     bar = { el, mode: 'full'|'slim'|'none', setTitle(t), setUp(u), setDim(d), setTools(list), height() }
     tier() -> 1|2|3   setTier(n)   onTier(fn) -> off()   names {1,2,3}
     week() -> the learner's own week 0-14, or null before they start (localStorage tara.path.v1)
     from() -> {route, href, label} or null
     inViewer() -> framed by this site?
     appHref(hash) -> URL in the app; older hashes ('#today', '#weeks/3', '#week-05', '#map/node=x') are
                      turned into today's routes   (shellHref is the same function under its older name)
     root() -> site root URL (with a trailing slash)
     theme() -> applies tara.v2.theme   toggleTheme() -> the lamp's pull
     heights {narrow, wide, short, slim, wideFrom, shortTo}: the bar's px heights (before the safe
     area)   fullHeight() -> the full bar's height at this viewport, for pages that hold its room

   Brand: the bar wears .fu-scope and the brand's fu-* classes (fu-appbar, fu-lockup, fu-seg,
   fu-lamp) and pulls in <root>/shell/brand-scoped.css (the brand's fonts, tokens scoped to
   .fu-scope, components); shared/tara-bar.css carries the bar's own layout and a copy of the
   tokens, so the bar looks right before (or without) that file. */
(function () {
  'use strict';
  if (window.TaraBar) return;

  /* ---------------------------------------------------------------- where am I */
  var SRC = null;
  try { SRC = document.currentScript && document.currentScript.src; } catch (e) { /* */ }
  if (!SRC) {
    var ss = document.getElementsByTagName('script');
    for (var i = 0; i < ss.length; i++) if (/\/shared\/tara-bar\.js(?:[?#]|$)/.test(ss[i].src)) SRC = ss[i].src;
  }
  var ROOT = SRC ? new URL('../', SRC).href : null;
  function guessRoot() {
    var m = location.pathname.match(/^(.*?\/)(?:intuition|objects|lab|shared)\//);
    return location.origin + (m ? m[1] : location.pathname.replace(/[^\/]*$/, ''));
  }
  function root() { return ROOT || (ROOT = guessRoot()); }

  /* ---------------------------------------------------------------- storage (never throws) */
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  /* ---------------------------------------------------------------- the app and the library */
  /* The two documents these pages link to: the app (index.html: path, ideas, recall, build) and the
     library (library.html: the long reading, which the app also shows framed under #read/<address>). */
  var APP_DOC = 'index.html';
  var LIB_DOC = 'library.html';
  var NEW = /^(?:path|to|idea|recall|build|library|read)(?:[\/?]|$)/;
  /* any address this site has ever used -> the app's route for it */
  function route(h) {
    h = String(h == null ? '' : h).replace(/^#/, '');
    var m;
    if (!h || /^today$/.test(h)) return 'path';
    if ((m = h.match(/^(?:weeks|today\/week-|plan\/week-)\/?0*(\d{1,2})/))) return 'path/w' + m[1];
    if (h === 'weeks') return 'path';
    if (h === 'practice') return 'recall';
    if ((m = h.match(/^map\/node=([\w-]+)/))) return 'idea/' + m[1];
    return NEW.test(h) ? h : 'read/' + h;
  }
  function appHref(hash) {
    if (String(hash).replace(/^#/, '') === 'lab') return root() + 'lab/index.html';
    return root() + APP_DOC + '#' + route(hash);
  }
  /* what a same-site URL is: {app: 'idea/x'} | {lib: 'week-05'} | {lab: true} | null */
  function classify(u) {
    try { u = u instanceof URL ? u : new URL(u, location.href); } catch (e) { return null; }
    var r = new URL(root());
    if (u.origin !== r.origin || u.pathname.indexOf(r.pathname) !== 0) return null;
    var p = u.pathname.slice(r.pathname.length), h = u.hash.replace(/^#/, '');
    if (p === '' || p === APP_DOC) return { app: route(h) };
    if (p === LIB_DOC || p === 'next.html') return { lib: h };
    if (p.indexOf('lab/') === 0) return { lab: true };
    return null;
  }
  /* the windows around this one, nearest first, as far as they are ours */
  function around() {
    var out = [], w = window;
    try { while (w !== w.parent && out.length < 5) { w = w.parent; void w.document; out.push(w); } } catch (e) { /* another site's frame */ }
    return out;
  }
  function docOf(w) { try { var r = new URL(root()).pathname, p = w.location.pathname; return p === r ? APP_DOC : p.indexOf(r) === 0 ? p.slice(r.length) : ''; } catch (e) { return ''; } }
  function framed(doc) { var a = around(); for (var i = 0; i < a.length; i++) if (docOf(a[i]) === doc) return a[i]; return null; }
  function inViewer() { return !!(framed(APP_DOC) || framed(LIB_DOC)); }
  function setHash(w, h) {
    h = '#' + h;
    if (w.location.hash === h) w.dispatchEvent(new w.HashChangeEvent('hashchange')); else w.location.hash = h;
  }
  /* go there from inside a frame: the nearest window that can show it */
  function steer(c, u) {
    var app = framed(APP_DOC), lib = framed(LIB_DOC);
    try {
      if (c.app && app) return setHash(app, c.app);
      if (c.lib != null && lib) return setHash(lib, c.lib || 'library');
      if (c.lib != null && app) return setHash(app, c.lib ? 'read/' + c.lib : 'library');
    } catch (e) { /* fall through to a plain navigation */ }
    window.top.location.href = u.href;
  }

  /* ?from=<app route>: where this page was opened from */
  function from() {
    var f = null;
    try { f = new URLSearchParams(location.search).get('from'); } catch (e) { /* */ }
    if (!f || !/^(?:path|to|idea|recall|build|library|read)(?:\/[\w.\/=-]*)?$/.test(f)) return null;
    var k = f.split('/')[0], w = f.match(/^path\/w(\d+)$/);
    var label = w ? 'Week ' + w[1] : { path: 'Path', to: 'Route', idea: 'The idea', recall: 'Recall', build: 'Build', library: 'Library', read: 'Reading' }[k];
    return { route: f, href: root() + APP_DOC + '#' + f, label: label };
  }
  function withFrom(href) {
    var f = from();
    if (!f || !href) return href;
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin || classify(u) || u.searchParams.has('from')) return href;
      u.searchParams.set('from', f.route);
      return u.href.replace(/%2F/g, '/');
    } catch (e) { return href; }
  }
  /* the learner's own week on the path; null before they have started */
  function week() {
    try { var w = (JSON.parse(lsGet('tara.path.v1')) || {}).week; return w == null || !isFinite(w) ? null : Math.max(0, Math.min(14, Math.round(Number(w)))); }
    catch (e) { return null; }
  }

  /* ---------------------------------------------------------------- theme: the lamp's choice, kept in tara.v2.theme */
  var THEME_SET = false;
  function theme() {
    var html = document.documentElement, v = String(lsGet('tara.v2.theme') || '').replace(/"/g, '');
    if (v === 'light' || v === 'dark') { if (html.getAttribute('data-theme') !== v) html.setAttribute('data-theme', v); THEME_SET = true; }
    else if (THEME_SET) { html.removeAttribute('data-theme'); THEME_SET = false; }
  }
  theme();
  /* the lamp (BRAND.md section 10), exactly as the shell's: it flips what you see, and a flip
     that lands on what the device already shows goes back to following the device */
  function osDark() { try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; } }
  function themePref() { var v = String(lsGet('tara.v2.theme') || '').replace(/"/g, ''); return v === 'light' || v === 'dark' ? v : 'auto'; }
  function resolvedTheme() {
    var a = document.documentElement.getAttribute('data-theme');
    return a === 'light' || a === 'dark' ? a : (osDark() ? 'dark' : 'light');
  }
  function toggleTheme() {
    var next = resolvedTheme() === 'dark' ? 'light' : 'dark';
    var pref = next === (osDark() ? 'dark' : 'light') ? 'auto' : next;
    try { if (pref === 'auto') window.localStorage.removeItem('tara.v2.theme'); else window.localStorage.setItem('tara.v2.theme', pref); } catch (e) { /* */ }
    var html = document.documentElement;
    if (pref === 'auto') { html.removeAttribute('data-theme'); THEME_SET = false; }
    else { html.setAttribute('data-theme', pref); THEME_SET = true; }
    paintLamps();
    try { window.dispatchEvent(new CustomEvent('tara:theme', { detail: { pref: pref, theme: resolvedTheme() } })); } catch (e) { /* */ }
    return pref;
  }
  var lamps = [];
  function paintLamps() {
    var dark = resolvedTheme() === 'dark', auto = themePref() === 'auto';
    for (var i = 0; i < lamps.length; i++) {
      lamps[i].setAttribute('aria-pressed', dark ? 'true' : 'false');
      lamps[i].setAttribute('aria-label', dark ? 'Lamp: lights on' : 'Lamp: lights off (dark mode)');
      lamps[i].title = (dark ? 'Lamp off (dark)' : 'Lamp on (light)') + (auto ? ', following your device' : '');
    }
  }
  try {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', paintLamps); else if (mq.addListener) mq.addListener(paintLamps);
  } catch (e) { /* */ }

  /* the brand's own stylesheet (fonts, tokens scoped to .fu-scope, components), placed before
     tara-bar.css so the bar's layout rules have the last word */
  var brandCSS = false;
  function ensureBrandCSS() {
    if (brandCSS || !document.head) return;
    brandCSS = true;
    if (document.querySelector('link[href*="shell/brand-scoped.css"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = root() + 'shell/brand-scoped.css';
    l.setAttribute('data-tara-brand', '');
    var mine = document.querySelector('link[href*="shared/tara-bar.css"]');
    if (mine && mine.parentNode) mine.parentNode.insertBefore(l, mine);
    else document.head.appendChild(l);
  }
  if (!inViewer()) ensureBrandCSS();

  /* ---------------------------------------------------------------- tier */
  var NAMES = { 1: 'Plain', 2: 'Generalist', 3: 'Expert' };
  var HINTS = { 1: 'Plain words, no jargon', 2: 'The maths and the shapes', 3: 'The full vocabulary' };
  function readTier() {
    var v = lsGet('tara.tier');
    if (v !== '1' && v !== '2' && v !== '3') v = lsGet('tara.resolution');
    return v === '1' || v === '2' || v === '3' ? Number(v) : 2;
  }
  var TIER = readTier();
  var tierFns = [];
  var bars = [];
  document.documentElement.setAttribute('data-tara-tier', String(TIER));
  function setTier(n, o) {
    n = Number(n);
    if (n !== 1 && n !== 2 && n !== 3) return TIER;
    o = o || {};
    var changed = n !== TIER;
    TIER = n;
    if (o.write !== false) { lsSet('tara.tier', String(n)); lsSet('tara.resolution', String(n)); }
    document.documentElement.setAttribute('data-tara-tier', String(n));
    for (var b = 0; b < bars.length; b++) bars[b].paintTier();
    if (changed) for (var i = 0; i < tierFns.length; i++) { try { tierFns[i](n); } catch (e) { if (window.console) console.error(e); } }
    return n;
  }
  function onTier(fn) {
    tierFns.push(fn);
    return function () { var k = tierFns.indexOf(fn); if (k >= 0) tierFns.splice(k, 1); };
  }
  window.addEventListener('storage', function (e) {
    if (!e) return;
    if (e.key === 'tara.tier' || e.key === 'tara.resolution') { var n = readTier(); if (n !== TIER) setTier(n, { write: false }); }
    else if (e.key === 'tara.v2.theme') { theme(); paintLamps(); }
  });
  /* the app, or the library around this page, sends the depth down (postMessage, see docs/ARCHITECTURE.md) */
  window.addEventListener('message', function (e) {
    var d = e && e.origin === location.origin && e.data;
    if (d && d.type === 'tara:tier') setTier(d.n, { write: false });
  });
  /* the Lab's reading layer (and anything else that speaks its event) changed the tier */
  window.addEventListener('tara:tier', function (e) {
    var n = e && e.detail && Number(e.detail.tier);
    if (n === 1 || n === 2 || n === 3) setTier(n, { write: false });
  });

  /* keys 1/2/3, unless typing */
  var TEXTY = /^(?:text|search|email|number|password|url|tel|date|datetime-local|month|week|time)$/i;
  function typing(t) {
    for (var n = t; n && n.nodeType === 1; n = n.parentNode) {
      var tag = n.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT' || n.isContentEditable) return true;
      if (tag === 'INPUT') return TEXTY.test(n.type || 'text');
    }
    return false;
  }
  var keysOn = false;
  function keys() {
    if (keysOn) return; keysOn = true;
    document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== '1' && e.key !== '2' && e.key !== '3') return;
      if (typing(e.target)) return;
      setTier(Number(e.key));
    });
  }

  /* ---------------------------------------------------------------- links back to the app */
  var clicksOn = false;
  function clicks() {
    if (clicksOn) return; clicksOn = true;
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || a.hasAttribute('download')) return;
      var tgt = (a.getAttribute('target') || '').toLowerCase();
      if (tgt && tgt !== '_self' && tgt !== '_top' && tgt !== '_parent') return;
      var u;
      try { u = new URL(a.getAttribute('href'), location.href); } catch (err) { return; }
      var c = classify(u);
      if (!c) return;
      if (inViewer()) { e.preventDefault(); steer(c, u); return; }
      /* on its own: reading opens in the app, under its bar, rather than as a bare library page */
      if (c.lib != null && !u.search) { e.preventDefault(); location.href = root() + APP_DOC + '#' + (c.lib ? route(c.lib) : 'library'); }
      else if (c.app && u.hash.slice(1) !== c.app) { e.preventDefault(); location.href = root() + APP_DOC + '#' + c.app; }
    });
  }

  /* ---------------------------------------------------------------- the lockup (src/brand/lockup.html) */
  var MARK = '<svg class="fu-mark tb-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path d="M33 14c13 1 22 18 22 31 0 9-10 12-23 12S9 54 9 45c0-15 11-32 24-31z" fill="#9B8CFF" stroke="#141A24" stroke-width="3"/><ellipse cx="25" cy="37" rx="6" ry="7.5" fill="#fff" stroke="#141A24" stroke-width="1.6"/><ellipse cx="40" cy="39" rx="5" ry="6" fill="#fff" stroke="#141A24" stroke-width="1.6"/><circle cx="27" cy="36" r="3" fill="#141A24"/><circle cx="41.5" cy="38" r="2.5" fill="#141A24"/><path d="M29 50q4 3 8 0" fill="none" stroke="#141A24" stroke-width="2" stroke-linecap="round"/><ellipse cx="24" cy="24" rx="4" ry="2" transform="rotate(-24 24 24)" fill="#fff" opacity=".6"/></svg>';
  var WORDMARK = '<span class="fu-wordmark tb-wordmark" aria-hidden="true"><span class="fu-wordmark__lead">its okay to</span><span class="fu-wordmark__row"><span class="fu-wordmark__main"><span class="fu-l">f</span><span class="fu-l">u</span><span class="fu-l">m</span><span class="fu-l">b</span><span class="fu-l">l</span><span class="fu-l">e</span></span><span class="fu-wordmark__tail"><span class="fu-l">u</span><span class="fu-l">p</span><span class="fu-l">o</span><span class="fu-l">n</span></span><span class="fu-wordmark__sfx">tara</span></span></span>';
  var LAMP = '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path class="fu-lamp__glow" d="M9 17h14l5 13H4z"/><path d="M16 1v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M11.5 6h9l5 10h-19z" fill="#E6CDA0" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path class="fu-lamp__bulb" d="M12.5 16a3.5 3.5 0 0 0 7 0z" stroke="currentColor" stroke-width="2"/><g class="fu-lamp__chain"><path d="M23 16v7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="1.4 1.4"/><circle cx="23" cy="24.6" r="1.8" fill="currentColor"/></g></svg>';
  /* the bar's heights in px, before env(safe-area-inset-top); pages that hold the bar's room
     before this script arrives use the same numbers (see shared/tara-bar.css):
     narrow (< wideFrom): two rows; wide: one row; short (< wideFrom and at most shortTo tall, a
     phone on its side): one row without the tabs; slim: the row when framed */
  var HEIGHTS = { narrow: 99, wide: 67, short: 51, slim: 50, wideFrom: 1080, shortTo: 500 };
  function matches(q) { try { return window.matchMedia(q).matches; } catch (e) { return false; } }
  function fullHeight() {
    if (matches('(min-width: ' + HEIGHTS.wideFrom + 'px)')) return HEIGHTS.wide;
    return matches('(max-height: ' + HEIGHTS.shortTo + 'px)') ? HEIGHTS.short : HEIGHTS.narrow;
  }

  /* the app's five places: [id, label, where] */
  var TABS = [['path', 'Path', 'index.html#path'], ['recall', 'Recall', 'index.html#recall'], ['build', 'Build', 'index.html#build'],
    ['lab', 'Lab', 'lab/index.html'], ['library', 'Library', 'index.html#library']];

  /* ---------------------------------------------------------------- building */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function dimEl(d) {
    var w = el('div', 'tb-dim fu-seg');
    w.setAttribute('role', 'group');
    w.setAttribute('aria-label', 'View in 2D or 3D');
    ['2d', '3d'].forEach(function (side) {
      var lab = side === '2d' ? '2D' : '3D', x;
      if (d.active === side) {
        x = el('span', 'tb-dimx fu-seg__opt is-on', lab);
        x.setAttribute('aria-current', 'page');
        x.title = side === '2d' ? 'You are in 2D' : 'You are in 3D';
      } else {
        x = el('a', 'tb-dimx fu-seg__opt', lab);
        x.href = withFrom(d.href) || '#';
        x.title = d.title || (side === '3d' ? 'Hold this idea in 3D' : 'Back to 2D');
        if (!d.href) x.setAttribute('aria-disabled', 'true');
      }
      w.appendChild(x);
    });
    return w;
  }

  function mount(o) {
    o = o || {};
    if (o.root) { try { ROOT = new URL(o.root, location.href).href; } catch (e) { /* */ } }
    if (o.keys !== false) keys();
    clicks();
    var viewer = inViewer();
    var mode = viewer ? (o.slim === false ? 'none' : 'slim') : 'full';
    var B = { el: null, mode: mode, viewer: viewer, paintTier: function () {} };
    var parts = {};
    if (typeof o.onTier === 'function') B.offTier = onTier(o.onTier);

    if (mode === 'slim' && !o.title && !(o.tools && o.tools.length) && !o.dim) mode = B.mode = 'none';
    if (mode === 'none') {
      B.setTitle = B.setUp = B.setDim = B.setTools = function () {};
      B.height = function () { return 0; };
      if (o.replace && o.replace.parentNode) o.replace.parentNode.removeChild(o.replace);
      document.documentElement.setAttribute('data-tb', 'none');
      return B;
    }

    if (mode !== 'none') ensureBrandCSS();
    var bar = el('header', 'tara-bar tb-' + mode + ' fu-scope fu-appbar');
    bar.setAttribute('data-tb-tab', o.tab || '');
    var row = el('div', 'tb-row');
    bar.appendChild(row);
    /* two rows on a phone (lockup + tabs + 2D|3D, then the page slot + tier); on a wide screen
       both rows dissolve (display: contents) into one grid row */
    var r1 = el('div', 'tb-r1'), r2 = el('div', 'tb-r2');
    if (mode === 'full') row.appendChild(r1);
    row.appendChild(r2);

    if (mode === 'full') {
      var brand = el('a', 'tb-brand fu-lockup fu-lockup--s');
      brand.href = root() + APP_DOC + '#path';
      brand.setAttribute('aria-label', 'its okay to fumble upon tara: your path');
      brand.innerHTML = MARK + WORDMARK;
      r1.appendChild(brand);

      var nav = el('nav', 'tb-tabs');
      nav.setAttribute('aria-label', 'Main');
      TABS.forEach(function (t) {
        var a = el('a', 'tb-tab', t[1]);
        a.href = root() + t[2];
        a.setAttribute('data-tab', t[0]);
        if (t[0] === o.tab) { a.setAttribute('aria-current', 'true'); a.className += ' is-on'; }
        nav.appendChild(a);
      });
      r1.appendChild(nav);
    }

    var page = el('div', 'tb-page');
    r2.appendChild(page);
    parts.page = page;

    if (mode === 'full') {
      var tier = el('div', 'tb-tier fu-seg');
      tier.setAttribute('role', 'group');
      tier.setAttribute('aria-label', 'Detail level: Plain, Generalist or Expert (keys 1, 2, 3)');
      [1, 2, 3].forEach(function (n) {
        var b = el('button', 'tb-t fu-seg__opt');
        b.type = 'button';
        b.setAttribute('data-t', String(n));
        b.setAttribute('aria-label', n + ', ' + NAMES[n]);
        b.title = NAMES[n] + ': ' + HINTS[n].toLowerCase() + ' (key ' + n + ')';
        b.appendChild(el('b', null, String(n)));
        b.appendChild(el('span', null, NAMES[n]));
        b.addEventListener('click', function () { setTier(n); });
        tier.appendChild(b);
      });
      r2.appendChild(tier);
      parts.tier = tier;
      B.paintTier = function () {
        var bs = tier.querySelectorAll('.tb-t');
        for (var k = 0; k < bs.length; k++) bs[k].setAttribute('aria-pressed', String(Number(bs[k].getAttribute('data-t')) === TIER));
      };
      B.paintTier();
    }

    var dimSlot = el('div', 'tb-dimslot');
    r2.appendChild(dimSlot);

    if (mode === 'full') {                    /* the lamp (wide screens) */
      var lamp = el('button', 'tb-lamp fu-lamp');
      lamp.type = 'button';
      lamp.innerHTML = LAMP;
      lamp.addEventListener('click', toggleTheme);
      r2.appendChild(lamp);
      lamps.push(lamp);
      paintLamps();
    }

    /* the page slot: up link, title, tools */
    var up = el('a', 'tb-up');
    up.hidden = true;
    up.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="tb-upt"></span>';
    page.appendChild(up);
    var title = el(o.titleTag === 'h1' ? 'h1' : 'div', 'tb-title');
    page.appendChild(title);
    var tools = el('div', 'tb-tools');
    page.appendChild(tools);

    B.setUp = function (u) {
      var f = from();
      if (f) u = { href: f.href, label: f.label, title: 'Back to ' + (f.label === 'The idea' ? 'the idea you came from' : f.label.toLowerCase()) };
      if (!u || !u.href || viewer) { up.hidden = true; return; }
      up.hidden = false;
      up.href = u.href;
      up.querySelector('.tb-upt').textContent = u.label || 'Back';
      up.setAttribute('aria-label', u.title || ('Back to ' + (u.label || 'the list')));
      up.title = u.title || ('Back to ' + (u.label || 'the list'));
    };
    B.setTitle = function (t) {
      title.textContent = '';
      if (t == null || t === '') { title.hidden = true; return; }
      title.hidden = false;
      if (typeof t === 'string' && o.titleHref) {
        var a = el('a', 'tb-titlea', t); a.href = o.titleHref; title.appendChild(a);
      } else if (typeof t === 'string') title.textContent = t;
      else title.appendChild(t);
    };
    B.setTools = function (list) {
      tools.textContent = '';
      (list || []).forEach(function (x) { if (x) tools.appendChild(x); });
      page.classList.toggle('tb-has-tools', !!(list && list.length));
    };
    B.setDim = function (d) {
      dimSlot.textContent = '';
      bar.classList.toggle('tb-has-dim', !!d);
      if (d) dimSlot.appendChild(dimEl(d));
    };
    B.height = function () { return bar.getBoundingClientRect().height; };

    B.setUp(o.up);
    B.setTitle(o.title);
    B.setTools(o.tools);
    B.setDim(o.dim || null);

    if (o.replace && o.replace.parentNode) o.replace.parentNode.replaceChild(bar, o.replace);
    else if (o.host) { o.host.textContent = ''; o.host.appendChild(bar); }
    else document.body.insertBefore(bar, document.body.firstChild);
    document.documentElement.setAttribute('data-tb', mode);

    B.el = bar;
    bars.push(B);
    return B;
  }

  window.TaraBar = {
    version: '3.0.0',
    mount: mount,
    tier: function () { return TIER; },
    setTier: function (n) { return setTier(n); },
    onTier: onTier,
    names: NAMES,
    week: week,
    from: from,
    inViewer: inViewer,
    appHref: appHref,
    shellHref: appHref,
    root: root,
    theme: theme,
    toggleTheme: toggleTheme,
    heights: HEIGHTS,
    fullHeight: fullHeight
  };
})();
