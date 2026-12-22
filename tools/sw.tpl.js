/* sw.js: written by tools/build-sw.js from tools/sw.tpl.js. Edit the template, then: node tools/build.js
 *
 * What the learner gets: the app opens at once, works offline after one visit, is never a mix of two
 * versions, and says quietly when a newer one is ready (shared/pwa.js). docs/PWA.md has the whole story.
 *
 * Caches
 *   tara-core-<version>  CORE, all of it, fetched on install. One version, complete, or not at all.
 *   tara-files           files whose name or folder changes when their bytes do (assets/, vendor/, shell/),
 *                        kept as they are used.
 *   tara-seen            everything else, kept as it is used (films, ideas, 3D, the Lab's pages).
 *   tara-save-<group>    what the learner chose to keep, written by shared/offline.js. Never touched here,
 *                        except that vendor files go when the vendored libraries change.
 *   tara-lab-*           the Lab's own (model weights, SAE dictionaries). Never touched here.
 *
 * Which copy answers
 *   core       On a page load the worker asks for sw.js, for at most WAIT ms. The same version (or no
 *              answer): the page and its modules come from tara-core, at once. A newer version: that page
 *              and everything it loads come from the network, so new never mixes with old.
 *              On localhost: always the network first, so an edit shows without a build.
 *   files      the saved copy, then the network.
 *   the rest   the network first; after NET ms the saved copy answers and the fetch refreshes it behind.
 *   lab/model/*, lab/data/sae/<layer>/sae.bin, and requests marked x-tara-save: straight through.
 */
'use strict';

const VERSION = '__VERSION__';
const VENDOR = '__VENDOR__';                    // changes when anything under vendor/ or objects/vendor/ does
const CORE = __CORE__;
const ASSETS = __ASSETS__;                      // the assets/* files today's documents name

const CORE_CACHE = 'tara-core-' + VERSION, FILES = 'tara-files', SEEN = 'tara-seen', META = 'tara-meta';
const WAIT = 1500, NET = 3000;
const SCOPE = new URL('./', self.location.href);
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname);
const core = new Set(CORE);

const pathOf = (url) => url.pathname.slice(SCOPE.pathname.length);
const ours = (url) => url.origin === self.location.origin && url.pathname.startsWith(SCOPE.pathname);
const isFile = (p) => /^(assets|vendor|objects\/vendor|icons)\//.test(p) || /^shell\/(fonts\/|img\/|app\.[0-9a-f]{10}\.)/.test(p);
const later = (ms) => new Promise((ok) => setTimeout(ok, ms, null));
const urlOf = (p) => new URL(p, SCOPE).href;

/* ------------------------------------------------------------------ install and activate */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE_CACHE);
    /* all or nothing: a version with a hole in it is never installed, the browser tries again later */
    const list = CORE.slice();
    const one = async () => {
      for (let p = list.shift(); p !== undefined; p = list.shift()) {
        const res = await fetch(urlOf(p), { cache: 'no-cache' });
        if (!res.ok) throw new Error(p + ': ' + res.status);
        await cache.put(urlOf(p), await clean(res));
      }
    };
    try { await Promise.all(Array.from({ length: 8 }, one)); }
    catch (e) { await caches.delete(CORE_CACHE); throw e; }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      /* older versions, and the caches of the workers before this one */
      if ((/^tara-core-/.test(name) && name !== CORE_CACHE) || /^tara-(shell-|assets|pages$)/.test(name)) await caches.delete(name);
    }
    const meta = await caches.open(META), was = await meta.match(urlOf('vendor-version'));
    if (was && (await was.text()) !== VENDOR) {
      for (const name of await caches.keys()) {
        if (name === FILES || /^tara-save-/.test(name)) await drop(name, (p) => /^(vendor|objects\/vendor)\//.test(p));
      }
    }
    await meta.put(urlOf('vendor-version'), new Response(VENDOR));
    const keep = new Set(ASSETS);
    await drop(FILES, (p) => /^assets\//.test(p) && !keep.has(p));
    await self.clients.claim();
  })());
});
async function drop(name, test) {
  const cache = await caches.open(name);
  for (const req of await cache.keys()) if (test(pathOf(new URL(req.url)))) await cache.delete(req);
}

/* a redirected response cannot answer a navigation: keep a plain copy */
async function clean(res) {
  return res.redirected ? new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }) : res;
}

/* ------------------------------------------------------------------ talking to the page (shared/pwa.js) */
self.addEventListener('message', (event) => {
  const m = event.data || {};
  if (m === 'skipWaiting' || (m.type === 'tara:activate' && !m.silent)) { self.skipWaiting(); return; }
  if (m.type === 'tara:activate') {                // unasked: only when no other tab is still running the older version
    event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => (all.filter((c) => c.frameType !== 'nested').length < 2 ? self.skipWaiting() : null)));
    return;
  }
  if (m.type === 'tara:hello' && event.ports[0]) {
    event.waitUntil((async () => event.ports[0].postMessage({ version: VERSION, fresh: await isFresh(event.source && event.source.id) }))());
  }
});

