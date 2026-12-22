# How it fits together

A static site: HTML, CSS and native ES modules, served as they are. No framework, no bundler, no server, no request to
another origin. Every URL is relative, so it works under any folder.

## The pieces

| Folder | What | Built by |
| --- | --- | --- |
| `index.html`, `app/` | the app: path, idea player, recall, build | by hand, see `app/CONTRACT.md` |
| `app/lesson.js`, `app/lessons/` | lessons you do: one working picture, three real lessons. Ideas listed in `lessons/index.js` open as one; the rest still open as a story | by hand, see [LESSON-SPEC.md](LESSON-SPEC.md); `node tools/check-lessons.mjs` |
| `app/data/line.json`, `q/`, `case/` | the order of everything, the questions, the cases per idea | `tools/build-line.js` |
| `src/data/bridges.json` | the line that leads from each idea to the next, and the everyday words that find it | by hand |
| `app/keepsakes/` | one 3D object per week, unlocked when its lamps are lit: `index.json`, a model and a picture each | models made with Tripo3D |
| `app/bench/` | the Python exercises; `FORMAT.md` says how to write one | `app/bench/build-index.js` |
| `library.html`, `shell/` | the long-form reader | `tools/build-shell.js` from `src/` |
| `assets/*.gz` | the reader's 76 pages and banks, named by their contents | `tools/timeless.js` |
| `classic.html`, `js/`, `css/` | the first version of the library, frozen | nobody; it holds the payload list |
| `next.html` | sends old links to `library.html`, hash and query kept | `tools/build-shell.js` |
| `intuition/` | the films: `films/*.html` by hand, `nodes/*.json` one storyboard per idea | |
| `objects/` | the 3D models | |
| `lab/` | GPT-2 in the browser, saved results, and `bench/` for running bigger models on your own card | |
| `shared/` | the bar on standalone pages, `pwa.js`, `offline.js` | |
| `vendor/` | Pyodide, three.js, highlight.js, fonts | |
| `freshness/` | what the content claims, where it says so, its sources and when they were last checked | by hand, see [FORMAT.md](../tools/freshness/FORMAT.md); `node tools/freshness/fresh.mjs lint` |
| `sw.js`, `app/data/offline.json` | the service worker and the offline list | `tools/build-sw.js` |

## Building

```
node tools/build.js            everything, in order
node tools/build.js --check    writes nothing, says what is out of step (exit 1)
```

The order: `timeless` (payloads) → bench index → `build-line` → `build-shell` → `build-sw`. The worker comes last because
its version is a hash of the files it saves, so **run the build after any change**, even to one CSS file; without it,
installed copies do not learn that something is new. `tools/icons.js` redraws the icons and is run by hand.

`tools/timeless.js` rewrites payloads from reviewed rules in `tools/timeless/`: dates and other traces of one cohort come
out, code samples are our own, CDN links become `vendor/`. It prints every change, gives changed files a new name, updates
the lists in `classic.html` and `library.html`, and changes nothing on a second run. `--list` shows what each rule did.

## Staying true

`tools/freshness/` checks the records in `freshness/claims/` against their sources every Monday (`.github/workflows/freshness.yml`) and
reports only what changed. When you write something that could go out of date, add a record; when you edit a sentence a record quotes, `lint` says so.
The folder is self-contained and can be copied into other projects: [README](../tools/freshness/README.md).

## Library inside the app

The app shows long-form pages in a frame: `library.html?embed=1#<route>`.

Routes: `#library`, `#packs`, `#packs/week-3`, `#week-05`, `#demos`, `#demo/<slug>`, `#cases`, `#cases/<slug>`, `#map`,
`#map/node=<id>`, `#sprint`, `#sprint/day-3`, `#drill/week-05`, `#plan/week-5`, `#manual`, `#view/<path to a film or 3D page>`,
`#search/<words>`. The names `week-01` to `week-11` are study packs, not weeks; `#packs/week-3` is the week.

With `?embed=1` the reader has no bar of its own. Messages, all same-origin `postMessage`:

| Direction | Message | When |
| --- | --- | --- |
| frame → app | `{type:'tara:route', hash, title}` | its route or title changed (the title can follow a moment later) |
| frame → app | `{type:'tara:tier', n}` | the depth was changed inside a page, 1 to 3 |
| app → frame | `{type:'tara:tier', n}` | set the depth (a change to `localStorage['tara.tier']` works as well) |

Links to an idea or to the path (`#idea/<id>`, `#path/w4`, `#recall`, `#build`) set the hash of the top window. A page that
frames films or 3D models sets `window.TARA_SHELL = 'v2'`, which tells them to leave out their own bar.

Without `?embed=1` the reader stands alone: it opens on `#library` and its Path button goes to `index.html#path`.

## Standalone pages

Films, 3D models and the Lab show the shared bar (`shared/tara-bar.js`) when opened directly. `?from=idea/<id>` turns the
back link into "The idea" and is passed on between the film and the 3D model.

## What is kept in the browser

| Key | What |
| --- | --- |
| `tara.path.v1` | where the learner is: `{cur: '<idea id>', week: n, ...}`; the Lab, North Star and Model Room read it |
| `tara.tier` | depth, 1 to 3 (`tara.resolution` is an older name, kept in step) |
| `tara.v2.theme` | `light`, `dark`, or absent for the system's choice |
| `tara.lab.*` | the Lab's settings and finished missions |
| Cache Storage `tara-*` | saved files, see [PWA.md](PWA.md) |

## Payloads

`window.__MANIFEST` in `library.html` lists `{key, section, kind, raw, enc, gz, file}` per payload. A payload is raw gzip,
fetched and unpacked with `DecompressionStream`. If a host adds `Content-Encoding: gzip` the browser has unpacked it
already; the loader looks at the first two bytes and handles both. `.gitattributes` keeps git from touching these files.

## Older documents

`docs/history/` holds the reports, contracts and working notes from earlier versions. They describe code and calendars that
are gone.
