# Node films and 3D twins: builder spec (27 Sep 2026)

Goal: every one of the 215 concept-map nodes gets its own short storytelling film (paper collage,
faceless stick figures, WebAudio music, ends in something playable) and its own 3D twin, in the
same spirit as the 28 hand-built Films and Object Lessons. A shared renderer draws them from one
JSON spec per node, so your job is the writing: the allegory, the captions, the playable ending,
the 3D parameters. The script is where all the value is.

Write each node to `intuition/nodes/<id>.json` (id = concept-map id),
one file per node, as soon as it is finished. Check it parses:
`node -e "JSON.parse(require('fs').readFileSync(process.argv[1]))" <file>`. Never run git, never
touch any other file. Work through your node list in the order given (earliest weeks first).

## Where the facts come from (read only these, keep it light)

- The node: `jq '.[] | select(.id=="<id>")' src/data/concept-map.json`
  (label, section, week, plain, applied_use, parents, children, siblings, sibling_notes, exercise).
- Its case study if one exists: `app/data/case/<id>.json` (three tiers, real
  paper, troubleshooting). Some ids differ slightly (e.g. `induction-heads` vs `induction-head`);
  `ls app/data/case/ | grep <word>`.
- Do NOT open the multi-megabyte ARENA chapter files or study-pack HTML. If a fact is uncertain,
  say less rather than invent. Never invent a paper, number or quote.

## The explanation standard 

- Their maths background is not strong: never explain from notation alone. Land the intuition
  through an extremely accurate allegory whose parts map one-to-one onto the maths (put the
  mapping in `map`), or through the maths plus WHY it is that way.
- Depth is right-sized by an 80/20 lens over the whole course and their creative agency with AI.
  Things that will be a library call for their whole career get the `library` chip: say what it
  does, name it as a library call, move on.
- Contested research: make the call for them: "current method is X, emerging research says Y,
  what you need is Z" with the `contested` chip.
- Where 3Blue1Brown, Andrej Karpathy or Andrew Ng have a clearer framing, borrow it and credit it
  in `credit` (only framings you are sure they actually use).
- Hamming: the what, when and why, not only the how; one accurate analogy; honest about
  ambiguity; end with where else the pattern applies (`where_else`).
- Tie it back to the outcome: understanding and steering AI (a line in the last chapter).
- Warm, playful, story-first, zero exam feel. Stick figures are faceless: never mention faces.
- Plain English in tier 1, working-programmer English in tier 2, precise expert terms in tier 3.
  Tier 1 caption <= 160 chars, tiers 2 and 3 <= 260 chars. Captions may use <b> and <code>.
  No em dashes.

## Spec format

```jsonc
{
  "id": "einops-rearrange",
  "title": "Relabel the boxes, not the contents",        // the allegory in 3-7 words
  "week": 1,                                             // node week (null stays null)
  "need": "core",                                        // core | exercise | library | contested
  "allegory": "One sentence: X is like Y because Z.",
  "map": [["allegory part", "maths part"], ...],          // 3-5 one-to-one pairs
  "credit": "",                                          // e.g. "Framing borrowed from 3Blue1Brown, Essence of Linear Algebra ch.3"
  "linked_film": null,                                   // ONLY for nodes listed in LINKS below
  "linked_object": null,
  "chapters": [ ... 5 to 7 chapters, total 45-75 s ... ],
  "coda": { ... one playable ending ... },
  "where_else": ["...", "..."],                          // 2-4 places the same pattern shows up
  "now": { ... where the field stands, optional ... },    // see "Where this stands" below
  "hamming": { "what": "...", "when": "...", "why": "..." },   // one sentence each
  "object": { ... the 3D twin ... }
}
```

### Chapters

