'use strict';
/* Code blocks in the long-form library, written in our own way. ARENA teaches several of the same
 * functions, and its text and solutions are its authors' own, so nothing here is copied from them: the
 * names a learner will meet again (function names, tensor axis names) stay, the bodies are ours.
 *
 * An entry is one of
 *   { key, from, to, with, all?, after?, skip? }  everything between the anchors `from` and `to` becomes `with`;
 *                                          the anchors stay. `all` does every occurrence (a block often
 *                                          appears once per depth). `after` starts the search there;
 *                                          `skip: n` passes over the first n matches.
 *   { key, swap: [[text or regex, replacement], ...] }  small wording changes
 * `code` strings are written plainly; html() escapes them for a page, js() for the sprint's JS strings.
 */
const html = (s) => s.replace(/^\n/, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const END = '</code></pre>';
const PY = '<pre><code class="language-python">';
const cap = (s) => '<span class="code-cap">' + s + '</span><button class="copy" type="button">Copy</button></div><pre><code>';

/* the sprint keeps Python inside JavaScript: either "line\n" + "line\n", or an array of lines */
const q = (l) => JSON.stringify(l);
const joined = (s, pad) => s.replace(/^\n/, '').split('\n').map((l, i, a) => q(l + (i < a.length - 1 ? '\n' : ''))).join(' +\n' + pad);
const listed = (s, pad) => s.replace(/^\n/, '').split('\n').map(q).join(',\n' + pad);

const W1 = 'pack:week-01', W2 = 'pack:week-02', W3 = 'pack:week-03', W4 = 'pack:week-04', W5 = 'pack:week-05',
  W6 = 'pack:week-06', W7 = 'pack:week-07', W8 = 'pack:week-08', W10 = 'pack:week-10', W11 = 'pack:week-11';

/* ---- the sprint's two ray functions, shared by days 6 and 7 */
const ONE_RAY = `
    # only x and y take part in this equation
    ray, segment = ray[:, :2], segment[:, :2]
    O, D = ray           # where it starts, which way it points
    L_1, L_2 = segment   # the two ends of the bar

    # u*D + v*(L_1 - L_2) = L_1 - O, with the two arrows as columns
    mat = np.stack([D, L_1 - L_2], axis=-1)
    try:
        u, v = np.linalg.solve(mat, L_1 - O)
    except np.linalg.LinAlgError:
        return False     # parallel: the two lines never settle on one point

    in_front = u >= 0
    on_the_bar = 0 <= v <= 1
    return bool(in_front and on_the_bar)`;
const MANY_RAYS = (a, b) => `
    NR, NS = len(rays), len(segments)

    # every ray meets every segment: two grids of the same (NR, NS) shape, z dropped
    ray_grid = einops.repeat(rays[..., :2], "${a}", nsegments=NS)
    seg_grid = einops.repeat(segments[..., :2], "${b}", nrays=NR)
    O, D = ray_grid[:, :, 0], ray_grid[:, :, 1]
    L_1, L_2 = seg_grid[:, :, 0], seg_grid[:, :, 1]
    assert O.shape == L_1.shape == (NR, NS, 2)

    # one 2 by 2 system per pair; a parallel pair gets the identity so the solve survives
    mat = np.stack([D, L_1 - L_2], axis=-1)
    parallel = np.abs(np.linalg.det(mat)) < 1e-8
    mat[parallel] = np.eye(2)

    # numpy 2 wants the right hand side as a column here; torch takes the vector as it is
    uv = np.linalg.solve(mat, (L_1 - O)[..., None])[..., 0]
    u, v = uv[..., 0], uv[..., 1]

    # and now those stand-in answers have to be thrown away again
    hit = (u >= 0) & (v >= 0) & (v <= 1) & ~parallel
    return hit.any(axis=1)`;
const FULL = ['nrays p d -> nrays nsegments p d', 'nsegments p d -> nrays nsegments p d'];

module.exports = [
  /* ------------------------------------------------------------------ week-01: ray tracing */
  { key: W1, all: true, from: PY + 'def intersect_rays_1d(', to: END, with: html(`
rays, segments):
    """rays (NR, 2, 3), segments (NS, 2, 3) -> one bool per ray: does it hit anything?"""
    NR, NS = len(rays), len(segments)

    # Everything happens in the xy-plane, so drop z, then pair every ray with every segment.
    ray_grid = einops.repeat(rays[..., :2], "nrays p d -> nrays nsegments p d", nsegments=NS)
    seg_grid = einops.repeat(segments[..., :2], "nsegments p d -> nrays nsegments p d", nrays=NR)

    O, D = ray_grid.unbind(dim=2)           # (NR, NS, 2) each: origin, direction
    L_1, L_2 = seg_grid.unbind(dim=2)       # (NR, NS, 2) each: the two endpoints
    assert O.shape == L_1.shape == (NR, NS, 2)

    # u*D + v*(L_1 - L_2) = L_1 - O. The two arrows are COLUMNS, hence dim=-1.
    mat = t.stack([D, L_1 - L_2], dim=-1)   # (NR, NS, 2, 2)
    rhs = L_1 - O                           # (NR, NS, 2)

    # Parallel pairs have no answer. Give them the identity so the batched solve
    # cannot throw, and remember which they were.
    is_singular = t.linalg.det(mat).abs() < 1e-8   # (NR, NS)
    mat[is_singular] = t.eye(2)

    u, v = t.linalg.solve(mat, rhs).unbind(dim=-1)   # (NR, NS) each

    in_front = u >= 0                       # the ray only goes forwards
    on_segment = (v >= 0) & (v <= 1)        # between the two ends
    return (in_front & on_segment & ~is_singular).any(dim=1)    # (NR,)`) },
  { key: W1, all: true, from: PY + 'def raytrace_triangle_with_bug(', to: END, with: html(`
rays, triangle):
    """rays (NR, 2, 3), triangle (3, 3) -> which rays hit the triangle?"""
    NR = rays.size[0]
    A, B, C = einops.repeat(triangle, "corner xyz -> corner ray xyz", ray=NR)
    O, D = rays.unbind(-1)

    # one 3 by 3 system per ray:  -s*D + u*(B - A) + v*(C - A) = O - A
    mat = t.stack([-D, B - A, C - A])
    is_singular = t.linalg.det(mat).abs() < 1e-8
    mat[is_singular] = t.eye(3)
    s, u, v = t.linalg.solve(mat, O - A).unbind(dim=-1)

    inside = (u >= 0) & (v >= 0) & (u + v <= 1)
    return inside & ~is_singular`) },
  { key: W1, swap: [
    [/This is ARENA's own <code>raytrace_triangle_with_bug<\/code>, from \[0\.1\] (?:→|&rarr;) "Debugging"\./g, 'In the spirit of the debugging exercise in ARENA <code>[0.1]</code>, with our own code.'],
    [/<p>ARENA's <code>raytrace_triangle_with_bug<\/code>\. Three defects/g, '<p>A batched triangle raytracer. Three defects']
  ] },

  /* ------------------------------------------------------------------ week-02: modules, ResNets */
  { key: W2, all: true, from: PY + 'def train(args: SimpleMLPTrainingArgs):', to: END, with: html(`

    model = SimpleMLP().to(device)
    opt = t.optim.Adam(model.parameters(), lr=args.learning_rate)
    train_set, test_set = get_mnist()
    train_loader = DataLoader(train_set, args.batch_size, shuffle=True)
    test_loader = DataLoader(test_set, args.batch_size)      # order is irrelevant here
    losses, accuracies = [], []

    for epoch in range(args.epochs):

        # ---- learn ----
        model.train()
        for imgs, labels in tqdm(train_loader, desc=f"epoch {epoch + 1}"):
            logits = model(imgs.to(device))                     # (64,1,28,28) -> (64, 10)
            loss = F.cross_entropy(logits, labels.to(device))   # ()

            loss.backward()                                     # accumulate grads
            opt.step()                                          # apply them
            opt.zero_grad()                                     # wipe for next batch
            losses.append(loss.item())

        # ---- measure, do not learn ----
        model.eval()
        right = 0
        with t.inference_mode():
            for imgs, labels in test_loader:
                guess = model(imgs.to(device)).argmax(dim=1)    # (64,)
                right += (guess == labels.to(device)).sum().item()

        # one number per epoch, not per batch
        accuracies.append(right / len(test_set))

    return losses, accuracies, model`) },
  { key: W2, all: true, from: PY + 'class ResidualBlock(nn.Module):', to: END, with: html(`

    """out = relu( two convs(x) + a way home for x )"""

    def __init__(self, in_feats: int, out_feats: int, first_stride=1):
        super().__init__()

        def conv_bn(c_in, stride, size, pad):
            return [Conv2d(c_in, out_feats, size, stride=stride, padding=pad), BatchNorm2d(out_feats)]

        # LEFT FIRST. state_dict order follows declaration order, and you are
        # going to line these up against torchvision's resnet34 row by row.
        self.left = Sequential(*conv_bn(in_feats, first_stride, 3, 1), ReLU(), *conv_bn(out_feats, 1, 3, 1))

        # RIGHT. If the shape does not change, x goes home untouched. Otherwise a
        # 1x1 conv (no padding) matches channels and stride so the sum is legal.
        same_shape = first_stride == 1 and in_feats == out_feats
        self.right = nn.Identity() if same_shape else Sequential(*conv_bn(in_feats, first_stride, 1, 0))

        self.relu = ReLU()   # applied AFTER the addition

    def forward(self, x: Tensor) -> Tensor:
        """(batch, in_feats, H, W) -> (batch, out_feats, H/stride, W/stride)"""
        return self.relu(self.left(x) + self.right(x))


class BlockGroup(nn.Module):
    def __init__(self, n_blocks: int, in_feats: int, out_feats: int, first_stride=1):
        super().__init__()
        # Only the first block changes shape. After it, in == out and stride == 1,
        # so every later block's right branch is the identity.
        first = ResidualBlock(in_feats, out_feats, first_stride)
        rest = [ResidualBlock(out_feats, out_feats) for _ in range(n_blocks - 1)]
        self.blocks = Sequential(first, *rest)

    def forward(self, x: Tensor) -> Tensor:
        return self.blocks(x)`) },
  { key: W2, all: true, from: PY + 'class BatchNorm2dBuggy(nn.Module):', to: END, with: html(`

    def __init__(self, num_features: int, eps=1e-05, momentum=0.1):
        super().__init__()
        self.eps, self.momentum, self.num_features = eps, momentum, num_features

        # one scale and one shift per channel, learned
        ones, zeros = t.ones(num_features), t.zeros(num_features)
        self.weight, self.bias = nn.Parameter(ones.clone()), nn.Parameter(zeros.clone())

        # what evaluation will use, remembered rather than learned
        self.running_mean = zeros.clone()
        self.register_buffer("running_var", ones.clone())
        self.register_buffer("num_batches_tracked", t.tensor(0))

    def forward(self, x: Tensor) -> Tensor:
        mean = x.mean(dim=(0, 1, 2))
        var = x.var(dim=(0, 2, 3), unbiased=False)

        keep = 1 - self.momentum
        self.running_mean = keep * self.running_mean + self.momentum * mean
        self.running_var = keep * self.running_var + self.momentum * var
        self.num_batches_tracked += 1

        x_normed = (x - mean) / (var + self.eps).sqrt()
        return x_normed * self.weight + self.bias`) },

  /* ------------------------------------------------------------------ week-03: optimisers */
  { key: W3, all: true, from: cap('Adam.step, the four state lines'), to: END, with: html(`
m.lerp_(g, 1 - self.beta1)                    # smoothed gradient
v.lerp_(g ** 2, 1 - self.beta2)               # smoothed squared gradient
step_size = self.lr / (1 - self.beta1 ** self.t)          # undo m's cold start
rms = (v / (1 - self.beta2 ** self.t)).sqrt()             # undo v's cold start
theta -= step_size * m / (rms + self.eps)`) },
  { key: W3, all: true, from: cap('Adam.step'), to: END, with: html(`
@t.inference_mode()
def step(self) -> None:
    m_warm = 1 - self.beta1 ** self.t      # how much of a full average m holds so far
    v_warm = 1 - self.beta2 ** self.t
    for theta, m, v in zip(self.params, self.m, self.v):
        g = theta.grad + self.lmda * theta     # weight decay, the L2 way; not in place
        m.lerp_(g, 1 - self.beta1)             # m = beta1 * m + (1 - beta1) * g
        v.lerp_(g ** 2, 1 - self.beta2)
        rms = (v / v_warm).sqrt()
        theta -= self.lr * (m / m_warm) / (rms + self.eps)
    self.t += 1                       # once per step(), outside the loop`) },
  { key: W3, all: true, from: '<pre><code>sweep_config = dict(', to: END, with: html(`

    method="random",
    metric={"name": "accuracy", "goal": "maximize"},
    parameters={
        "learning_rate": {"distribution": "log_uniform_values", "min": 1e-4, "max": 1e-1},
        "batch_size": {"values": [32, 64, 128, 256]},
        # two dials: a coin toss for "any decay at all?", then how much
        "weight_decay_bool": {"values": [True, False]},
        "weight_decay": {"distribution": "log_uniform_values", "min": 1e-4, "max": 1e-2},
    },
)


def update_args(args, sampled_parameters: dict):
    assert sampled_parameters.keys() == sweep_config["parameters"].keys()
    s = dict(sampled_parameters)
    if not s.pop("weight_decay_bool"):       # the coin came up "none"
        s["weight_decay"] = 0.0
    for name, value in s.items():            # everything left is a real field of args
        setattr(args, name, value)
    return args`) },

  /* ------------------------------------------------------------------ week-04: autograd */
  { key: W4, all: true, from: '<pre><code>def unbroadcast(broadcasted: Arr, original: Arr) -&gt; Arr:', to: END, with: html(`

    g = broadcasted

    # Step 1: axes numpy added on the left. Sum over them and let them go.
    while g.ndim > original.ndim:
        g = g.sum(axis=0)

    # Step 2: axes numpy stretched from 1. Sum over them, but leave the 1 behind.
    stretched = tuple(i for i, n in enumerate(original.shape) if n == 1)
    g = g.sum(axis=stretched, keepdims=True)

    assert g.shape == original.shape
    return g`) },
  { key: W4, all: true, from: '<pre><code>def multiply_back0(grad_out: Arr, out: Arr, x: Arr, y: Arr | float) -&gt; Arr:', to: END, with: html(`

    """d(x*y)/dx is y, so the blame reaching x is grad_out scaled by y."""
    return unbroadcast(grad_out * np.asarray(y), x)


def multiply_back1(grad_out, out, x, y):
    """The mirror image: blame for y is grad_out scaled by x."""
    return unbroadcast(grad_out * np.asarray(x), y)`) },
  { key: W4, swap: [
    [/<h4>Permission, in ARENA's own words<\/h4>\s*<p class="mini">&ldquo;For today, I'd lean[^<]*?&rdquo;/g, '<h4>Permission, from ARENA itself</h4>\n    <p class="mini">On this section ARENA tells its own participants to read the solutions sooner than usual, and to move on from the ones that will not settle.']
  ] },

  /* ------------------------------------------------------------------ week-05: a transformer */
  { key: W5, from: '<pre><code>q = einsum(normalized_resid_pre, W_Q,', to: END, with: html(`

           "batch posn d_model, nheads d_model d_head -> batch posn nheads d_head") + b_Q
k = ... the same again, with W_K ...                         # [batch, posn, nheads, d_head]

scores = einsum(q, k,     # every query against every key, head by head
    "batch dst nheads d_head, batch src nheads d_head -> batch nheads dst src")
scores = self.apply_causal_mask(scores / self.cfg.d_head**0.5)
attn_pattern = scores.softmax(-1)                            # [batch, nheads, posn_Q, posn_K]`) },
  { key: W5, all: true, from: '<pre><code>def forward(self, residual: Float[Tensor, "batch posn d_model"]) -> Float[Tensor, "batch posn d_model"]:', to: END, with: html(`

    centred = residual - residual.mean(-1, keepdim=True)                    # [batch, posn, d_model]
    std = (residual.var(-1, unbiased=False, keepdim=True)                   # divide by n, not n - 1
           + self.cfg.layer_norm_eps).sqrt()                                # [batch, posn, 1]
    return self.w * centred / std + self.b                                  # w and b are [d_model]`) },
  { key: W5, from: '<pre><code>def forward(self, normalized_resid_pre: Float[Tensor, "batch posn d_model"]) -> Float[Tensor, "batch posn d_model"]:', to: END, with: html(`

    x = normalized_resid_pre

    def per_head(W, b):       # the same projection three times, once each for q, k and v
        return einops.einsum(x, W, "batch posn d_model, head d_model d_head -> batch posn head d_head") + b

    q, k, v = per_head(self.W_Q, self.b_Q), per_head(self.W_K, self.b_K), per_head(self.W_V, self.b_V)

    # who looks at whom: every destination's query against every source's key
    scores = einops.einsum(q, k, "batch dst head d_head, batch src head d_head -> batch head dst src")
    pattern = self.apply_causal_mask(scores / self.cfg.d_head**0.5).softmax(-1)

    # what gets carried: a weighted mix of the sources' values
    z = einops.einsum(pattern, v, "batch head dst src, batch src head d_head -> batch dst head d_head")

    # every head writes to the same stream, so sum over heads
    return einops.einsum(z, self.W_O, "batch dst head d_head, head d_head d_model -> batch dst d_model") + self.b_O`) },

  /* ------------------------------------------------------------------ week-06: hooks */
  { key: W6, from: '<pre><code>layer0_pattern_from_cache = gpt2_cache["pattern", 0]', to: END, with: html(`

# now build the same thing from the queries and keys
q, k = gpt2_cache["q", 0], gpt2_cache["k", 0]          # [seq, n_heads, d_head]
scores = einops.einsum(q, k, "dst head d, src head d -> head dst src") / q.shape[-1] ** 0.5
future = t.ones_like(scores, dtype=t.bool).triu(diagonal=1)
by_hand = scores.masked_fill(future, float("-inf")).softmax(dim=-1)

t.testing.assert_close(layer0_pattern_from_cache, by_hand)`) },
  { key: W6, skip: 1, from: '<pre><code>def head_zero_ablation_hook(', to: END, with: html(`
z, hook, head_index_to_ablate):
    z[:, :, head_index_to_ablate] = 0.0        # z is [batch, seq, n_heads, d_head]


def get_ablation_scores(model, tokens, ablation_function=head_zero_ablation_hook):
    """How much worse does the repeat get when one head is silenced? -> [n_layers, n_heads]"""
    second_half = (tokens.shape[1] - 1) // 2 - 1       # only where induction can help

    def loss_with(hooks):
        logits = model.run_with_hooks(tokens, fwd_hooks=hooks)
        return -get_log_probs(logits, tokens)[:, -second_half:].mean()

    model.reset_hooks()
    loss_no_ablation = loss_with([])
    scores = t.zeros(model.cfg.n_layers, model.cfg.n_heads, device=model.cfg.device)
    for layer, head in tqdm(list(np.ndindex(*scores.shape))):
        silence = functools.partial(ablation_function, head_index_to_ablate=head)
        scores[layer, head] = loss_with([(utils.get_act_name("z", layer), silence)]) - loss_no_ablation
    return scores`) },

  /* ------------------------------------------------------------------ week-07: patching */
  { key: W7, from: '<pre><code>def patch_residual_component(', to: END, with: html(`
corrupted, hook, pos, clean_cache):
    corrupted[:, pos] = clean_cache[hook.name][:, pos]      # [batch, pos, d_model]
    return corrupted

def get_act_patch_resid_pre(model, corrupted_tokens, clean_cache, patching_metric):
    """One clean activation in, one number out, for every (layer, position)."""
    model.reset_hooks()
    grid = t.zeros(model.cfg.n_layers, corrupted_tokens.shape[1], device=device)
    for layer, pos in tqdm(list(np.ndindex(*grid.shape))):
        swap_in = partial(patch_residual_component, pos=pos, clean_cache=clean_cache)
        where = utils.get_act_name("resid_pre", layer)
        patched_logits = model.run_with_hooks(corrupted_tokens, fwd_hooks=[(where, swap_in)])
        grid[layer, pos] = patching_metric(patched_logits)
    return grid`) },
  { key: W7, from: '<pre><code>W_O_both = einops.rearrange(', to: END, with: html(`
model.W_O[1, [4, 10]], "h d_head d_model -> (h d_head) d_model")
W_V_both = einops.rearrange(model.W_V[1, [4, 10]], "h d_model d_head -> d_model (h d_head)")

both_heads = FactoredMatrix(W_V_both, W_O_both)           # rank 128 now, not 64
print(f"{top_1_acc(W_E @ both_heads @ W_U):.4f}")         # markedly higher`) },
  { key: W7, from: '<pre><code>def patch_head_vector(', to: END, with: html(`
z, hook, head_index, clean_cache):
    z[:, :, head_index] = clean_cache[hook.name][:, :, head_index]   # [batch, pos, head, d_head]
    return z

def get_act_patch_attn_head_out_all_pos(model, corrupted_tokens, clean_cache, patching_metric):
    """The same sweep, but the thing swapped in is one head's output at every position."""
    model.reset_hooks()
    grid = t.zeros(model.cfg.n_layers, model.cfg.n_heads, device=device)
    for layer, head in tqdm(list(np.ndindex(*grid.shape))):
        swap_in = partial(patch_head_vector, head_index=head, clean_cache=clean_cache)
        where = utils.get_act_name("z", layer)
        patched_logits = model.run_with_hooks(corrupted_tokens, fwd_hooks=[(where, swap_in)])
        grid[layer, head] = patching_metric(patched_logits)
    return grid`) },

  /* ------------------------------------------------------------------ week-08: superposition */
  { key: W8, from: '<pre><code>h   = einops.einsum(features, self.W, ', to: END, with: html(`
"... inst feats, inst hidden feats -> ... inst hidden")
out = einops.einsum(h, self.W, "... inst hidden, inst hidden feats -> ... inst feats")   # same W, read backwards
return (out + self.b_final).relu()`) },
  { key: W8, from: '<pre><code>def forward(self, features):', to: END, with: html(`

    W = self.W                                                      # [inst, hidden, feats]
    squeezed = einops.einsum(W, features, "i h f, ... i f -> ... i h")   # 5 features into 2 dims
    unpacked = einops.einsum(W, squeezed, "i h f, ... i h -> ... i f")   # and back, with the same W
    return F.relu(unpacked + self.b_final)`) },
  { key: W8, from: '<pre><code>with t.inference_mode():\n    batch = model.generate_batch(200)', to: END, with: html(`

    dots = einops.einsum(model.W, batch, "inst hidden feat, sample inst feat -> inst hidden sample")
utils.plot_features_in_2d(dots, title="200 samples, squeezed into two dimensions")`) },
  { key: W8, from: '<pre><code>def forward(self, h):', to: END, with: html(`

    # encode: subtract the average, project up, keep only what is positive
    up = einops.einsum(h - self.b_dec, self.W_enc, "b inst d_in, inst d_in d_sae -> b inst d_sae")
    acts_post = F.relu(up + self.b_enc)

    # decode: each live latent adds its own unit-length direction
    down = einops.einsum(acts_post, self.W_dec_normalized, "b inst d_sae, inst d_sae d_in -> b inst d_in")
    h_reconstructed = down + self.b_dec

    # two pulls: be faithful, and use few latents
    L_reconstruction = ((h - h_reconstructed) ** 2).mean(dim=-1)
    L_sparsity = acts_post.abs().sum(dim=-1)
    loss = L_reconstruction + self.cfg.sparsity_coeff * L_sparsity
    loss_dict = dict(L_reconstruction=L_reconstruction, L_sparsity=L_sparsity)
    return loss_dict, loss, acts_post, h_reconstructed`) },

  { key: W8, from: '"<pre><code>def generate_batch(self, batch_size):', to: END, with: '\\n    size = (batch_size, self.cfg.n_inst, self.cfg.n_features)\\n    dev = self.W.device\\n    how_much = t.rand(size, device=dev)                       # how strong it would be\\n    present = t.rand(size, device=dev) <= self.feature_probability   # is it there at all?\\n    return how_much * present' },
  { key: W8, from: '"<pre><code>h_cent = h - self.b_dec', to: END, with: '\\nacts_post = F.relu(self.b_enc + einops.einsum(\\n    h_cent, self.W_enc, \\"b inst d_in, inst d_in d_sae -> b inst d_sae\\"))\\n\\nh_reconstructed = self.b_dec + einops.einsum(\\n    acts_post, self.W_dec_normalized, \\"b inst d_sae, inst d_sae d_in -> b inst d_in\\")' },

  /* ------------------------------------------------------------------ week-10: GAE */
  { key: W10, from: 'T = values.shape[0]\n', to: END, with: html(`
live = 1.0 - t.concat([terminated, next_terminated[None]]).float()   # live[s] = 0 where episode s begins anew
next_values = t.concat([values[1:], next_value[None]])               # V(s_{t+1}), lined up with t

# delta_t = r_t + (1 - d_{t+1}) * gamma * V(s_{t+1}) - V(s_t)
deltas = rewards + gamma * live[1:] * next_values - values

# walk backwards: today's advantage is today's surprise plus a faded copy of tomorrow's
advantages = t.zeros_like(deltas)
running = t.zeros_like(next_value)
for s in range(T - 1, -1, -1):
    running = deltas[s] + gamma * gae_lambda * live[s + 1] * running
    advantages[s] = running

return advantages`) },
  { key: W10, swap: [
    [/predicts the outcome in advance: <i>"once it's figured out that it can[^"]*"<\/i>/g, 'predicts the outcome in advance: once the model finds that full stops alone win the reward, it gives up on grammar and sense and prints nothing else.']
  ] },

  /* ------------------------------------------------------------------ week-11: evals */
  { key: W11, from: '<pre><code>questions_to_score = json.load(', to: END, with: html(`
open(section_dir / f"{evaluation_target}_{num_q}_qs.json"))

def turn(role, content):
    return {"role": role, "content": content}

shared = [turn("system", RUBRIC)]
for ex in SCORING_EXAMPLES:                       # each worked example is one question, one ideal answer
    shared += [turn("user", ex.question.model_dump_json()), turn("assistant", ex.response.model_dump_json())]

# one conversation per question: the same opening, a different last message
conversations = [shared + [turn("user", json.dumps(q))] for q in questions_to_score]
responses = generate_structured_responses_with_threadpool(
    model="gpt-4o-mini", messages_list=conversations, response_format=QCResponse
)`) },

  /* ------------------------------------------------------------------ demo: convolutions */
  { key: 'demo:convolutions-cnn', from: '<span class="cm"># ARENA\'s conv2d: ', to: '</pre>', with: `the same matmul, but the patch matrix is a *view*, never copied.</span>
sb, sc, sy, sx = x_padded.stride()                       <span class="cm"># how far one step moves in memory</span>
patches = x_padded.as_strided(
    size=(b, ic, oh, ow, kh, kw),
    stride=(sb, sc, sy * stride_h, sx * stride_w, sy, sx))  <span class="cm"># slide by the stride, read by the step</span>
<span class="kw">return</span> einops.einsum(weights, patches, <span class="st">"oc ic kh kw, b ic oh ow kh kw -> b oc oh ow"</span>)` },

  /* ------------------------------------------------------------------ the sprint */
  { key: 'sprint', after: 'id: "d6e4"', from: 'starter: function () {\n      return ', to: ';\n    },\n    check:', with: joined(`
def intersect_ray_1d(ray, segment):
    O, D = ray           # where it starts, which way it points
    L_1, L_2 = segment   # the two ends of the bar

    # u*D + v*(L_1 - L_2) = L_1 - O, with the two arrows as columns
    mat = np.stack([D, L_1 - L_2], axis=-1)
    vec = L_1 - O
    u, v = np.linalg.solve(mat, vec)

    return bool(u >= 0 and v >= 0 and v <= 1)

out = intersect_ray_1d(ray, segment)
`, '        ') },
  { key: 'sprint', after: 'id: "d6e5"', from: 'starter: function () {\n      return ', to: ';\n    },\n    check:', with: joined(`
def intersect_ray_1d(ray, segment):
    """
    ray: a (2, 3) array, origin O then direction D
    segment: a (2, 3) array, one end L_1 then the other L_2

    True if they meet, False if they miss.
    """
    raise NotImplementedError()


out = intersect_ray_1d(ray, segment)
`, '        ') },
  { key: 'sprint', after: 'id: "d6e5"', from: 'answer: function () {\n      return ', to: ';\n    },\n    answerNote:', with: joined('def intersect_ray_1d(ray, segment):' + ONE_RAY + '\n\n\nout = intersect_ray_1d(ray, segment)', '        ') },
  { key: 'sprint', after: 'id: "d6e6"', from: 'starter: function () {\n      return ', to: ';\n    },\n    check:', with: joined('def intersect_rays_1d(rays, segments):' + MANY_RAYS('nrays p d -> ???', 'nsegments p d -> ???') + '\n\n\nout = intersect_rays_1d(rays, segments)\n', '        ') },
  { key: 'sprint', after: 'id: "d6e6"', from: 'answer: function () {\n      return ', to: ';\n    },\n    answerNote:', with: joined('def intersect_rays_1d(rays, segments):' + MANY_RAYS(...FULL) + '\n\n\nout = intersect_rays_1d(rays, segments)', '        ') },
  { key: 'sprint', after: '{ name: "make_rays_1d",', from: 'doc: ', to: ',\n          note:', with: q('num_pixels: how many rays, one for each pixel up the screen.\ny_limit: the fan reaches from -y_limit to y_limit where it crosses x=1, ends included.\n\nReturns: shape (num_pixels, 2, 3). The middle axis is origin, then direction; the last is x, y, z.') },
  { key: 'sprint', after: '{ name: "intersect_ray_1d",', from: 'doc: ', to: ',\n          note:', with: q('ray: a (2, 3) array, origin O then direction D\nsegment: a (2, 3) array, one end L_1 then the other L_2\n\nTrue if they meet, False if they miss.') },
  { key: 'sprint', after: '{ name: "make_rays_2d",', from: 'doc: ', to: ',\n          note:', with: q('num_pixels_y, num_pixels_z: how many pixels across and up the screen\ny_limit, z_limit: how far the fan opens each way where it crosses x=1, ends included\n\nReturns: one ray per pixel, shape (num_pixels_y * num_pixels_z, 2, 3).') },
  { key: 'sprint', after: 'id: "d7e3"', from: 'starter: function () {\n      return [\n        ', to: '\n      ].join("\\n");\n    },\n    check:', with: listed(`
def make_rays_1d(num_pixels: int, y_limit: float) -> Tensor:
    """
    num_pixels: how many rays, one for each pixel up the screen.
    y_limit: the fan reaches from -y_limit to y_limit where it crosses x=1, ends included.

    Returns: shape (num_pixels, 2, 3). The middle axis is origin, then direction;
        the last is x, y, z.
    """
    

rays1d = make_rays_1d(NUM_PIXELS, Y_LIMIT)
print(rays1d.shape)
print(rays1d)
`, '        ') },
  { key: 'sprint', after: 'id: "d7e5"', from: 'starter: function () {\n      return [\n        ', to: '\n      ].join("\\n");\n    },\n    check:', with: listed(`
def intersect_ray_1d(ray: Float[Tensor, "points dims"], segment: Float[Tensor, "points dims"]) -> bool:
    """
    ray: a (2, 3) array, origin O then direction D
    segment: a (2, 3) array, one end L_1 then the other L_2

    True if they meet, False if they miss.
    """
    
`, '        ') },
  { key: 'sprint', after: 'id: "d7e5"', from: 'answer: function () {\n      return [\n        ', to: '\n      ].join("\\n");\n    },\n    answerNote:', with: listed('def intersect_ray_1d(ray: Float[Tensor, "points dims"], segment: Float[Tensor, "points dims"]) -> bool:' + ONE_RAY + '\n', '        ') },
  { key: 'sprint', after: 'id: "d7e7"', from: 'starter: function () {\n      return [\n        ', to: '\n      ].join("\\n");\n    },\n    check:', with: listed(`
def intersect_rays_1d(
    rays: Float[Tensor, "nrays 2 3"], segments: Float[Tensor, "nsegments 2 3"]
) -> Bool[Tensor, " nrays"]:
    """
    One True or False per ray: does it meet any of the segments?
    """
    

print(intersect_rays_1d(rays, segments))
`, '        ') },
  { key: 'sprint', after: 'id: "d7e7"', from: 'answer: function (p) {\n      return [\n        ', to: ',\n        "",\n        "",\n        "# Without einops, ', with: listed(`
def intersect_rays_1d(
    rays: Float[Tensor, "nrays 2 3"], segments: Float[Tensor, "nsegments 2 3"]
) -> Bool[Tensor, " nrays"]:` + MANY_RAYS(...FULL), '        ') },
  { key: 'sprint', swap: [
    ['# Without einops, the two repeat lines become:', '# Without einops, broadcasting builds the same four arrays:'],
    [/ARENA says it directly: einops\.einsum has the arrays as the first arguments and uses spaces to separate " \+\n\s*"dimensions in the string; torch\.einsum has the string as its first argument and does not use spaces\. So /g,
      'Two habits differ. einops wants the arrays first, and a space between axis names, which can be whole words. " +\n      "torch wants the pattern first, one letter per axis, run together. So '],
    [/dim\("ARENA: \\"If the ray and segment are exactly parallel[^"]*\\""\)/g, 'dim("ARENA asks for the same thing: when the solve fails because the two are parallel, catch the error and answer False.")'],
    [/a dropdown headed <i>Help - I get a NumPy-related error<\/i>, whose entire content is: <i>\\"This is an annoying[^<]*<\/i>/g, 'a dropdown about a NumPy error that Colab sometimes throws. Its advice: restart the runtime without deleting it, then run the imports cell again but not the pip install one'],
    [/ARENA's instruction for the single-ray version is blunt: <i>[^<]*<\/i>/g, "For the single-ray version ARENA's instruction is blunt: catch the exception and return False."],
    [/ARENA's own fix, from a dropdown you have to guess is relevant: <i>our formula only uses[^<]*<\/i>/g, "ARENA does say it, in a dropdown you have to guess is relevant: only x and y matter here, so drop z, and assert your shapes so a mistake fails with a message you can read."],
    ['Everything else is character for character what you just wrote.', 'Everything else carries over as it is.'],
    ['The stub in the editor, docstring included, is what is on the page in ARENA.', "The stub has the same name and arguments as ARENA's, so what you write here works there."]
  ] }
];
