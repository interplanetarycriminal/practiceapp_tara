/* The three pieces of maths everything here is made of. Open from inside a lesson, one minute each. */
import { arrows, curve, shares, dot, softmax } from './kit.js';

export const match = {
  name: 'The match score', pic: arrows, state: { a: [3, 1], b: [-1, 1.5] },
  aim: { h: 'One number for how well two lists agree', p: 'Take two short lists. Multiply them pair by pair and add it all up. The picture shows what that number means.' },
  beats: [
    { h: 'Same way, big number', p: 'Each list is an arrow: the first number goes right, the second goes up. Blue is 3 and 1.', do: 'Drag the gold arrow until it points the same way as the blue one.', done: (S) => dot(S.b, S.b) > .5 && dot(S.a, S.b) / Math.sqrt(dot(S.a, S.a) * dot(S.b, S.b)) > .985, solve: { b: [3, 1] }, after: (S) => `It scores **${dot(S.a, S.b)}**. Two arrows that agree score high, and longer arrows score higher still.` },
    { h: 'Square on, zero', p: 'Now make them have nothing to do with each other.', do: 'Find a gold arrow that scores exactly 0. Not a tiny one.', set: { b: [3, 1] }, done: (S) => Math.abs(dot(S.a, S.b)) < 1e-9 && dot(S.b, S.b) > .3, solve: { b: [-1, 3] }, after: 'A square corner. Whatever gold is looking for, blue has none of it.' },
    { h: 'Opposite, below zero', p: 'One more turn.', do: 'Point gold the opposite way to blue.', set: { b: [-1, 3] }, done: (S) => dot(S.a, S.b) / Math.sqrt(dot(S.a, S.a) * dot(S.b, S.b) || 1) < -.985, solve: { b: [-3, -1] }, after: 'Now you can read it at a glance: agree, unrelated, opposed. The list is called a **vector**, the score is the **dot product**, and models use it for almost everything.' },
  ],
};
export const slope = {
  name: 'Slope', pic: curve, state: { s: 5 },
  aim: { h: 'How much does a nudge matter?', p: 'The curve shows the penalty for each score when the right score is 2. The gold line is the slope: how fast the penalty climbs if you nudge the score up.' },
  beats: [
    { h: 'Flat means nothing changes', p: 'You are at score 5, and the penalty is 9.', do: 'Slide to the spot where the gold line lies flat.', done: (S) => Math.abs(S.s - 2) < .01, solve: { s: 2 }, after: 'Slope 0. At the bottom, a tiny nudge either way costs nothing. That is what "finished learning" feels like to a model.' },
    { h: 'Steep means it matters', p: 'A slope of 6 means: nudge the score up a hair and the penalty rises about 6 hairs.', do: 'Find the spot where the slope is 6.', set: { s: 2 }, done: (S) => Math.abs(S.s - 5) < .01, solve: { s: 5 }, after: 'Score 5. You are 3 too high, and the slope is twice that. Twice as wrong, twice as steep.' },
    { h: 'Slopes in a row multiply', p: 'Turn a dial by 1 and the score moves by 3. Move the score by 1 hair and the penalty moves by 6.', pick: { q: 'So a hair on the dial moves the penalty by how many hairs?', a: ['18', '9', '6'], no: 'One feeds the other, like gears.' }, after: '3 for each 1, then 6 for each of those: 18. Multiplying slopes along a chain is the **chain rule**. A slope is also called a **derivative**, and a list of them, one per dial, is a **gradient**.' },
  ],
};
export const share = {
  name: 'Shares', pic: shares, state: { s: [3, 1, 2] },
  aim: { h: 'Turn any scores into shares of 100%', p: 'Scores can be anything, even negative. Shares have to be positive and add up to one whole. This is how a model gets from one to the other.' },
  beats: [
    { h: 'Only the gaps count', p: 'Right now the scores are 3, 1 and 2.', do: 'Make all three shares equal.', done: (S) => new Set(S.s).size === 1, solve: { s: [3, 3, 3] }, after: 'A third each. You would get the same with 5, 5, 5 or \u22124, \u22124, \u22124. Only how far apart they are matters.' },
    { h: 'A small lead becomes a big share', p: 'Now give one of them a head start.', do: 'Put one score exactly 2 ahead of the other two.', set: { s: [1, 1, 1] }, done: (S) => { const a = [...S.s].sort((p, q) => q - p); return a[0] - a[1] === 2 && a[1] === a[2]; }, solve: { s: [3, 1, 1] }, after: (S) => `It takes **${Math.round(Math.max(...softmax(S.s)) * 100)}%**. Each extra point multiplies a share by about 2.7, so two points is about 7 times.` },
    { h: 'Never quite nothing', p: 'What about a score far below zero?', do: 'Drop one score to \u22125.', set: { s: [3, 1, 2] }, done: (S) => S.s.includes(-5), solve: { s: [3, -5, 2] }, after: 'Almost nothing, but not zero, and the rest still add up to 100%. The recipe is called **softmax**. It picks the next word, and it decides where a word looks.' },
  ],
};
