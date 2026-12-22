#!/usr/bin/env node
'use strict';
/* tools/build-line.js: everything the Path app knows, derived from files already in the repo.
 *
 *   node tools/build-line.js
 *
 * Reads   src/data/concept-map.json   the 215 ideas: section, week, parents, neighbours
 *         intuition/nodes/*.json      each idea's story, playground, 3D twin, questions
 *         data/paths.json             TARA's weeks: films, demos, checklists, Lab missions
 *         src/data/concept-alias.json question-bank concepts that are not ideas -> the idea they belong to
 *         assets/*.gz                 the question banks and case studies (named by classic.html)
 *         app/bench/index.json        the coding exercises, when built
 *         lab/ui/tools/index.js       which Lab tool makes which idea concrete
 * Writes  app/data/line.json          the path: weeks, sections, ideas in order, prerequisites
 *         app/data/q/w<N>.json        every bank question, grouped by the week of its idea
 *         app/data/case/<id>.json     one file per case study
 *         app/data/guess.json         the guess each idea opens with
 *
 * Deterministic, no dependencies. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..');
const at = (p) => path.join(ROOT, p);
const json = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
const has = (p) => fs.existsSync(at(p));
const plain = (s) => String(s == null ? '' : s).replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');

const map = json('src/data/concept-map.json');
const paths = json('data/paths.json');
const alias = has('src/data/concept-alias.json') ? json('src/data/concept-alias.json') : {};
const bench = has('app/bench/index.json') ? json('app/bench/index.json').exercises : [];

/* The payloads (question banks, cases) keep V1's hashed names; whichever document lists them wins. */
const DOC = ['classic.html', 'index.html'].find((d) => has(d) && /window\.__MANIFEST=\[/.test(fs.readFileSync(at(d), 'utf8')));
const MANIFEST = JSON.parse(/window\.__MANIFEST=(\[[\s\S]*?\]);<\/script>/.exec(fs.readFileSync(at(DOC), 'utf8'))[1]);
const payload = (key) => JSON.parse(zlib.gunzipSync(fs.readFileSync(at(MANIFEST.find((m) => m.key === key).file))));

/* ------------------------------------------------------------------ acts and weeks */
/* One machine, six acts: the story every idea hangs on. */
const ACTS = [
  { id: 'found', weeks: [0, 1], name: 'Make it learn', line: 'Make a model that learns, and see where what it knows comes from.' },
  { id: 'interp', weeks: [2, 3, 4], name: 'Build it, open it', line: 'Build a language model, then open it up and watch it think.' },
  { id: 'rl', weeks: [5, 6], name: 'Reward it', line: 'Shape what a model does with reward, and learn to say what you mean.' },
  { id: 'evals', weeks: [7, 8, 9], name: 'Test it', line: 'Measure what a model can really do, well enough to act on.' },
  { id: 'align', weeks: [10, 11], name: 'Catch it', line: 'See a change of character coming, trace it, and turn it back.' },
  { id: 'project', weeks: [12, 13, 14], name: 'Find something new', line: 'Add one thing to what the field knows.' },
];
const WEEK_NAME = ['Tensors and rays', 'Foundations', 'Build a transformer', 'Open it up', 'Find the circuit', 'Learn from reward',
  'Policies and RLHF', 'Design an eval', 'Run the eval', 'Agents and control', 'Emergent misalignment', 'Thoughts and personas',
  'Pick a question', 'Freeze the result', 'Tell people'];

/* Off TARA's Saturdays, but in ARENA: side streets, never in the way. */
const SIDE_SECTIONS = new Set(['[0.5]', '[1.3.4]', '[1.4.2]', '[1.5.1]', '[1.5.2]', '[1.5.3]', '[2.1] §3', '[2.5]', '[3.5]', '[4.5]']);
const CAPSTONE_WEEK = { 'capstone-project': 12, 'paper-replication': 13, 'final-presentation': 14 };

/* `pre` is everything an idea leans on in the course. A route needs less: only what you must have met for this
   idea to make sense. Where that is a shorter list, it is here, and "Take me to" walks it. */
const MUST = {
  convolution: [], 'max-pooling': [], 'residual-block': ['linear-layer'], 'cross-entropy-loss': [], 'distributed-training': ['sgd'], autoencoder: ['linear-layer'],
  embedding: ['tokenization'], layernorm: [], 'residual-stream': ['embedding'], 'attention-head': ['residual-stream'], 'training-loop': ['cross-entropy-loss', 'sgd'], grokking: ['training-loop'],
  hooks: ['residual-stream'], 'activation-cache': ['residual-stream'], 'attention-pattern': ['softmax-attention-and-causal-mask'], 'induction-score': ['induction-heads'], 'qk-circuit': ['attention-head'],
  'steering-vector': ['residual-stream'], 'activation-patching': ['activation-cache', 'logit-difference'], 'attribution-patching': ['activation-patching'], 'sae-steering': ['sae-latent', 'steering-vector'],
  'model-diffing': ['residual-stream'], 'policy-gradient-theorem': ['policy'], rlhf: ['policy-gradient-theorem'], 'reward-shaping': ['policy'], lora: ['linear-layer'], 'trust-region': ['ppo'], alphazero: ['puct'],
  'structured-output': [], 'few-shot-prompting': [], 'llm-scorer': ['eval-threat-model-and-spec'], 'inspect-ai': ['eval-threat-model-and-spec'], 'llm-agent': [],
  'contrastive-steering-vector': ['steering-vector'], 'agentic-misalignment-testbed': ['llm-agent'], 'assistant-axis': ['persona-vector'], 'activation-capping': ['assistant-axis'],
  'investigator-agent': ['llm-agent'], sandbagging: ['eval-threat-model-and-spec'], 'receiver-head': ['thought-anchor', 'attention-pattern'], 'capstone-project': [],
};
const BRIDGE = has('src/data/bridges.json') ? json('src/data/bridges.json') : {};
const words = (t) => plain(t).split(/\s+/).filter(Boolean).length;
/* What an idea really takes at Plain: every scene's picture and words, then the guess, the play, two checks and the keep page. */
const minutesOf = (s) => {
  const story = (s.chapters || []).slice(0, 9).reduce((t, c) => t + Math.max(6, words(c.cap && c.cap[1]) / 2.8 + 1.5), 0) + ((s.map || []).length ? 12 : 0);
  return Math.max(2, Math.round((story + 15 + 35 + 35 + 20) / 60));
};

const CHAPTER = ['Fundamentals', 'Transformers and interpretability', 'Reinforcement learning', 'Evals', 'Alignment science'];

/* ------------------------------------------------------------------ order */
/* Week, then section, then prerequisites first; ties keep the map's own order. */
const byId = {}; map.forEach((n, i) => { byId[n.id] = n; n._i = i; });
const weekOf = (n) => (n.id in CAPSTONE_WEEK ? CAPSTONE_WEEK[n.id] : n.order);
/* Needed later on the path itself, so they are on it even though their section is not. */
const PROMOTE = new Set(['kl-divergence', 'autoencoder', 'ai-control']);
const isSide = (n) => SIDE_SECTIONS.has(n.section) && !PROMOTE.has(n.id);
const groupOrder = []; map.forEach((n) => { const k = weekOf(n) + '|' + (isSide(n) ? 1 : 0) + '|' + n.cluster; if (!groupOrder.includes(k)) groupOrder.push(k); });
groupOrder.sort((a, b) => { const [w, s] = a.split('|').map(Number), [x, t] = b.split('|').map(Number); return w - x || s - t || 0; });
const ordered = [];
/* Clusters first, so a section stays in one piece; a cluster waits for the clusters it leans on. */
const clusterOf = (n) => weekOf(n) + '|' + (isSide(n) ? 1 : 0) + '|' + n.cluster;
const clusters = groupOrder.map((k) => ({ k, nodes: map.filter((n) => clusterOf(n) === k) }));
for (let w = 0; w <= 14; w++) for (const side of [0, 1]) {
  let left = clusters.filter((c) => c.k.startsWith(w + '|' + side + '|'));
  while (left.length) {
    const keys = new Set(left.map((c) => c.k));
    const free = left.find((c) => !c.nodes.some((n) => n.parents.some((p) => { const k = clusterOf(byId[p]); return k !== c.k && keys.has(k); }))) || left[0];
    left = left.filter((c) => c !== free);
    let ns = free.nodes.slice();
    while (ns.length) {
      const ids = new Set(ns.map((n) => n.id));
      const f = ns.find((n) => !n.parents.some((p) => ids.has(p))) || ns[0];
      ordered.push(f); ns = ns.filter((n) => n !== f);
    }
  }
}

/* ------------------------------------------------------------------ Lab tools per idea */
const toolSrc = fs.readFileSync(at('lab/ui/tools/index.js'), 'utf8');
const tools = {};
for (const m of toolSrc.matchAll(/\{ id: '([a-z]+)', name: '([^']+)'[\s\S]*?nodes: \[([^\]]*)\]/g))
  for (const id of m[3].match(/[a-z0-9-]+/g) || []) (tools[id] = tools[id] || []).push({ id: m[1], name: m[2] });

/* ------------------------------------------------------------------ questions */
const banks = MANIFEST.filter((m) => /^bank:/.test(m.key)).map((m) => payload(m.key));
const qByWeek = {}, qCount = {}; const orphans = new Set();
for (const b of banks) for (const q of b.questions) {
  const idea = byId[q.concept] ? q.concept : byId[alias[q.concept]] ? alias[q.concept] : null;
  if (!idea) { orphans.add(q.concept); continue; }
  qCount[idea] = (qCount[idea] || 0) + 1;
  const w = weekOf(byId[idea]);
  (qByWeek[w] = qByWeek[w] || []).push({ ...q, idea });
}
fs.rmSync(at('app/data/q'), { recursive: true, force: true }); fs.mkdirSync(at('app/data/q'), { recursive: true });
for (let w = 0; w <= 14; w++) fs.writeFileSync(at(`app/data/q/w${w}.json`), JSON.stringify(qByWeek[w] || []));

/* ------------------------------------------------------------------ cases */
const cases = payload('cases');
fs.rmSync(at('app/data/case'), { recursive: true, force: true }); fs.mkdirSync(at('app/data/case'), { recursive: true });
for (const c of cases) fs.writeFileSync(at(`app/data/case/${c.id}.json`), JSON.stringify({
  id: c.id, title: c.title, kind: c.kind, summary: c.summary, steps: c.steps, breakthrough: c.breakthrough, story: c.story, troubleshooting: c.troubleshooting }));
const caseIds = new Set(cases.map((c) => c.id));

/* ------------------------------------------------------------------ the opening guess, asked before any teaching */
const GF = has('src/data/guess-first.json') ? json('src/data/guess-first.json') : { fresh: {} };
const guess = {};

/* ------------------------------------------------------------------ study packs (the long read) per ARENA section */
const packTitle = {}; for (const m of MANIFEST) if (/^pack:/.test(m.key)) {
  const t = /<title>([^<]*)<\/title>/.exec(zlib.gunzipSync(fs.readFileSync(at(m.file))).toString('utf8'));
  packTitle[(t ? t[1] : m.key).trim()] = m.key.slice(5);
}

/* ------------------------------------------------------------------ ideas */
const filmIndex = {}; json('intuition/nodes/index.json').nodes.forEach((n) => { filmIndex[n.id] = n; });
const ideas = ordered.map((n, i) => {
  const s = json(`intuition/nodes/${n.id}.json`), f = filmIndex[n.id] || {}, br = BRIDGE[n.id] || {};
  const o = {
    id: n.id, label: n.label, title: s.title || n.label, plain: n.plain, al: s.allegory || undefined, w: weekOf(n), sec: n.section.replace(/ §\d+$/, ''), grp: n.section_title,
    need: s.need || 'core', min: minutesOf(s), br: br.b, find: br.f, pre: n.parents, must: MUST[n.id], next: n.children, near: n.siblings, aka: n.aliases,
  };
  if (isSide(n)) o.side = 1;
  const qs = (s.object && s.object.predict) || [], gi = GF[n.id] || 0, g = GF.fresh[n.id] || qs[gi];
  if (g) o.ask = g.q;
  if (g) guess[n.id] = { q: g.q, options: g.options, why: g.why, i: GF.fresh[n.id] ? -1 : gi };
  if (packTitle[n.pack_title]) o.pack = [packTitle[n.pack_title], n.pack_title];
  if (s.object) o.d3 = 1;
  if (s.linked_film) o.film = s.linked_film;
  if (s.linked_object) o.obj = s.linked_object;
  if (f.case && caseIds.has(f.case)) o.case = f.case;
  if (qCount[n.id]) o.q = qCount[n.id];
  if (tools[n.id]) o.lab = tools[n.id];
  const ex = bench.filter((e) => e.idea === n.id || (e.also || []).includes(n.id)).map((e) => e.id);
  if (ex.length) o.build = ex;
  return o;
});

/* ------------------------------------------------------------------ sections and weeks */
const sections = {};
for (const n of map) { const k = n.section.replace(/ §\d+$/, ''); if (!k) continue; const [c] = k.slice(1).split('.'); sections[k] = sections[k] || { ch: +c, title: paths.sections[k] || n.section_title }; }
const weeks = paths.weeks.map((w) => {
  const step = (k) => w.steps.find((s) => s.kind === k) || {};
  const film = (f) => ({ title: f.title, path: f.path, secs: f.seconds, blurb: plain(f.blurb) });
  return {
    n: w.n, name: WEEK_NAME[w.n], title: w.title, arena: w.sections, act: ACTS.findIndex((a) => a.weeks.includes(w.n)),
    films: (step('watch').films || []).map(film), deep: (step('watch').extras || []).map(film),
    demos: (step('play').demos || []).map((d) => ({ slug: d.slug, title: d.title, blurb: plain(d.blurb) })),
    objects: (step('play').objects || []).map((o) => ({ title: o.title, path: o.path, blurb: plain(o.sub) })),
    missions: (w.missions || []).map((m) => ({ id: m.id, title: m.title })),
    ex: (step('do').ex || []).map((e) => ({ k: e.k, t: e.t })),
    packs: [...new Set(ideas.filter((x) => x.w === w.n && x.pack).map((x) => x.pack.join('|')))].map((x) => x.split('|')),
  };
});
fs.writeFileSync(at('app/data/line.json'), JSON.stringify({ version: 1, note: 'Built by tools/build-line.js. Do not edit by hand.', acts: ACTS, chapters: CHAPTER, sections, weeks, ideas }));

fs.writeFileSync(at('app/data/guess.json'), JSON.stringify(guess));

const main = ideas.filter((x) => !x.side);
console.log(`line: ${ideas.length} ideas (${main.length} on the path, ${ideas.length - main.length} side streets), fast lane ${main.filter((x) => x.need === 'core').length}, ` +
  `${main.reduce((t, x) => t + x.min, 0)} min; questions attached ${Object.values(qCount).reduce((a, b) => a + b, 0)}, unattached concepts ${orphans.size}; line.json ${(fs.statSync(at('app/data/line.json')).size / 1024).toFixed(0)} KB`);
const pos = {}; ideas.forEach((x, i) => { pos[x.id] = i; });
const back = ideas.flatMap((x) => x.pre.filter((p) => pos[p] > pos[x.id]).map((p) => `${x.id} needs ${p}`));
if (back.length) console.log('prerequisites that come later:', back.join('; '));
if (process.argv.includes('--orphans')) console.log([...orphans].join('\n'));
