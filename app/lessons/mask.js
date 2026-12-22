import play from './play/shutters.js';
import { seats, stairs, stairOk, look, pct, n } from './kit.js';
const open = Array(16).fill(0), shut = open.map((_, i) => +(i % 4 > Math.floor(i / 4)));
const base = { q: [2, -1], show: 'shares', peek: 'before', tempt: 8, cover: open }, plainNum = (s) => s.replace(/−/g, '-'), list = (a) => '[' + a.map((v) => n(v)).join(', ') + ']';
const mode = (label, peek) => [label, () => ({ peek }), (S) => S.peek === peek];

export default {
  play, tone: 'lilac',
  real: {
    use: 'Because no word can see ahead, a monitor can read a reply while it is being written and step in halfway. Anthropic\u2019s Constitutional Classifiers++ works this way, with cheap probes on activations.',
    nail: 'Where it earns its keep: causality means activations at position `t` are final once `t` is written, so streaming monitors can act on them and caches can keep them. Constitutional Classifiers++ relies on it. A leak here also makes a model look far better in training than it is.',
    src: ['Constitutional Classifiers++, 2026', 'https://arxiv.org/html/2601.04603v1'],
  },
  pic: seats, state: base,
  use: {
    aim: { h: 'One line, in the right place', can: ['Write the mask and get the diagonal right', 'Prove a model can\u2019t see the future'], leans: ['attention-head', 'share'] },
    beats: [
      { h: 'The staircase in code', p: '`triu` keeps the upper triangle, and `diagonal=1` starts it one step to the right of the diagonal.', do: 'Set the squares to match the code.', pic: stairs, set: { nums: 1 }, code: () => 'T = 4\nones = torch.ones(T, T)\nfuture = torch.triu(ones, diagonal=1).bool()\nscores = scores.masked_fill(future, -torch.inf)', solve: { cover: shut }, done: stairOk, after: 'Row 0 keeps 1 square, row 1 keeps 2, row t keeps t + 1. If yours doesn\u2019t, you are off by one.' },
      { h: 'Why minus infinity?', p: 'Softmax turns a score s into e\u02e2 over the total. For minus infinity, e\u02e2 is exactly 0, so the hidden word adds nothing on top or underneath.', do: 'Uncover the word, then cover it again.', set: { peek: 'before' }, code: (S) => { const r = look(S); return plainNum(`scores\n# ${list([...r.sc, S.peek === 'before' ? -Infinity : S.tempt / Math.SQRT2]).replace('−∞', '-inf').replace(/-?∞/, '-inf')}\nscores.softmax(-1)\n# ${list([...r.sh, r.fut])}`); }, acts: [mode('Uncover', 'none'), ['Cover', (S) => ({ peek: 'before', back: S.peek === 'none' ? 1 : S.back }), (S) => S.peek === 'before']], solve: { peek: 'before', back: 1 }, done: (S) => S.back && S.peek === 'before', after: 'The remaining shares rescale to 1 by themselves. No clean-up step, so no clean-up bug.' },
      { h: 'The version that leaks', p: 'Here the zeroing comes after the softmax. It looks tidy, and the hidden word does get 0.', do: 'Drag how tempting the hidden word is, and watch the sum.', set: { peek: 'after' }, code: (S) => plainNum(`shares = scores.softmax(-1)\nshares = shares.masked_fill(future, 0)\nshares.sum(-1)      # ${n(look(S).sum, 3)}`), solve: { tempt: 12, dragged: 1 }, done: (S) => S.dragged, live: 1, after: (S) => `Now ${n(look(S).sum, 3)}. The total depends on the word you hid, and the model can read that. Training will find this leak and use it.` },
      { h: 'A test that can\u2019t be fooled', p: 'Shapes look right in every broken version, and so does the loss, for a while.', set: {}, pick: { q: 'Which test proves the mask works?', a: ['Change a later token and check that earlier outputs don\u2019t move', 'Check that the training loss goes down', 'Check that the pattern has the right shape'], no: 'A leaking model passes that one too.' }, code: () => 'a = model(tokens)\ntokens[:, 3] = other_token\nb = model(tokens)\nassert torch.allclose(a[:, :3], b[:, :3], atol=1e-5)', after: 'It tests the promise instead of the code, so it catches a wrong diagonal, a flipped mask and a late mask alike. Good evals are built the same way: change what should not matter.' },
    ],
    challenge: { h: 'Off by one', p: 'Someone writes `diagonal=0`. Now a word can\u2019t even read itself.', pic: stairs, set: { nums: 1, cover: open.map((_, i) => +(i % 4 >= Math.floor(i / 4))) }, pick: { q: 'What comes out of row 0?', a: ['`nan`: every score in the row is minus infinity', 'All zeros', 'An equal share for every word'], no: 'Softmax divides by the total. What is the total here?' }, after: '0 divided by 0. One bad row, then `nan` spreads through the model in a single layer. If you see `nan` on the very first forward pass, look at the mask.' },
    keep: { what: '`scores.masked_fill(future, -torch.inf).softmax(-1)`, with `future = triu(ones, diagonal=1)`', when: 'Decoder-only models: GPT, Llama, Qwen. Models that only read, such as BERT, leave it out.', why: 'One pass gives a training example at every position, and none of them cheats.', today: 'Write the \u201cchange a later token\u201d test for something you already use. Two runs, one `assert`. Then try the eval version: change something that shouldn\u2019t matter, and see if the score moves.' },
  },
  nail: {
    set: { peek: 'after', tempt: 5 },
    one: 'Adding \u2212\u221e to future scores before the softmax makes one pass over T tokens equal to T separate passes over its prefixes.',
    builds: [
      { name: 'Every pipe showing', code: 'out = []\nfor t in range(T):          # one run per prefix\n    q, k, v = Q[t], K[:t + 1], V[:t + 1]\n    shares = (k @ q / d ** 0.5).softmax(-1)\n    out.append(shares @ v)\nout = torch.stack(out)', p: 'No mask anywhere. The future can\u2019t leak because it was never passed in. This is the behaviour the mask has to copy.' },
      { name: 'One pass', code: 'ones = torch.ones(T, T)\nfuture = torch.triu(ones, diagonal=1).bool()\nscores = Q @ K.T / d ** 0.5\nscores = scores.masked_fill(future, -torch.inf)\nout = scores.softmax(-1) @ V', p: '**Removed:** T \u2212 1 of the passes. Every position is now a training example at once, which is much of why transformers train fast.' },
      { name: 'What you ship', code: 'out = F.scaled_dot_product_attention(\n    Q, K, V, is_causal=True)', p: '**Removed:** the mask itself; the kernel knows the pattern. **Still yours:** padding, and knowing which way your masks point.' },
    ],
    why: ['Zeroing after the softmax leaves e\u02e2 / Z, with future scores still inside Z. The row sums to less than 1 and carries information about what was hidden. Drag the picture to see it.', 'Because earlier rows never depend on later tokens, their keys and values can be kept while writing. That is the whole licence for the KV cache.'],
    breaks: ['Boolean masks point opposite ways. In `F.scaled_dot_product_attention`, `True` means take part. In `nn.MultiheadAttention`, `True` means blocked.', '`diagonal=0` blocks a token from itself, and row 0 becomes `nan`.', 'With left padding, a padded row can end up fully masked: `nan` again, but only in some batches.'],
    prove: 'T, d = 5, 64\nQ, K, V = torch.randn(3, T, d)\nones = torch.ones(T, T)\nfuture = torch.triu(ones, diagonal=1).bool()\n\ndef look(q, K, V, hide=None):\n    s = q @ K.T / d ** 0.5\n    if hide is not None:\n        s = s.masked_fill(hide, -torch.inf)\n    return s.softmax(-1) @ V\n\nmasked = look(Q, K, V, future)\nruns = [look(Q[t], K[:t + 1], V[:t + 1])\n        for t in range(T)]\nprefixes = torch.stack(runs)\nassert torch.allclose(masked, prefixes, atol=1e-5)',
    next: ['kv-cache', 'attention-pattern', 'transformer-block', 'sampling'],
  },
};
