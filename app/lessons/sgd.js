import play from './play/tuner.js';
import { valley, penAt, stepFrom, n } from './kit.js';
const A = { x: [3, 1], want: 2 }, B = { x: [1, 2], want: 1 };
const base = { p: [2, -1], trail: [], replies: [A], lr: .05, took: 0, use: 0 };
const step = (r = 0) => (S) => ({ trail: [...S.trail, S.p].slice(-60), p: stepFrom(S, S.p, S.replies[r]), took: S.took + 1 });
const again = (p) => () => ({ p, trail: [], took: 0 });
const some = (k) => (S) => { let p = S.p; const t = [...S.trail]; for (let i = 0; i < k; i++) { t.push(p); p = stepFrom(S, p, S.replies[Math.random() < .5 ? 0 : 1]); } return { p, trail: t.slice(-60), took: S.took + k }; };
const size = (max = .12, by = .01) => ['Step size', max, by];
const plainNum = (s) => s.replace(/−/g, '-');
const far = [3, 2];

/* walk until it is really there: the picks are random, so a fixed count can fall short */
const arrive = (S) => { let q = { ...S }; for (let i = 0; i < 400 && penAt(q, q.p) >= .01; i++) q = { ...q, ...some(1)(q) }; return { p: q.p, trail: q.trail, took: q.took }; };

