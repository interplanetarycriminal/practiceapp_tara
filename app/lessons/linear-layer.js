import play from './play/gauge.js';
import { desk, dot, stack, n, py } from './kit.js';
const base = { x: [3, 1], w: [[2, -1], [1, 3]], rows: 1 };
const blind = (S) => Math.abs(dot(S.w[0], S.x)) < 1e-9 && Math.abs(S.w[0][0]) > .01 && Math.abs(S.w[0][1]) > .01;
const whole = { min: -3, max: 3, step: 1 };

export default {
  play, tone: 'yellow',
  real: {
    use: 'One row of `W`, trained on a model\u2019s activations, is a **linear probe**. On Llama 3.3 70B, probes like this caught 95 to 99% of deceptive replies while flagging 1% of ordinary ones by mistake. This layer is a working safety tool.',
    nail: 'Where it earns its keep: a linear probe is one row of `W`. On Llama 3.3 70B, probes caught 95 to 99% of deceptive replies at a 1% false positive rate. The authors call that promising, and not yet a robust defence.',
    src: ['Goldowsky-Dill and others, 2025', 'https://www.arxiv.org/abs/2502.03407'],
  },
  pic: desk, state: { ...base, range: whole },
  use: {
    aim: { h: 'Write it, shape it, stack it', can: ['Predict any layer\u2019s shape and how many numbers it learns', 'Spot a layer that never trains'], leans: ['match'] },
    beats: [
      { h: 'The gauge, in three lines', p: 'The same two dials, with round numbers for the readings so you can check it in your head, and a second gauge underneath. One row of `W` per gauge, one column per reading. Each output is the [[match|dot product]] of its row with `x`.', do: 'Move any dial. Watch which line changes.', set: { rows: 2, range: { min: -3, max: 3, step: .5 }, w: [[2, -1], [1, 3]] }, code: (S) => `x = torch.tensor([3., 1.])      # two readings\nW = torch.tensor([[${py(S.w[0][0])}, ${py(S.w[0][1])}],   # gauge 1\n                  [${py(S.w[1][0])}, ${py(S.w[1][1])}]])  # gauge 2\nW @ x    # [${n(dot(S.w[0], S.x))}, ${n(dot(S.w[1], S.x))}]`.replace(/−/g, '-'), done: (S) => JSON.stringify(S.w) !== '[[2,-1],[1,3]]', solve: { w: [[2, -1], [1, 2]] }, after: 'One dial touches one output and no other. That independence is why you can read a layer one row at a time.' },
      { h: 'Shape first', p: '`nn.Linear(inputs, outputs)` stores `W` as (outputs, inputs) and computes `x @ W.T + b`, so 64 sentences can go in as 64 rows. The `+ b` is one extra number per output: where the needle rests when every reading is zero.', set: { rows: 2 }, code: () => 'layer = nn.Linear(768, 3072)   # one real GPT-2 size\nlayer.weight.shape   # (3072, 768)\nlayer.bias.shape     # (3072,)', pick: { q: 'How many numbers does this layer learn?', a: ['768 \u00d7 3072, plus 3072', '768 \u00d7 3072, plus 768', '768 + 3072'], no: 'One dial per input for every output. Then one bias per output.' }, after: '2,362,368 numbers. GPT-2 small has twelve layers this size and twelve more going back down. Together they are nearly half the model.' },
      { h: 'The bend has a name', p: 'Without `relu`, two layers are exactly one: `v @ (W @ x)` equals `(v @ W) @ x`.', do: 'Change the readings until the last two lines differ.', set: { rows: 2, second: 2, edit: 1, lock: 1 }, code: (S) => { const k = stack(S); return `v = torch.tensor([1., -1.])     # gauge 1 minus 2\nh = W @ x                       # [${n(k.h[0])}, ${n(k.h[1])}]\n(v @ W) @ x                     # ${n(k.single)}\nv @ torch.relu(h)               # ${n(k.bent)}`.replace(/−/g, '-'); }, done: (S) => { const k = stack(S); return Math.abs(k.bent - k.single) > 1e-9; }, solve: { x: [0, 3] }, after: '`relu(h)` is `max(0, h)`. GPT-2 uses a smoother version called GELU. Which bend you choose matters far less than having one.' },
      { h: 'The dials nobody turns', p: 'This network runs, returns sensible shapes and never raises an error.', set: { rows: 2 }, code: () => 'class Net(nn.Module):\n    def __init__(self):\n        super().__init__()\n        self.layers = [nn.Linear(2, 2)]\n\nlen(list(Net().parameters()))   # 0', pick: { q: 'You train it for an hour. What happens to the layer?', a: ['Nothing. The optimiser never sees it', 'It trains, only slower', 'It crashes on the first step'], no: 'Look at what `parameters()` returned.' }, after: 'A plain Python list hides it. Use `nn.ModuleList([...])` and it is found, trained and saved. Counting parameters before you train catches this in one line.' },
    ],
    challenge: { h: 'Two rules, one answer', p: 'Gauge 1 reads 5.', do: 'Make gauge 2 read 5 as well, with different dials.', set: { rows: 2, lock0: 1, range: { min: -3, max: 3, step: .5 } }, done: (S) => Math.abs(dot(S.w[1], S.x) - 5) < 1e-9 && S.w[1][0] !== 2, solve: { w: [[2, -1], [1, 2]] }, after: 'Two different rules agree on this sentence and would disagree on the next. One example can\u2019t tell you which rule a model learned. That is the case for testing on many.' },
    keep: { what: '`y = x @ W.T + b`. `W` is (outputs, inputs), and each row is one output\u2019s recipe.', when: 'Inside every MLP, every attention projection, every probe and every LoRA adapter.', why: 'It is the simplest map in which every output can listen to every input, and the part of a model you can read most directly.', today: 'On a model you have to hand, print `[(k, p.shape) for k, p in model.named_parameters()]` and account for one layer\u2019s numbers. Two minutes, and the shapes stop being mysterious.' },
  },
  nail: {
    set: { rows: 2, range: { min: -3, max: 3, step: .5 } },
    one: '`y = xW\u1d40 + b`. Each output measures how far the input points along one row of `W`.',
    builds: [
      { name: 'Every pipe showing', code: 'def linear(x, W, b):\n    y = []\n    for row, bias in zip(W, b):\n        total = bias\n        for weight, value in zip(row, x):\n            total += weight * value\n        y.append(total)\n    return y', p: 'One multiply per weight. For one 768 to 3072 layer that is 2.4 million for every token.' },
      { name: 'Loops removed', code: 'y = x @ W.T + b', p: 'The same multiplies, handed to the hardware in one piece, and it now takes a whole batch of rows. **Lost: nothing.**' },
      { name: 'What you ship', code: 'layer = nn.Linear(2, 2)\ny = layer(x)', p: '**Removed:** creating, initialising and registering `W` and `b`. **Still yours:** the shape, and making sure the module can find it.' },
    ],
    why: ['Read `W` by rows to see what each output listens for. Read it by columns to see where each input goes. A probe is one row; a steering direction is one column.', 'Two maps with nothing between them multiply into one, `W\u2082W\u2081`, whose rank is at most the narrowest width on the way. LoRA uses that on purpose: a thin pair of matrices is a cheap, limited edit to a big one.'],
    breaks: ['Layers kept in a plain list or dict are never trained, moved to the GPU or saved.', 'Hugging Face\u2019s GPT-2 uses `Conv1D`, which stores its weight as (inputs, outputs). Read it as if it were `nn.Linear` and you analyse the transpose.', 'A row is only a direction in the space it reads. After a LayerNorm, that space has been rescaled for every token.'],
    prove: 'layer = nn.Linear(2, 2)\nx = torch.tensor([[3., 1.], [0., 3.]])\nW, b = layer.weight, layer.bias\nassert torch.allclose(layer(x), x @ W.T + b)',
    next: ['linear-probe', 'lora', 'mlp-layer', 'embedding'],
  },
};
