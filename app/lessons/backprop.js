import play from './play/tracer.js';
import { desk, miss, n, py } from './kit.js';
const base = { x: [3, 1], w: [[2, -1], [1, 3]], rows: 1, want: 2, range: { min: -3, max: 3, step: .1 } }, B = { x: [1, 2], want: 1 };
const plainNum = (s) => s.replace(/−/g, '-');
const nudge = (i) => (S) => { const m = miss({ ...S, w: [S.w[0].map((v, j) => (j === i ? v + .01 : v)), S.w[1]] }), log = { ...(S.log || {}) }; log[i] = m.pen - 9; return { log }; };

export default {
  play, tone: 'coral',
  real: {
    use: 'Backward passes also trace a model\u2019s answer to the features that produced it. Researchers traced Claude 3.5 Haiku adding 36 and 59 and found two paths working at once, one for the rough size and one for the last digit. You can run the same machinery on models you have.',
    nail: 'Where it earns its keep: gradients answer \u201cwhat caused this output\u201d for activations as readily as for weights. Attribution patching and attribution graphs are both built on that. The graphs describe a replacement model, so their authors test each one by intervening on the real one.',
    src: ['Lindsey and others, 2025', 'https://transformer-circuits.pub/2025/attribution-graphs/biology.html'],
  },
  pic: desk, state: base,
  use: {
    aim: { h: 'Let autograd do it, and check it', can: ['Read what is in `.grad` and why', 'Write a backward step for a simple function'], leans: ['linear-layer', 'slope'] },
    beats: [
      { h: 'One call', p: '`backward()` walks from the loss to every tensor marked `requires_grad` and leaves the blame in `.grad`.', do: 'Move a dial and watch the last line follow.', set: { back: 3 }, code: (S) => { const m = miss(S); return plainNum(`x = torch.tensor([3., 1.])\nw = torch.tensor([${py(S.w[0][0])}, ${py(S.w[0][1])}])\nw.requires_grad_()\nscore = w @ x                 # ${n(m.s)}\nloss = (score - 2) ** 2       # ${n(m.pen)}\nloss.backward()\nw.grad                        # [${n(m.blame[0])}, ${n(m.blame[1])}]`); }, done: (S) => S.w[0][0] !== 2 || S.w[0][1] !== -1, solve: { w: [[1, 0], [1, 3]] }, after: 'The two numbers always keep the same ratio, 3 to 1, because that is the input. A weight\u2019s gradient is its input times how wrong the output was.' },
      { h: 'By hand, in two lines', p: 'Each step only has to know its own local rate. For the square it is `2 * (score - 2)`. For `w @ x`, seen from `w`, it is `x`.', do: 'Step back through it.', set: { back: 0, lock: 1 }, code: (S) => `d_score = 2 * (score - 2)     ${S.back > 0 ? '# 6' : ''}\nd_w = d_score * x             ${S.back > 2 ? '# [18, 6]' : S.back > 1 ? '# 6 times [3, 1]' : ''}`, acts: [['Step back', (S) => ({ back: Math.min(3, S.back + 1) }), (S) => S.back >= 3]], done: (S) => S.back >= 3, after: 'That is a backward function: take the note from the step after you, multiply by your own rate, pass it on. In ARENA [0.4] you write a dozen of these and get your own autograd.' },
      { h: 'Notes add', p: 'Two sentences share the same `w`. Each `backward()` adds to `.grad`; it never replaces.', do: 'Run the second sentence.', set: { lock: 1, back: 3, other: B }, code: (S) => `for x, want in batch:\n    ((w @ x - want) ** 2).backward()\nw.grad    # ${S.otherOn ? '[16, 2]' : '[18, 6]  after the first one'}`, acts: [['Run it', () => ({ otherOn: 1 }), (S) => S.otherOn]], done: (S) => S.otherOn, after: 'Adding is the right rule: a nudge to `w` changes both losses at once. The same rule covers a value used twice inside one network, and a value copied by broadcasting.' },
      { h: 'The bug that hides', p: 'You take a step, then run the next batch. You forgot `optimizer.zero_grad()`.', set: { back: 3, lock: 1 }, code: () => 'loss.backward()\noptimizer.step()\n# optimizer.zero_grad()   <- missing\nloss = compute_loss(next_batch)\nloss.backward()', pick: { q: 'What is in `w.grad` now?', a: ['This batch\u2019s gradient plus every earlier one', 'Only this batch\u2019s gradient', 'Nothing. It raises an error'], no: 'It adds, never replaces.' }, after: 'Old blame keeps pushing. Nothing errors; the loss swings wider and wider. If training misbehaves, look for the reset before anything clever.' },
    ],
    challenge: { h: 'Zero for both', p: 'Two sentences, two complaints. The numbers in the tags are the summed gradient.', do: 'Find the dials that read both correctly. Tenths are enough.', set: { back: 3, other: B, otherOn: 1 }, done: (S) => Math.abs(miss(S).e) < 1e-6 && Math.abs(miss(S, B.x, B.want).e) < 1e-6, solve: { w: [[.6, .2], [1, 3]] }, after: '0.6 and 0.2. You found by hand what training finds by walking downhill, which is the next idea. With two dials you can hunt for it. With 124 million, you need the gradient to point the way.' },
    keep: { set: { back: 3 }, what: 'Each step multiplies the incoming gradient by its local rate. Gradients add wherever a tensor was used more than once.', when: 'Every `loss.backward()`. You write it by hand once, in [0.4].', why: 'One backward pass gives every weight\u2019s gradient for a small multiple of the cost of one forward pass.', today: 'Pick one output token, call `.backward()` on its logit instead of a loss, and read the gradient on the embeddings: which input words pushed that answer hardest? Treat it as a hint, then delete the word to check.' },
  },
  nail: {
    set: { back: 3 },
    one: 'The gradient of one number with respect to every weight, for about the price of a few forward passes. Multiply along paths, add across them.',
    builds: [
      { name: 'Every pipe showing', code: 'def grad_by_nudging(loss, w, h=1e-4):\n    g = torch.zeros_like(w)\n    for i in range(len(w)):\n        up, down = w.clone(), w.clone()\n        up[i] += h\n        down[i] -= h\n        g[i] = (loss(up) - loss(down)) / (2 * h)\n    return g', p: 'Needs no calculus and is hard to get wrong. Two runs per weight: for GPT-2 small, about 250 million runs to take one step. Keep it as your referee.' },
      { name: 'Walk back once', code: 'score = w @ x\nd_score = 2 * (score - want)   # loss to score\nd_w = d_score * x              # score to w', p: '**Removed:** the repeated work. `d_score` is computed once and reused by every weight. **The price:** memory, because `x` has to be kept from the forward pass.' },
      { name: 'What you ship', code: 'loss.backward()', p: '**Removed:** writing each rule and putting the steps in order. **Still yours:** clearing `.grad`, and knowing what is in the graph.' },
    ],
    why: ['Order matters because of the adding. A node may pass its note back only once every note to it has arrived, so nodes are visited in reverse topological order: everything that used a value before the value itself.', 'Reverse mode is cheap because there is one output and many inputs. Turn that round, a few inputs and many outputs, and forward mode wins.'],
    breaks: ['`.grad` accumulates. Forget to clear it and each step mixes in all the old ones.', '`.detach()`, `.item()` or a trip through numpy cuts the graph silently. The gradient is missing and nothing complains unless every path was cut.', 'After broadcasting, the gradient has the big shape. Sum it back to the small one, or your own backward function returns the wrong shape.'],
    prove: 'x = torch.tensor([3., 1.], dtype=torch.double)\nw = torch.tensor([2., -1.], dtype=torch.double)\nw.requires_grad_()\nf = lambda w: (w @ x - 2) ** 2\nassert torch.autograd.gradcheck(f, w)',
    next: ['sgd', 'backward-function', 'attribution-patching', 'policy-gradient-theorem'],
  },
};
