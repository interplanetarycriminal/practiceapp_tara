# Installing, updating, offline

One service worker, `sw.js`, looks after the whole site. `tools/build-sw.js` writes it from `tools/sw.tpl.js`; its
`VERSION` is a hash of every file it saves up front.

## What a learner gets

- **Opens at once**, from the saved copy, and works offline after one visit.
- **Never a mix of two versions.** The core is saved whole or not at all, and a page and its modules come from one version.
- **No surprise reload.** Someone in the middle of an idea stays there; a small note can offer the new version.

## How it answers

| Files | Answer |
| --- | --- |
| core: `index.html`, `app/**`, `library.html`, `shell/`, `shared/`, brand, icons, film engine, three.js | On a page load the worker asks the server for its own current version, for 1.5 s at most. Same version or no answer: the saved core. Newer: that page, and everything it loads, comes from the network. |
| `assets/`, `vendor/`, hashed `shell/` files | saved copy first; their names or folder version change with their contents |
| films, ideas, 3D, Lab pages | network first; the saved copy after 3 s or when offline |
| `lab/model/*`, SAE dictionaries | not touched: the Lab keeps its own copy |

On `localhost` the core is always network first, so an edit shows on the next reload without a build.

## In the page: `shared/pwa.js`

```js
import { register, install, state } from './shared/pwa.js';
register({
  onUpdate(apply) { /* show "A new version is ready"; call apply() when they say yes: one reload */ },
  onInstallable(yes) { /* show or hide the install button; the button calls install() */ },
  onInstalled() { /* a thank you */ }
});
state();   // {installed, installable, offlineReady, updateReady, ios}
```

`install()` resolves to `'accepted'`, `'dismissed'` or `'unavailable'`. Safari has no install box: when `state().ios` is
true and `installed` is false, show "Share, then Add to Home Screen" instead.

What happens on a deploy: a page that is already open hears `onUpdate`; a page opened after the deploy is already the new
one, and the workers change over without a word. If another tab said yes first, `onUpdate` comes with a plain reload.

## Save everything for offline: `shared/offline.js`

```js
import { groups, status, save, remove } from './shared/offline.js';
await groups();   // [{id:'ideas', label:'Every idea', about:'…', bytes, files}, library, build, lab]
await status();   // {ideas:{state:'none'|'part'|'saved'|'changed', saved, bytes, files, savedFiles}, …, room:{used, free, kept}}
const stop = new AbortController();
await save('ideas', (p) => { bar.value = p.saved / p.bytes; }, stop.signal);
await remove('ideas');
```

| Group | What | Size |
| --- | --- | --- |
| `ideas` | every idea's film, 3D model, questions and cases | about 9 MB |
| `library` | packs, demos, cases, map, sprint, drill questions | about 4 MB |
| `build` | Python, NumPy, einops and the exercises | about 15 MB |
| `lab` | GPT-2 small (128 MB) with neuron notes and results | about 190 MB |

The page does the downloading, so it has to stay open. Stopping keeps what arrived, and `save()` again fetches only what is
missing or has changed since. `save()` rejects with the reason (no connection, disk full, `AbortError` when stopped).
The lists, with sizes and hashes, are in `app/data/offline.json`.

## Messages to the worker

`pwa.js` handles these; they are here for anyone writing their own page.

| Message | Answer |
| --- | --- |
| `{type:'tara:hello'}` with a `MessagePort` | `{version, fresh}`; `fresh` means this page came from a newer version than the worker |
| `{type:'tara:activate'}` | the waiting worker takes over |

Requests with an `x-tara-save` header go straight to the network, so saving never reads a stale copy.

## Manifest

`manifest.json` keeps `id: "./"`, so copies installed before carry over. To do: add screenshots, which give Chrome and Edge
a richer install box, once they exist:

```json
"screenshots": [
  { "src": "docs/shots/wide.png", "sizes": "1360x850", "type": "image/png", "form_factor": "wide", "label": "The path" },
  { "src": "docs/shots/narrow.png", "sizes": "780x1688", "type": "image/png", "form_factor": "narrow", "label": "One idea" }
]
```

`sizes` must match the files exactly.

## Trying it

`python3 serve.py`, open the page, then in the browser's developer tools: Application → Service workers. To see the update
flow as it is online, use `http://anything.localhost:8437`, which browsers treat as secure but the worker does not treat as
a developer's machine. To start over: Application → Storage → Clear site data (this clears progress too).