Every chapter: `name` (2-4 words), `need` (chip), `dur` (seconds, 7-12), `type`, type fields,
`cap` {"1","2","3"}. Optional on any chapter: `actor` {"pose": P, "x": 0..1, "label": "you"}
(a narrator stick figure) and `note` (a short handwritten line pinned at the top).
Poses P: idle walk run jump land point reach think shrug cheer recoil push pull carry sit type
write wave fall celebrate slump dance.
Colours: night dusk paper cream pink peach orange butter mint green sky lav ink chalk red teal.
Positions are 0..1 fractions of the stage (x left to right, y top to bottom).

- `story`: the allegory acted out. `setting` night|dusk|day|room. `actors` [{pose, x, to?, label?}]
  1-3 figures (`to` = walks there during the chapter). `props` [{kind, x, y, w?, h?, label?, color?}]
  kind: box | card | circle | lamp | egg | cat | flag | door | crate | scale | stack | bridge | cloud.
  `arrows` [[x1,y1,x2,y2,"label?"]].
- `equation`: a formula built piece by piece, each piece with a note underneath.
  `parts` [{"t": "softmax(", "c": "ink", "note": ""}, {"t": "QKᵀ", "c": "orange", "note": "who matches whom"} ...]
  Keep total text short (<= 40 chars); use Unicode (ᵀ √ Σ ∂ θ ∇ ≈ ·), not LaTeX.
- `plot`: `curves` [{"f": "JS expression in x", "c": "orange", "label": "ReLU"}], `x` [a,b],
  `y` [a,b], `dot` true (a bead rides the first curve), `marks` [{"x": 0, "label": "kink"}].
- `grid`: a tensor or matrix. `rows`, `cols`, optional `values` [[...]] (small numbers or short
  strings), `labels` {"rows": [...], "cols": [...]}, `title`, `highlight` [[r,c], ...] (lit in
  order), optional `to` {"rows": r2, "cols": c2} (animated reshape, same cell count, row-major).
- `graph`: `nodes` [{"id","label","x","y","c"}], `edges` [["from","to","label?"]],
  `flow` forward | backward | none (pulses along edges).
- `bars`: `labels`, `from` [...], `to` [...] (bars grow from one to the other), `title`.
- `compare`: `left` {"title","lines":[...],"c"}, `right` {...}, `verdict` "one line".
- `cards`: `items` [...] 2-4 short cards dealt onto the table (good for the closing chapter).

Shape of a good film: hook with the problem (story) -> the allegory (story) -> the maths inside
the allegory (equation / plot / grid / graph) -> the gotcha or the common bug (compare or story)
-> why it matters for understanding and steering AI + where else (cards). Vary scene types.

### Coda: the playable ending (pick the one that fits; make it genuinely poke-able)

Expressions are plain JavaScript. Available helpers: relu sigmoid tanh exp log sqrt abs pow
max min floor round clamp(v,a,b) softmax(arr) sum(arr) mean(arr) dot(a,b) norm(arr)
range(n) PI E, plus the param ids as variables.

- `sliders`: `title`, `params` [{"id","label","min","max","step","value"}] (1-3),
  `curves` [{"f": "expression in x and params", "c", "label"}], `x`, `y`,
  `readouts` [{"label", "f": "expression in params"}], `caption` {"1","2","3"}.
- `bars`: `title`, `labels`, `params` (1-3), `f` "expression returning an array" (same length
  as labels), `y` [lo,hi], `readouts`, `caption`.
- `grid`: `title`, `rows`, `cols` (<= 8), `init` "expression in r and c", `click` toggle | inc,
  `readouts` [{"label", "f": "expression using G (array of rows)"}], `caption`.
- `match`: `title`, `pairs` [["term","meaning"], ...] 4-6 pairs (shuffled every play; the user
  has near-eidetic memory, so never rely on order), `caption`.

Captions tell the user what to try and what to notice ("Drag T towards 0 and watch...").

### Object: the 3D twin

