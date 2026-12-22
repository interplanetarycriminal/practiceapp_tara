# How to write a lesson

A story explains an idea. A lesson puts it in your hands. Each lesson is **one instrument**, met at **three depths**.
This page is the recipe; the linear layer (`app/lessons/linear-layer.js` and `app/lessons/play/gauge.js`) is a good one to copy.

## What went wrong before

All 215 stories were read as a first-time learner would read them. Five faults kept coming back:

1. The three depths changed the caption and nothing else, so Plain readers got expert pictures, knobs and summaries.
2. Vectors, dot products, slopes and probabilities were used everywhere and taught nowhere.
3. Hardly any sums were shown. In the fundamentals 16% of Plain scenes had a number in them.
4. Every idea had its own metaphor, so nothing learned in one helped with the next.
5. Lessons opened on a bug or a failure before the thing had been seen to work, and never said what you would be able to do.

## The three depths

Think of three versions of one rocket engine: the first with every pipe showing, the last with nothing left to remove.

| | On screen | For someone who wants to | Shape |
| --- | --- | --- | --- |
| **Plain** | Use it | start the engine and go | one page, one instrument, about three minutes. No symbols, no code |
| **Generalist** | Open it up | use it, or rebuild one part | the same dials as code, the shapes, the trap, a challenge |
| **Expert** | Take it apart | take it apart | one page: the claim, three builds, why it holds, what breaks, an assertion that proves it |

**Three builds** is the heart of Expert: the long way with every pipe showing, the short way, and what people ship. Say
what each step *removed* and what is *still yours*. Someone who has seen build 1 can rebuild build 3.

## The instrument

- **It does something worth wanting.** The first line says what: "This gauge can read what an AI knows." Not what the idea is.
- **Hands on within a sentence.** One line of set-up, then the first move. The words answer what they just did.
- **Same order every time.** A small one by hand; the same thing on something real; a surprise; its name; one thing to try today.
- **Real readings.** Numbers come from a real model or are computed in the page, and live in `lessons/real.js` with how they
  were made. The last line on the page says what is real and what was made up to keep the sums small.
- **The name comes last.** "You just ran backpropagation", once they have.
- **Why it matters is a reason to care, never a scare.** Say what this lets a good person do. No threats, no doom, no hedged doubt.
- **No characters, no costumes.** The object is the personality: weight, sound, a needle that swings.
- One idea to a screen. If a control does not teach, take it off.

## Rules for every depth

- **The same dials.** 2 and −1. In the gauge they sort 330 sentences. Deeper in, two round readings, 3 and 1, make it say 5; it
  should say 2. Backprop blames the dials 18 and 6, and SGD turns them. Reuse them before inventing another.
- **It works before it breaks.** Traps come once the working version is in their hands.
- **Nothing is locked.** "Show me" does the move, "Skip ahead" is always there, and nobody is told they are wrong.
- **Missing maths is one tap away.** `leans` names what a lesson stands on. A refresher (`lessons/primers.js`) opens on
  top, takes a minute and gives the place back.
- **End in the world.** `today` is something to do with a real rubric, eval, model or chart, in minutes.
- **Every number is real.** The picture computes it, the code prints the same one. Run the code before you ship it.
- Then take things out until it stops working, and put the last one back.

## The file

```js
export default {
  pic,                   // a picture from kit.js: pic(host, S, set) returns up()
  state,                 // where the picture starts; each step's `set` is laid over it
  play, tone,            // the instrument (lessons/play/<name>.js) and its ground: yellow, coral, green, sky or lilac
  real: { use, nail, src: [name, url] },   // the finding in AI safety that rests on this idea, at two depths, with its source
  use:   { aim: { h, can: [..], leans: [..] }, beats: [..], challenge, keep: { what, when, why, today } },
  nail:  { one, builds: [{ name, code, p } x3], why: [..], breaks: [..], prove, next: [ids] },
};
```

An instrument is `{ tone, name, h, lede, mount(I) }`. `I` is a handful of verbs (`dev`, `say`, `ask`, `more`, `look`, `end`),
listed at the top of `app/instrument.js`; knobs, levers, needles and sounds are in `lessons/parts.js`.

A step: `{ h, p, do, set, done(S), solve, after, acts, code(S), pic }`, or `pick: { q, a: [right, wrong, wrong], no }` in
place of `do`. `done` watches the picture, `solve` is what "Show me" sets, `acts` are buttons `[label, S => patch, S => off]`.
Text takes `**bold**`, `*stress*`, `` `code` `` and `[[share|a refresher]]`.

Add the file to `lessons/index.js`, run `node tools/check-lessons.mjs`, then `node tools/build.js`.
