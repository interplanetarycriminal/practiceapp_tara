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

const VERSION = 'd4793d3c3a6a';
const VENDOR = 'e9c37c6ce7';                    // changes when anything under vendor/ or objects/vendor/ does
const CORE = [
 "index.html",
 "library.html",
 "manifest.json",
 "app/app.css",
 "app/ask.js",
 "app/bench/bench.css",
 "app/bench/bench.js",
 "app/bench/draw.js",
 "app/bench/editor.js",
 "app/bench/runtime.js",
 "app/bench/worker.js",
 "app/build.js",
 "app/find.js",
 "app/idea.js",
 "app/keepsake.js",
 "app/lesson.js",
 "app/lessons/attention.js",
 "app/lessons/backprop.js",
 "app/lessons/index.js",
 "app/lessons/kit.js",
 "app/lessons/linear-layer.js",
 "app/lessons/mask.js",
 "app/lessons/primers.js",
 "app/lessons/sgd.js",
 "app/library.js",
 "app/main.js",
 "app/path.js",
 "app/recall.js",
 "app/standing.js",
 "app/store.js",
 "app/ui.js",
 "app/world/city.js",
 "app/world/flat.js",
 "app/world/gl.js",
 "app/world/labels.js",
 "app/world/landmarks.js",
 "app/world/layout.js",
 "app/world/paper.js",
 "app/world/stage.js",
 "app/world/view.js",
 "app/world/world.js",
 "app/data/line.json",
 "app/bench/index.json",
 "app/data/offline.json",
 "src/brand/tokens.css",
 "src/brand/fonts.css",
 "src/brand/components.css",
 "src/brand/fonts/big-shoulders-stencil-latin-800-normal-lzTnT0xv.woff2",
 "src/brand/fonts/big-shoulders-stencil-latin-900-normal-BMLTXZai.woff2",
 "src/brand/fonts/cormorant-garamond-latin-500-italic-Y14P-dkT.woff2",
 "src/brand/fonts/cormorant-garamond-latin-500-normal-BsRWmXhO.woff2",
 "src/brand/fonts/jetbrains-mono-latin-500-normal-BWZEU5yA.woff2",
 "src/brand/fonts/jetbrains-mono-latin-600-normal-C8RAYTDA.woff2",
 "src/brand/fonts/nunito-latin-600-normal-Br8yIETf.woff2",
 "src/brand/fonts/nunito-latin-700-normal-Dort48En.woff2",
 "src/brand/fonts/nunito-latin-800-normal-Dz8SOQK_.woff2",
 "src/brand/fonts/nunito-latin-900-normal-BVB1fGs6.woff2",
 "src/brand/fonts/patrick-hand-latin-400-normal.woff2",
 "shell/app.1389e03a45.css",
 "shell/app.e46754799e.js",
 "shell/brand-scoped.css",
 "shell/fonts/big-shoulders-stencil-latin-800-normal-lzTnT0xv.woff2",
 "shell/fonts/big-shoulders-stencil-latin-900-normal-BMLTXZai.woff2",
 "shell/fonts/cormorant-garamond-latin-500-italic-Y14P-dkT.woff2",
 "shell/fonts/cormorant-garamond-latin-500-normal-BsRWmXhO.woff2",
 "shell/fonts/jetbrains-mono-latin-500-normal-BWZEU5yA.woff2",
 "shell/fonts/jetbrains-mono-latin-600-normal-C8RAYTDA.woff2",
 "shell/fonts/nunito-latin-600-normal-Br8yIETf.woff2",
 "shell/fonts/nunito-latin-700-normal-Dort48En.woff2",
 "shell/fonts/nunito-latin-800-normal-Dz8SOQK_.woff2",
 "shell/fonts/nunito-latin-900-normal-BVB1fGs6.woff2",
 "shell/fonts/patrick-hand-OFL.txt",
 "shell/fonts/patrick-hand-latin-400-normal.woff2",
 "shared/offline.js",
 "shared/pwa.js",
 "shared/tara-bar.css",
 "shared/tara-bar.js",
 "icons/apple-touch-icon.png",
 "icons/favicon-32.png",
 "icons/icon-192.png",
 "icons/icon-512.png",
 "icons/icon-maskable-192.png",
 "icons/icon-maskable-512.png",
 "icons/icon.svg",
 "objects/vendor/three.js",
 "intuition/engine.js",
 "intuition/node-film.js"
];
const ASSETS = [
 "assets/bank-alignment-science.4184703605.gz",
 "assets/bank-capstone-weeks-12-14.b94d2afac1.gz",
 "assets/bank-week-01.97f0a17bf5.gz",
 "assets/bank-week-02.b46894ba2c.gz",
 "assets/bank-week-03.e402b40dc3.gz",
 "assets/bank-week-04.52a60ce7e0.gz",
 "assets/bank-week-05.e722a93980.gz",
 "assets/bank-week-06.8a26447697.gz",
 "assets/bank-week-07.2508c32295.gz",
 "assets/bank-week-08.7c7ad240c5.gz",
 "assets/bank-week-09.7da4a0fd83.gz",
 "assets/bank-week-10.f8789693d4.gz",
 "assets/bank-week-11.f55d98dace.gz",
 "assets/calendar.b1e07983f2.gz",
 "assets/cases.1c86498e41.gz",
 "assets/concepts-index.58b3603c16.gz",
 "assets/demo-backprop-training.5eeb194703.gz",
 "assets/demo-convolutions-cnn.25e0f79ab1.gz",
 "assets/demo-evals-pipeline.aae94f91a0.gz",
 "assets/demo-induction-heads-patching.02d2eccdaa.gz",
 "assets/demo-policy-gradients-ppo.cfeed03af8.gz",
 "assets/demo-residual-stream-bus.eb936b6b60.gz",
 "assets/demo-rl-foundations-dqn.6dc943a4c3.gz",
 "assets/demo-rlhf-overoptimisation.553334733b.gz",
 "assets/demo-sampling-decoding.5801722024.gz",
 "assets/demo-steering-persona-vectors.d34e3a1bd0.gz",
 "assets/demo-superposition-sae.1a42db15a7.gz",
 "assets/demo-tensors-einops.16bb129845.gz",
 "assets/demo-transformer-block.10ba81a245.gz",
 "assets/engine.4488080099.gz",
 "assets/layer.90b8852133.gz",
 "assets/manual.4c00b7f5e2.gz",
 "assets/map.d01322866b.gz",
 "assets/pack-alignment-science.990b8cf7fc.gz",
 "assets/pack-capstone-weeks-12-14.75f366db03.gz",
 "assets/pack-week-01.2938a2ba3f.gz",
 "assets/pack-week-02.334c154221.gz",
 "assets/pack-week-03.7d439e2d93.gz",
 "assets/pack-week-04.8a8ca1b194.gz",
 "assets/pack-week-05.fab343ee5a.gz",
 "assets/pack-week-06.da62e03143.gz",
 "assets/pack-week-07.2a2b371317.gz",
 "assets/pack-week-08.7eae5a2698.gz",
 "assets/pack-week-09.15b4ffd516.gz",
 "assets/pack-week-10.7cc3e6571e.gz",
 "assets/pack-week-11.888985d960.gz",
 "assets/plan.1d666e0f23.gz",
 "assets/schedule.eb742869aa.gz",
 "assets/sprint.c8e2194e19.gz",
 "assets/tier-alignment-science.58d874490f.gz",
 "assets/tier-backprop-training.611609e304.gz",
 "assets/tier-capstone-weeks-12-14.f81e09370a.gz",
 "assets/tier-convolutions-cnn.eca6877e89.gz",
 "assets/tier-evals-pipeline.80a62572ef.gz",
 "assets/tier-induction-heads-patching.8d05b3a08c.gz",
 "assets/tier-plan.3849150f47.gz",
 "assets/tier-policy-gradients-ppo.2d0ed5a304.gz",
 "assets/tier-residual-stream-bus.17021d59cd.gz",
 "assets/tier-rl-foundations-dqn.128d8c7996.gz",
 "assets/tier-rlhf-overoptimisation.5ad0850a2e.gz",
 "assets/tier-sampling-decoding.e698c7771d.gz",
 "assets/tier-steering-persona-vectors.a2b7f0b456.gz",
 "assets/tier-superposition-sae.56c27098e5.gz",
 "assets/tier-tensors-einops.a858a369a4.gz",
 "assets/tier-transformer-block.25fa46e8b7.gz",
 "assets/tier-week-01.629259b569.gz",
 "assets/tier-week-02.c02ae46313.gz",
 "assets/tier-week-03.f69a11a059.gz",
 "assets/tier-week-04.2db02cd433.gz",
 "assets/tier-week-05.c646f66084.gz",
 "assets/tier-week-06.3b54536b8f.gz",
 "assets/tier-week-07.c2a098e941.gz",
 "assets/tier-week-08.41f3408311.gz",
 "assets/tier-week-09.9695ec0ed8.gz",
 "assets/tier-week-10.7560382f9f.gz",
 "assets/tier-week-11.babea45c8f.gz"
];                      // the assets/* files today's documents name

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