A physical object you could hold (Hamming: one accurate analogy, in solid form).
```jsonc
"object": {
  "title": "The relabelling crate",       // "The <noun>"
  "subtitle": "one line",
  "kind": "surface | bars | blocks | points | graph",
  // kind fields, below
  "knobs": [{"id","label","min","max","step","value"}],   // 0-3, usable in expressions
  "beats": [ {"cap": {"1","2","3"}, "view": "iso|front|top|side|close", "set": {"knobId": v}} ],  // 4-6
  "predict": [ {"q": "question", "options": [{"t": "...", "ok": true}, {"t": "..."}], "why": "..."} ],  // 2-3
  "where": "one line: where else this shape shows up"
}
```
Colours (semantic, same meaning on every object): grad (red) data (blue) dir (violet) good
(green) prob (amber) aux (teal) brass plaster ink.
- `surface`: `f` "expression in x, y and knobs", `x` [a,b], `y` [a,b], optional
  `ball` {"x","y","lr": number or knob id, "steps": 60} (a bead descends the surface),
  `marks` [{"x","y","label"}].
- `bars`: `rows`, `cols` (<= 12), `f` "expression in r, c and knobs" or `values` [[...]],
  `labels` {"rows","cols"}, `c` colour.
- `blocks`: `items` [{"label","h" (0.2-2),"c"}] 2-10, `axis` x|y, `stream` true for a tube
  threading every block (residual stream, pipelines), `gap` 0.1-0.6.
- `points`: `clusters` [{"label","c","center":[x,y,z],"spread","n"}] (coords within -1.5..1.5),
  `arrows` [{"from","to","label","c"}], optional `plane` {"normal":[x,y,z],"label"}.
- `graph`: `nodes` [{"id","label","pos":[x,y,z],"c"}] (coords within -1.5..1.5),
  `edges` [["a","b"]], `flow` true.

## LINKS: existing hand-built pieces (do not make a second)

For these nodes set the listed field(s) and skip that half (a linked film needs no `chapters` or
`coda`; a linked object needs no `object`). Still fill title, need, allegory, where_else, hamming.
- films: einsum films/deep-w01-einsum.html · convolution films/deep-w02-conv.html ·
  adam films/deep-w03-adam.html · backprop-and-topological-order films/deep-w04-backprop.html ·
  attention-head films/deep-w05-attention.html · sampling films/deep-w06-sampling.html ·
  induction-heads films/deep-w07-induction.html ·
  indirect-object-identification films/deep-w08-ioi.html ·
  superposition films/deep-w08-superposition.html · dqn films/deep-w09-dqn.html ·
  rlhf films/deep-w10-ppo-rlhf.html · steering-vector films/deep-w12-steering.html
- objects: einsum o/d01-cube.html · residual-block o/d02-highway.html · adam o/d03-step.html ·
  qk-circuit o/d05-circuits.html · transformerlens o/d06-shelf.html · k-composition o/d07-relay.html ·
  superposition o/d08-polytope.html · sparse-autoencoder o/d08-dictionary.html ·
  dqn o/d09-cartpole.html · rlhf-kl-penalty o/d10-leash.html · trusted-monitoring o/d11-threshold.html ·
  steering-vector o/d12-dial.html · transformer-block o/north-machine.html

## Worked example

See `intuition/nodes/einops-rearrange.json` for the bar to match.

## Where this stands (`now`)

An idea whose practice has moved on carries a dated note, shown on the Keep step by app/standing.js. Leave it out
when nothing has changed: most of the 215 ideas are maths or definitions and need none.

```jsonc
"now": {
  "asof": "2026-12",                 // the month the sources were last read
  "was": "...",                      // optional: what older lessons got wrong
  "use": "...",                      // what to do today
  "emerging": "...",                 // where research is heading, said as a direction and not as a fact
  "skip": "...",                     // what does not matter for using it
  "sources": [{ "title": "...", "url": "https://..." }]
}
```

One or two plain sentences per line, at most 215 characters, no em dashes. Make the call, and say so when it is
open. Only cite pages you have read. The checkable facts behind a note also go in `freshness/claims/`, so the
freshness checker can say when a note needs another look. Change the fact there, the note, and any caption together.
