# The weeks

The course in TARA's published order, with the ARENA sections, study packs and demos that go with each
week. Week 0 is prerequisites, at your own pace. A week is as long as you need it to be.

| Week | Chapter | ARENA sections | Packs | Demos |
|---|---|---|---|---|
| W0 | Prerequisites | [0.0] Prerequisites — maths, NumPy & PyTorch, einops & einsum · [0.1] Ray Tracing as tensor practice | [Einops & ray tracing](#week-01) | [Tensors & einops](#demo/tensors-einops) |
| W1 | Foundations | [0.2] CNNs & ResNets · [0.3] Optimization · [0.4] Backprop — the core of each | [Modules & ResNets](#week-02) · [Optimisers](#week-03) · [Autograd](#week-04) | [Convolutions & CNNs](#demo/convolutions-cnn) · [Backprop & training dynamics](#demo/backprop-training) |
| W2 | Mech interp | [1.1] Transformer from Scratch, incl. §4 sampling | [Transformer from scratch](#week-05) | [Transformer block](#demo/transformer-block) · [Sampling & decoding](#demo/sampling-decoding) · [Residual stream](#demo/residual-stream-bus) |
| W3 | Mech interp | [1.2] Intro to Mech Interp — TransformerLens, induction heads, hooks, reverse-engineering circuits | [Hooks & the cache](#week-06) · [Induction circuits & patching](#week-07) | [Residual stream](#demo/residual-stream-bus) · [Induction heads & patching](#demo/induction-heads-patching) |
| W4 | Mech interp | [1.3.1] Linear Probes · [1.4.1] IOI & path patching · stretch: [1.5.4] superposition, [1.3.3] SAEs | [Induction circuits & patching](#week-07/w7-c07) · [Superposition & SAEs](#week-08) | [Induction heads & patching](#demo/induction-heads-patching) · [Superposition & SAEs](#demo/superposition-sae) |
| W5 | Reinforcement learning | [2.1] Intro to RL · [2.2.1] DQN | [Value functions & DQN](#week-09) | [RL foundations & DQN](#demo/rl-foundations-dqn) |
| W6 | Reinforcement learning | [2.2.2] VPG · [2.3] PPO · [2.4] RLHF | [Policy gradients, PPO & RLHF](#week-10) | [Policy gradients & PPO](#demo/policy-gradients-ppo) · [RLHF & overoptimisation](#demo/rlhf-overoptimisation) |
| W7 | Model evaluations | [3.1] Intro to Evals — threat models & specifications · [3.2] Dataset Generation | [Eval design & Inspect](#week-11/concepts) | [Evals pipeline](#demo/evals-pipeline) |
| W8 | Model evaluations | [3.3] Running Evals with Inspect | [Eval design & Inspect](#week-11/cpt-08) | [Evals pipeline](#demo/evals-pipeline) |
| W9 | Model evaluations | [3.4] LLM Agents · stretch: [3.5] AI Control | [Eval design & Inspect](#week-11/cpt-10) | [Evals pipeline](#demo/evals-pipeline) |
| W10 | Alignment science | [4.1] Emergent Misalignment · [4.2] Science of Misalignment | [Alignment science](#week-alignment-science/b41-problem) | [Steering & persona vectors](#demo/steering-persona-vectors) |
| W11 | Alignment science | [4.3] Interpreting Reasoning Models — thought anchors · [4.4] LLM Psychology & Persona Vectors · stretch: [4.5] Investigator Agents | [Alignment science](#week-alignment-science/b43-problem) | [Steering & persona vectors](#demo/steering-persona-vectors) |
| W12 | Project phase | project work | [Capstone](#week-capstone-weeks-12-14) | — |
| W13 | Project phase | project work · scope freeze | [Capstone](#week-capstone-weeks-12-14) | — |
| W14 | Project phase | the talk | [Capstone](#week-capstone-weeks-12-14) | — |

Pack ids stay `week-01` to `week-11`: they are content ids, and progress is stored under them. They are
not TARA week numbers. This table says which pack serves which week.

## Two things that are easy to file in the wrong place

- **Bandits are optional.** Nothing after `[2.1]` depends on them. The part that carries forward is
  Markov decision processes and policy evaluation, which DQN and policy gradients build on.
- **The KL penalty belongs to RLHF, not PPO.** PPO keeps a policy close to its old self by clipping the
  probability ratio. RLHF adds a separate KL term against a frozen reference model.
