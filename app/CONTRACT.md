# The Path app: shared contract

## What it is for
Anyone, on any day, opens this and learns technical AI alignment faster than anywhere else. **TARA's week order is the
path; ARENA's sections hang off it.** One continuous story: *one machine. You make it learn, build it and open it,
reward it, test it, catch it, then find something new* (the six acts in `app/data/line.json`).

The learner: visual-spatial memory near eidetic, ADHD (no walls of text, no exam feel, nothing gated), not strong in
maths, learns by poking real things. Voice: plain, warm, concrete, sentence case, no jargon without a picture, no
em-dash-heavy prose, no scores, no "correct/incorrect" (use "that's it" / "not this one"). British/Australian spelling.

## Shape of the app
`index.html` + native ES modules in `app/` (no bundler, no framework, no CDN, no network at runtime beyond this origin).
Every URL is relative (served from `/practiceapp_tara/` on GitHub Pages and from localhost). Five places:

| Place | Route | What |
| --- | --- | --- |
| Path (home) | `#path`, `#path/w4` | the night city: 15 weeks, 215 lamps, one lit path; a side panel for the week |
| (idea) | `#idea/<id>` | a lesson you do where one is written (`docs/LESSON-SPEC.md`), else the idea player: guess, story, play, check, keep |
| (story) | `#idea/<id>/film` | the story of an idea that also has a lesson |
| (route) | `#to/<id>` | shortest prerequisite route to any idea |
| Recall | `#recall` | spaced return of ideas |
| Build | `#build`, `#build/<exercise>` | short Python exercises in the browser, arrays drawn |
| Lab | `lab/index.html` | live GPT-2 (its own page; needs its own window) |
| Library | `#library`, `#read/<old hash>` | everything long-form: packs, demos, cases, films, 3D, sprint; `#read/week-05` shows `library.html?embed=1#week-05` in a frame under the app's bar |

Old hashes (`#week-05`, `#cases/lora`, `#demo/x`, `#map`...) redirect to `#read/<hash>`.

`app/data/line.json` (built by `tools/build-line.js`, never hand-edited) is the one source for order: `acts[]`, `weeks[]`
(`n,name,act,arena,films,demos,...`), `sections{}`, `ideas[]` in path order (`id,label,title,plain,w,sec,grp,need,min,pre[],
next[],near[],side?,build?,lab?,case?`). `side:1` = in ARENA, not on TARA's path (a side street).
`need`: core | exercise | library (a career-long library call; fine to skim) | contested.

## Look
Tokens and fonts from `src/brand/tokens.css` / `fonts.css` (fumbleupon v1.0; read `src/brand/BRAND.md`). Linked by
index.html, so just use the variables: `--ink --card --paper --gold --accent --signal --ch-*`, `--font-ui` (Nunito),
`--font-voice` (Cormorant italic, small asides), `--font-label` (Big Shoulders Stencil, short labels), `--font-mono`.
3px ink lines and hard shadows on the layer above; one periwinkle big button per screen. The *stage* (city, films) is
the night-paper palette of the films: night `#1c2140`, `#2b3163`, dusk, cream `#f7f0e1`, butter lamp `#f7e3a0`, mint
`#b9e3cc`, peach, sky, pink (see `P` in `intuition/engine.js`). Chapter hue per act comes from `--ch-*`; on the night
stage use the act colours: found `#f2c46d`, interp `#7fb2f0`, rl `#7fd6a2`, evals `#f29a86`, align `#b79af0`, project `#79d3cb`.

## Quality bar
- 390x844 and 1360x850 both first class. No horizontal scroll, nothing covering content, tap targets >= 44px.
- Keyboard: everything reachable, visible focus, `prefers-reduced-motion` honoured. Text contrast >= 4.5:1.
- No console errors. Render on demand: nothing animates off screen or in a hidden tab.
- Look at your own screenshots, critically, and iterate until it is beautiful. Aim for astonishing, then remove things.
- This is a PUBLIC repo: no names of the owner or cohort, no machine names, no dates from one cohort's calendar.
- ARENA has published no licence: write your own words and your own code; never paste ARENA text or solutions.

## Working together
One working tree, several builders. **No git commands that change anything** (no commit, stash, checkout, reset). Edit only
the files you own; ask for changes elsewhere in your final report. A static server is already running at
http://localhost:8080 (repo root; do not stop it). Playwright is installed (`require('playwright')`, run scripts from
/tmp/w/<you>/); block service workers in tests (`serviceWorkers:'block'`). The box has 4 cores and no GPU: WebGL is
software, so keep one page open at a time, take few frames, and never run long loops. Screenshots go to /tmp/w/<you>/, not the repo.