export default {
  play, tone: 'green',
  real: {
    use: 'The loop only sees the loss, so what you choose to measure is what you get. When researchers fine-tuned GPT-4o on 6,000 insecure coding tasks, its answers to unrelated questions changed too, about 1 in 5 of them. Measuring more than the loss is how they caught it.',
    nail: 'Where it earns its keep: the update sees the loss and nothing else, so evaluate what the loss doesn\u2019t cover. Fine-tuning GPT-4o on 6,000 insecure coding tasks moved about 20% of its answers to unrelated questions. A few held-out safety evals on every run catch that early.',
    src: ['Betley and others, Nature, 2026', 'https://doi.org/10.1038/s41586-025-09937-5'],
  },
  pic: valley, state: base,
  use: {
    aim: { h: 'Write the loop, find the limit', can: ['Write a training step from memory', 'Pick a first learning rate without guessing'], leans: ['backprop-and-topological-order', 'slope'] },
    beats: [
      { h: 'The whole loop', p: 'Forward, backward, step, clear. The update sits inside `no_grad` so that it isn\u2019t recorded as part of the model.', do: 'Take one step.', set: { fog: 1, arrow: 1 }, code: (S) => plainNum(`loss = (w @ x - 2) ** 2       # 9\nloss.backward()\nwith torch.no_grad():\n    w -= 0.05 * w.grad\n    w.grad.zero_()\nw                             ${S.took ? `# [${n(S.p[0])}, ${n(S.p[1])}]` : '# ?'}`), acts: [['Run it', step(), (S) => S.took > 0]], done: (S) => S.took > 0, after: 'From [2, \u22121] to [1.1, \u22121.3], and the loss goes from 9 to 0 in one step. Real losses aren\u2019t this polite; this learning rate happens to be exactly right for this input.' },
      { h: 'Where the limit comes from', p: 'On this bowl, one step multiplies the miss by `1 - 20 * lr`. The 20 is `2 * (3\u00b2 + 1\u00b2)`: bigger inputs, steeper bowl. At 0.05 that is 0. At 0.1 it is \u22121.', do: 'Set `lr` so that each step halves the miss, then take two steps.', set: { slider: size(.12, .005), lr: .05 }, code: (S) => plainNum(`lr = ${S.lr.toFixed(3)}\n1 - 20 * lr       # ${n(1 - 20 * S.lr)}\nmiss = w @ x - 2  # ${n(3 * S.p[0] + S.p[1] - 2)}`), acts: [['Take a step', step()], ['Start again', again([2, -1])]], done: (S) => Math.abs(S.lr - .025) < 1e-6 && S.took >= 2, solve: (S) => { let q = { ...S, lr: .025, p: [2, -1], trail: [], took: 0 }; for (let i = 0; i < 2; i++) q = { ...q, ...step()(q) }; return { lr: .025, p: q.p, trail: q.trail, took: 2 }; }, after: '0.025: the miss goes 3, 1.5, 0.75. Between 0.05 and 0.1 it overshoots but still settles. Past 0.1 it blows up. Curvature sets the limit, not the size of the loss.' },
      { h: 'Minibatches', p: 'Each step uses a few examples, so its gradient is a noisy guess at the real one. Noisy and cheap beats exact and slow.', do: 'Run it until it settles.', set: { replies: [A, B], p: [-1, -2] }, code: (S) => plainNum(`for x, want in loader:        # shuffled\n    loss = (w @ x - want) ** 2\n    loss.backward()\n    optimizer.step()\n    optimizer.zero_grad()\nw                             \n# [${n(S.p[0])}, ${n(S.p[1])}] after ${S.took} steps`), acts: [['One step', some(1)], ['Ten steps', some(10)]], solve: arrive, done: (S) => penAt(S, S.p) < .01, after: 'It settles because one setting suits both sentences. When examples truly disagree it never sits still, it hovers, and you shrink the learning rate towards the end so that it hovers closer.' },
      { h: 'Reading the wreck', p: 'The loss falls nicely for 200 steps. Then it spikes, and then it says `nan`.', set: { lr: .11, trail: [[2, -1], [0.02, -1.66], [2.396, -.868]], p: [-.455, -1.818] }, pick: { q: 'What do you try first?', a: ['Lower the learning rate, or warm it up', 'Train for longer', 'Make the model bigger'], no: 'Which valley move gives you a miss that grows?' }, after: 'Same picture as before: the ground got steeper, and a step that used to be safe no longer was. Clipping large gradients is the other standard guard.' },
    ],
    challenge: { h: 'A different valley', p: 'New input: `x = [1, 2]`, and the target is 1.', do: 'Work out the learning rate that lands in one step, and use it.', set: { replies: [B], p: far, slider: size(.2), lr: .05 }, acts: [['Take a step', step()], ['Start again', again(far)]], done: (S) => S.took === 1 && penAt(S, S.p) < .001, solve: (S) => { const q = { ...S, lr: .1, p: far, trail: [], took: 0 }; return { lr: .1, ...step()(q) }; }, after: '`1 - 10 * lr = 0`, so 0.1. In the last valley, 0.1 bounced for ever. One learning rate for every weight is always a compromise, and that is the problem Adam was built for.' },
    keep: { set: { fog: 1, arrow: 1 }, what: '`w -= lr * w.grad`, on a small random batch, thousands of times.', when: 'It is the core of every optimiser. Anything you train yourself will probably use AdamW, which is this step with a memory and a separate size for each weight.', why: 'Gradients from small batches are good enough, and you can afford millions of them.', today: 'Before you tune anything else on a fine-tune, run three short trials with learning rates about three times apart. Keep the largest one that stays calm.' },
  },
  nail: {
    set: { arrow: 1, lr: .05 },
    one: '`\u03b8 \u2190 \u03b8 \u2212 \u03b7\u011d`. Trust a noisy local slope, but only as far as the curvature allows.',
    builds: [
      { name: 'Every pipe showing', code: 'for step in range(steps):\n    total = 0\n    for x, want in data:        # all of it\n        total = total + (w @ x - want) ** 2\n    (total / len(data)).backward()\n    with torch.no_grad():\n        w -= lr * w.grad\n        w.grad.zero_()', p: 'The exact gradient. One step costs a full pass over the data, so on a web-sized corpus you would take a handful of steps, ever.' },
      { name: 'Most of the data removed', code: 'for x, want in loader:          # a few at a time\n    loss = ((x @ w - want) ** 2).mean()\n    loss.backward()\n    with torch.no_grad():\n        w -= lr * w.grad\n        w.grad.zero_()', p: '**Removed:** exactness. The guess is right on average, and the noise shrinks only with the square root of the batch size. So many cheap steps beat a few careful ones.' },
      { name: 'What you ship', code: 'optimizer = torch.optim.SGD([w], lr=0.05)\n\noptimizer.zero_grad()\nloss.backward()\noptimizer.step()', p: '**Removed:** the update line. **Still yours:** the learning rate, its schedule, and the order of these three calls.' },
    ],
    why: ['On a quadratic bowl, the error along each curvature direction \u03bb is multiplied by `1 \u2212 \u03b7\u03bb` per step. It is stable only while \u03b7 < 2/\u03bb_max. Here \u03bb is 20, so the limit is 0.1.', 'Speed is set by the *flattest* direction and safety by the steepest. Their ratio is why plain SGD zigzags down ravines. Momentum averages the zigzag out; Adam rescales each weight.'],
    breaks: ['With a constant learning rate and examples that disagree, it hovers around the minimum and never lands. Decay the rate.', 'Double the batch and the gradient is less noisy but no bigger. People often raise the learning rate along with it; treat that as a starting point, not a law.', 'Plain SGD is a poor default for transformers. Use AdamW for anything you train yourself. The biggest models now train their weight matrices with <a href="https://arxiv.org/abs/2606.19348" target="_blank" rel="noopener">Muon</a> and keep AdamW for embeddings and norms.'],
    prove: 'w = torch.tensor([2., -1.])\nx = torch.tensor([3., 1.])\nmiss = w @ x - 2\nfor lr in (0.025, 0.05, 0.1):\n    new = (w - lr * 2 * miss * x) @ x - 2\n    print(lr, new / miss)       # 0.5, 0, -1',
    next: ['momentum', 'adam', 'weight-decay', 'lr-schedule'],
  },
};
