# How to write a lesson

A story explains an idea. A lesson makes you do it. Each lesson has **one working picture** and **three different
lessons** around it. This page is the recipe; `app/lessons/attention.js` is a good one to copy.

## What went wrong before

All 215 stories were read as a first-time learner would read them. Five faults kept coming back:

1. The three depths changed the caption and nothing else, so Plain readers got expert pictures, knobs and summaries.
2. Vectors, dot products, slopes and probabilities were used everywhere and taught nowhere.
3. Hardly any sums were shown. In the fundamentals 16% of Plain scenes had a number in them.
4. Every idea had its own metaphor, so nothing learned in one helped with the next.
5. Lessons opened on a bug or a failure before the thing had been seen to work, and never said what you would be able to do.

## The three depths

Think of three versions of one rocket engine: the first with every pipe showing, the last with nothing left to remove.

| | For someone who wants to | Shape |
| --- | --- | --- |
| **Plain** | start the engine and go | 4 to 5 small moves, a challenge, one thing to use today. No symbols, no code |
| **Generalist** | use it, or rebuild one part | the same numbers as code, the shapes, the trap, a challenge |
| **Expert** | take it apart | one page: the claim, three builds, why it holds, what breaks, an assertion that proves it |

**Three builds** is the heart of Expert: the long way with every pipe showing, the short way, and what people ship. Say
what each step *removed* and what is *still yours*. Someone who has seen build 1 can rebuild build 3.

The picture is the same at all three depths and nothing in it moves between them. Depth adds names to it.

## Rules

- **Open on why it matters.** `stake` is a real finding in AI safety that rests on this idea, told in under 60 words and
  drawn plainly (`lessons/evidence.js`). Link the source, use its numbers, and keep its caveats at Expert. It should leave
  someone interested, not frightened. Then two things they can do at the end.
- **Close the line.** `stake.sight` is three short steps on the last page: what you can do, what that lets people do, and
  how it helps make AI safe. The other ideas get one sentence a week from `app/purpose.js`.
- **One small machine, the same numbers.** A reply has 3 unbacked claims and 1 source; the dials are 2 and −1; the score
  is 5; a person said 2. Backprop blames those dials 18 and 6, and SGD turns them. Reuse it before inventing another.
- **Hands before words.** Every step asks for one move on the picture. The name comes after the thing has happened.
- **It works before it breaks.** Traps come once the working version is in their hands.
- **One new thing a step.** Plain: 45 words or so to set it up, 45 to say what happened.
- **Nothing is locked.** "Show me" does the move, "Skip ahead" is always there, and nobody is told they are wrong.
- **Missing maths is one tap away.** `leans` names what a lesson stands on. A refresher (`lessons/primers.js`) opens on
  top, takes a minute and gives the place back. Experts never see it.
- **End in the world.** `today` is something to do with a real rubric, eval, model or chart, in minutes.
- **Every number is real.** The picture computes it, the code prints the same one. Run the code before you ship it.
- Then take things out until it stops working, and put the last one back.

## The file

```js
export default {
  pic,                   // a picture from kit.js: pic(host, S, set) returns up()
  state,                 // where the picture starts; each step's `set` is laid over it
  stake: { pic: { kind, head, .. }, p: ['', plain, use, nail], src: [name, url], sight: [you, people, safety] },
  plain: { aim: { h, can: [..], leans: [..] }, beats: [..], challenge, keep: { what, when, why, names, today } },
  use:   { ...the same },
  nail:  { one, builds: [{ name, code, p } x3], why: [..], breaks: [..], prove, next: [ids] },
};
```

A step: `{ h, p, do, set, done(S), solve, after, acts, code(S), pic }`, or `pick: { q, a: [right, wrong, wrong], no }` in
place of `do`. `done` watches the picture, `solve` is what "Show me" sets, `acts` are buttons `[label, S => patch, S => off]`.
Text takes `**bold**`, `*stress*`, `` `code` `` and `[[share|a refresher]]`.

Add the file to `lessons/index.js`, run `node tools/check-lessons.mjs`, then `node tools/build.js`.
