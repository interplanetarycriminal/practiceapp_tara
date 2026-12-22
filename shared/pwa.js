/* shared/pwa.js: installing, and quiet updates. docs/PWA.md has the picture.
 *
 *   import { register, install, state } from './shared/pwa.js';
 *   register({
 *     onUpdate(apply) {},       a newer version is saved and ready; show a small note, call apply() when the
 *                               learner says so (it reloads this page once, into the new version)
 *     onInstallable(yes) {},    true: the browser will show its install box when you call install();
 *                               false: not any more (installed, or already used)
 *     onInstalled() {}          the app was just installed
 *   });
 *
 * Nothing here ever reloads the page by itself. Safe to call more than once, on any page of the site, and
 * where there are no service workers (file://, some private windows): then it only answers state().
 */
const ROOT = new URL('../', import.meta.url);
const ears = { update: new Set(), installable: new Set(), installed: new Set() };
const tell = (k, ...a) => ears[k].forEach((f) => { try { f(...a); } catch (e) { console.error(e); } });

let prompt = null, ready = null, applying = false, reg = null, started = null;

const standalone = () => ['standalone', 'window-controls-overlay', 'minimal-ui', 'fullscreen'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
const canWork = () => 'serviceWorker' in navigator && window.isSecureContext && /^https?:$/.test(location.protocol);

/** What this copy of the app is: {installed, installable, offlineReady, updateReady, ios} */
export function state() {
  return {
    installed: standalone(),                         // running in its own window
    installable: !!prompt,                           // install() will show the browser's box
    offlineReady: canWork() && !!navigator.serviceWorker.controller,
    updateReady: !!ready,
    /* Safari has no install box: Share, then "Add to Home Screen" (iPhone, iPad) or "Add to Dock" (Mac) */
    ios: /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  };
}

/** Show the browser's install box. -> 'accepted' | 'dismissed' | 'unavailable' */
export async function install() {
  if (!prompt) return 'unavailable';
  const p = prompt;
  prompt = null;                                     // a prompt works once
  tell('installable', false);
  await p.prompt();
  return (await p.userChoice).outcome;
}

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; tell('installable', true); });
addEventListener('appinstalled', () => { prompt = null; tell('installable', false); tell('installed'); });

/* ask the worker in charge of this page which version it is, and whether this page is already newer */
function hello(worker) {
  return new Promise((done) => {
    const ch = new MessageChannel();
    const t = setTimeout(done, 1500, null);
    ch.port1.onmessage = (e) => { clearTimeout(t); done(e.data); };
    worker.postMessage({ type: 'tara:hello' }, [ch.port2]);
  });
}

async function waiting(worker) {
  const me = navigator.serviceWorker.controller;
  if (!me) return;                                   // first visit: nothing older is running
  const h = await hello(me);
  /* This page came from the network already, so it is the new version (or the worker in charge is from before
     this protocol): change workers without a word. The page stays as it is. */
  if (!h || h.fresh) { worker.postMessage({ type: 'tara:activate', silent: true }); return; }
  ready = () => { applying = true; worker.postMessage({ type: 'tara:activate' }); };
  tell('update', ready);
}

function watch(worker) {
  if (!worker) return;
  const look = () => { if (worker.state === 'installed') waiting(worker); };
  worker.addEventListener('statechange', look);
  look();
}

async function start() {
  if (!canWork()) return null;
  const had = !!navigator.serviceWorker.controller;
  let changed = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applying) { if (!changed) { changed = true; location.reload(); } return; }
    if (!had || !ready) return;                      // the first worker, or a silent change
    /* another tab said yes: this one offers its own reload */
    ready = () => location.reload();
    tell('update', ready);
  });
  try {
    reg = await navigator.serviceWorker.register(new URL('sw.js', ROOT).href, { scope: ROOT.href, updateViaCache: 'none' });
  } catch (e) { console.warn('offline copy not available:', e.message); return null; }
  if (!reg) return null;
  watch(reg.waiting || reg.installing);
  reg.addEventListener('updatefound', () => watch(reg.installing));
  /* a page left open: look again when it is looked at, at most once an hour */
  let last = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || Date.now() - last < 36e5) return;
    last = Date.now();
    reg.update().catch(() => {});
  });
  return reg;
}

export function register({ onUpdate, onInstallable, onInstalled } = {}) {
  if (onUpdate) { ears.update.add(onUpdate); if (ready) onUpdate(ready); }
  if (onInstallable) { ears.installable.add(onInstallable); if (prompt) onInstallable(true); }
  if (onInstalled) ears.installed.add(onInstalled);
  if (!started) started = start();
  return started;
}
