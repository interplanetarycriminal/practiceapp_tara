# Bench exercises: the format

One JSON file per exercise, `app/bench/ex/<id>.json`. Code fields are strings (a list of lines is also fine; it is
joined with newlines). `python3 app/bench/check.py [ids] [--week 5]` runs them in ordinary Python with the same
`harness.py` the browser uses. `node app/bench/build-index.js` validates and writes `index.json`.

| Field | What |
| --- | --- |
| `id` | file name |
| `idea`, `also` | exact ids from `app/data/line.json`. `idea` decides the place on the path |
| `week`, `section`, `minutes` | 0-14, `"[1.1]"`, 2 to 6 |
| `title` | the job as a person would say it: "Stop the model reading ahead" |
| `brief` | `{"1","2","3"}` plain, generalist, expert. At most ~45 words each |
| `why` | one line: where this exact function sits in the real thing |
| `setup` | hidden Python run first, in a fresh namespace. `np` is already there; import `einops` yourself. Seed your randomness: `rng = np.random.default_rng(0)` |
| `starter` | what the editor opens with. Keep the `def` line, a shape comment and `...`. Must parse |
| `solution` | the reference. Every check lights with it |
| `checks[]` | `name` (a lamp, 2 to 5 words, says what is true), `code` (asserts; the learner's names, setup's names, and `ref.<name>` for the reference's), `hint` |
| `shows[]` | `title`, `mine` (expression, learner's function), `want` (same expression, reference), `kind`, `rows`, `cols`, `range`, `note` |
| `hints` | three: nudge, stronger nudge, almost the answer in words |
| `torch` | the same idea in PyTorch, a few lines, your own words |
| `then` | one question: change X, predict Y |

**Each check and each picture gets a fresh namespace** (setup, then code), so they cannot spoil each other. Keep setup
well under 50 ms.

**Kinds of picture**
- `heat`: 1 or 2 axes. `range: null` picks its own scale; if any number is negative the colours centre on 0.
  Up to about 12 x 12 cells the numbers are written in the cells. `rows` / `cols` are labels (tokens, names).
- `bars`: 1 axis; `cols` are the labels. Two axes: one group of bars per row.
- `line`: 1 axis, or `[series, points]` with `rows` as the series names.
- `image`: `[h, w]` grey or `[h, w, 3]` colour, 0 to 1 (or give `range`). 8 to 96 pixels a side looks best.
- `text`: a string or a list of strings (drawn as tiles, compared one by one).
- `plane`: things on a 2D map. A dict with any of: `path` `[n,2]` (or `[k,n,2]`), `points` `[n,2]`, `group` `[n]` (0, 1, 2 colours
  the points), `arrows` `[k,2]` (from the origin), `lines` `[k,2,2]`, `field` `[h,w]` (a landscape behind, row 0 at the
  bottom), `extent` `[x0,x1,y0,y1]`.

A show may use `"given": "expr"` instead of `mine`/`want`: a picture of what the learner starts from (the messy
photo, the scores before the mask). One is often worth having. It goes first.

A good exercise: one function, 2 to 8 lines to write, a picture that looks clearly wrong until it is right and
clearly right when it is, and three or four lamps that light one after another as the idea arrives (shape first, then
the property, then the values). One lamp should catch the classic mistake, and its hint should name it.

**Two extras.** A `heat` expression may return `dict(data=grid, rows=[...], cols=[...])` when the labels depend on the
answer. `"loose": true` on a show means there is more than one good answer, so cells that differ from the target are not
marked. For `line`, `cols` are the tick labels along the bottom, spread evenly. NaN cells in a `heat` are left empty
(handy as gaps between tiles).
