/* shared/offline.js: "save this for offline", one part of the app at a time. docs/PWA.md has the picture.
 *
 *   import { groups, status, save, remove } from './shared/offline.js';
 *   await groups()                   [{id, label, about, bytes, files}]      ideas | library | build | lab
 *   await status()                   {ideas: {state, saved, bytes, files, savedFiles}, ..., room: {used, free, kept}}
 *                                    state: 'none' | 'part' | 'saved' | 'changed' (saved, and newer files exist)
 *   await save('ideas', (p) => {}, signal)   p = {id, saved, bytes, files, savedFiles}; resolves to status()[id]
 *   await remove('ideas')
 *
 * The files go into Cache Storage as tara-save-<id>; the service worker answers from there when the network
 * does not. The page does the fetching, so keep it open; stopping half way keeps what arrived, and save()
 * again fetches only what is missing or changed. The Lab's model goes where the Lab itself looks for it
 * (tara-lab-model), so saving here and downloading there are the same download.
 */
const ROOT = new URL('../', import.meta.url);
const LIST = new URL('app/data/offline.json', ROOT).href;
const NAME = (id) => 'tara-save-' + id;
const LAB = 'tara-lab-model';
const INDEX = new URL('__saved__', ROOT).href;       // {path: hash} of what a cache holds
const urlOf = (p) => new URL(p, ROOT).href;
const isModel = (p) => p.startsWith('lab/model/');
const can = () => typeof caches !== 'undefined' && window.isSecureContext;

let list = null;
async function load() {
  if (!list) {
    list = fetch(LIST).then((r) => { if (!r.ok) throw new Error('offline list: ' + r.status); return r.json(); });
    list.catch(() => { list = null; });
  }
  return (await list).groups;
}
async function group(id) {
  const g = (await load()).find((x) => x.id === id);
  if (!g) throw new Error('no part called ' + id);
  return g;
}
async function indexOf(cache) {
  const r = await cache.match(INDEX);
  return r ? r.json() : {};
}
const setIndex = (cache, idx) => cache.put(INDEX, new Response(JSON.stringify(idx), { headers: { 'Content-Type': 'application/json' } }));

export async function groups() {
  return (await load()).map(({ id, label, about, bytes, files }) => ({ id, label, about, bytes, files: files.length }));
}

async function one(g) {
  const out = { state: 'none', saved: 0, bytes: g.bytes, files: g.files.length, savedFiles: 0 };
  if (!can()) return out;
  const idx = (await caches.has(NAME(g.id))) ? await indexOf(await caches.open(NAME(g.id))) : {};
  const lab = g.files.some((f) => isModel(f[0])) && (await caches.has(LAB)) ? new Set((await (await caches.open(LAB)).keys()).map((r) => r.url)) : new Set();
  let old = 0;
  for (const [p, bytes, hash] of g.files) {
    if (isModel(p) ? lab.has(urlOf(p)) : idx[p] === hash) { out.saved += bytes; out.savedFiles++; } else if (idx[p]) old++;
  }
  const mine = Object.keys(idx).length;
  out.state = out.savedFiles === out.files ? 'saved' : old && old + out.savedFiles >= mine && out.savedFiles + old > out.files / 2 ? 'changed' : out.savedFiles ? 'part' : 'none';
  return out;
}

export async function status() {
  const out = {};
  for (const g of await load()) out[g.id] = await one(g);
  let room = {};
  try {
    const e = await navigator.storage.estimate();
    room = { used: e.usage || 0, free: Math.max(0, (e.quota || 0) - (e.usage || 0)), kept: await navigator.storage.persisted() };
  } catch (e) { /* not told */ }
  return Object.assign(out, { room });
}

export async function save(id, onProgress, signal) {
  if (!can()) throw new Error('this browser cannot keep files here (it needs https or localhost)');
  const g = await group(id);
  /* ask the browser not to clear this when the disk fills up; it may say no */
  try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* */ }
  const cache = await caches.open(NAME(id)), idx = await indexOf(cache);
  const lab = g.files.some((f) => isModel(f[0])) ? await caches.open(LAB) : null;
  const want = new Set(g.files.map((f) => f[0]));
  for (const p of Object.keys(idx)) if (!want.has(p)) { await cache.delete(urlOf(p)); delete idx[p]; }

  const p = { id, saved: 0, bytes: g.bytes, files: g.files.length, savedFiles: 0 };
  const say = () => { if (onProgress) onProgress({ ...p }); };
  const todo = [];
  for (const f of g.files) {
    if (isModel(f[0]) ? await lab.match(urlOf(f[0])) : idx[f[0]] === f[2]) { p.saved += f[1]; p.savedFiles++; } else todo.push(f);
  }
  say();

  let since = 0, failed = null;
  const worker = async () => {
    for (let f = todo.shift(); f && !failed; f = todo.shift()) {
      const [path, bytes, hash] = f;
      if (signal && signal.aborted) { failed = signal.reason || new DOMException('stopped', 'AbortError'); return; }
      let got = 0;
      try {
        const res = await fetch(urlOf(path), { cache: 'no-cache', headers: { 'x-tara-save': '1' }, signal });
        if (!res.ok) throw new Error(path + ': ' + res.status);
        /* read it here, to count as it comes and to keep a plain response */
        const parts = [], from = res.body.getReader();
        for (;;) {
          const { done, value } = await from.read();
          if (done) break;
          parts.push(value); got += value.length; p.saved += value.length;
          if (bytes > 1e6) say();
        }
        const keep = new Response(new Blob(parts), { headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' } });
        await (isModel(path) ? lab : cache).put(urlOf(path), keep);
      } catch (e) { p.saved -= got; failed = failed || e; return; }
      p.saved += bytes - got;                        // the list's size and the wire's can differ by an encoding
      p.savedFiles++;
      if (!isModel(path)) { idx[path] = hash; if (++since % 25 === 0) await setIndex(cache, idx); }
      say();
    }
  };
  await Promise.all(Array.from({ length: id === 'lab' ? 3 : 6 }, worker));
  await setIndex(cache, idx);
  if (failed) throw failed;
  return one(g);
}

export async function remove(id) {
  if (!can()) return;
  const g = await group(id);
  await caches.delete(NAME(id));
  if (g.files.some((f) => isModel(f[0]))) await caches.delete(LAB);
}