/* ------------------------------------------------------------------ is there a newer version? */
let asked = null, askedAt = 0;
function newer() {                               // true, false, or null (no answer in time)
  if (Date.now() - askedAt > 8000) {
    askedAt = Date.now();
    asked = fetch(urlOf('sw.js'), { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : '')).then((t) => {
      const m = /const VERSION = '([0-9a-f]+)'/.exec(t);
      return m ? m[1] !== VERSION : null;
    }).catch(() => { askedAt = 0; return null; });
  }
  return Promise.race([asked, later(WAIT)]);
}
/* The pages running a newer version than this worker. Kept in a cache as well, since a worker is stopped
   and started again while its pages stay open. */
let fresh = null;
async function freshSet() {
  if (!fresh) {
    try { const r = await (await caches.open(META)).match(urlOf('fresh')); fresh = new Set(r ? await r.json() : []); } catch (e) { fresh = new Set(); }
  }
  return fresh;
}
async function markFresh(id) {
  if (!id) return;
  const s = await freshSet();
  s.add(id);
  await (await caches.open(META)).put(urlOf('fresh'), new Response(JSON.stringify([...s].slice(-30))));
}
async function isFresh(id) { return !!id && (await freshSet()).has(id); }

/* ------------------------------------------------------------------ answers */
/* any saved copy, newest kind first */
async function saved(p, first) {
  const names = (await caches.keys()).filter((n) => /^tara-save-/.test(n));
  for (const name of [first, CORE_CACHE, FILES, SEEN, ...names]) {
    if (!name) continue;
    const hit = await (await caches.open(name)).match(urlOf(p), { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
  }
  return null;
}
function keep(event, name, p, res) {
  if (!res || !res.ok || res.status !== 200 || res.type !== 'basic') return;
  const copy = res.clone();
  event.waitUntil((async () => { try { await (await caches.open(name)).put(urlOf(p), await clean(copy)); } catch (e) { /* full: never fatal */ } })());
}
function sorry(event) {
  if (event.request.mode !== 'navigate') return Response.error();
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Not saved yet</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#1c2140;color:#f7f0e1;font:600 18px/1.5 system-ui,sans-serif">' +
    '<div style="max-width:30rem;padding:2rem"><p>You are offline, and this page was not saved yet. It will be after one visit online, ' +
    'or save a whole part of the app for offline from its menu.</p><p><a style="color:#f7e3a0" target="_top" href="' + urlOf('index.html') + '#path">Back to your path</a></p></div>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
/* the network, with the saved copy as the answer when it is slow or gone */
async function networkFirst(event, p, store) {
  const net = fetch(event.request).then((res) => { if (store) keep(event, store, p, res); return res; });
  net.catch(() => {});
  event.waitUntil(net.then(() => {}, () => {}));
  const quick = await Promise.race([net.catch(() => null), later(NET)]);
  if (quick) return quick;
  const hit = await saved(p, SEEN);
  if (hit) return hit;
  try { return await net; } catch (e) { return sorry(event); }
}
async function fileFirst(event, p) {
  const hit = await saved(p, FILES);
  if (hit) return hit;
  try { const res = await fetch(event.request); keep(event, FILES, p, res); return res; } catch (e) { return sorry(event); }
}
async function coreAnswer(event, p) {
  if (LOCAL) return networkFirst(event, p, null);
  let isNew;
  if (event.request.mode === 'navigate') {
    isNew = (await newer()) === true;
    if (isNew) await markFresh(event.resultingClientId);
  } else isNew = await isFresh(event.clientId);
  if (!isNew) {
    const hit = await (await caches.open(CORE_CACHE)).match(urlOf(p), { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
  }
  try { return event.request.mode === 'navigate' ? await clean(await fetch(event.request.url, { cache: 'no-cache', credentials: 'same-origin' })) : await fetch(new Request(event.request, { cache: 'no-cache' })); }
  catch (e) { return (await saved(p)) || sorry(event); }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range') || req.headers.has('x-tara-save')) return;
  const url = new URL(req.url);
  if (!ours(url)) return;
  let p;
  try { p = decodeURI(pathOf(url)); } catch (e) { p = pathOf(url); }
  if (p === '') p = 'index.html';
  else if (/\/$/.test(p)) p += 'index.html';
  if (p === 'sw.js' || /^lab\/model\//.test(p) || /^lab\/data\/sae\/[^/]+\/sae\.bin$/.test(p)) return;
  if (core.has(p)) event.respondWith(coreAnswer(event, p));
  else if (isFile(p)) event.respondWith(fileFirst(event, p));
  else event.respondWith(networkFirst(event, p, SEEN));
});
