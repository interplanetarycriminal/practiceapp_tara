/* One Python for the whole app, kept warm between exercises. */
const WORKER = new URL('./worker.js', import.meta.url);
const LIMIT = 8000;               // a run this long is a loop that never ends
let worker = null;
let job = null;
let n = 0;
let state = { phase: 'cold', step: 0, of: 4, say: '' };   // cold | loading | ready | dead
const ears = new Set();

function set(next) {
  state = { ...state, ...next };
  ears.forEach((f) => f(state));
}

function settle(result) {
  if (!job) return;
  clearTimeout(job.timer);
  const j = job;
  job = null;
  j.done(result);
}

function kill() {
  if (worker) { worker.onmessage = worker.onerror = null; worker.terminate(); }
  worker = null;
}

/** start loading (safe to call often) */
export function warm() {
  if (worker) return;
  set({ phase: 'loading', step: 0, say: 'waking Python' });
  worker = new Worker(WORKER);
  worker.onerror = (e) => { if (e.preventDefault) e.preventDefault(); died(e.message || 'the worker did not load'); };
  worker.onmessage = ({ data: m }) => {
    if (m.type === 'progress') set({ phase: 'loading', step: m.step, of: m.of, say: m.say });
    else if (m.type === 'ready') set({ phase: 'ready', step: 4, say: 'ready', ms: m.ms });
    else if (m.type === 'dead') died(m.msg);
    else if (m.type === 'started' && !(job && m.n === job.n)) { kill(); warm(); }   // nobody is waiting for it, and it may never end
    else if (job && m.n === job.n) {
      if (m.type === 'started') job.timer = setTimeout(() => { kill(); settle({ timeout: true }); warm(); }, LIMIT);
      if (m.type === 'result') settle({ res: m.res });
    }
  };
}

function died(msg) {
  kill();
  set({ phase: 'dead', say: msg });
  settle({ dead: msg });
}

/** run the learner's code; resolves {res} | {timeout:true} | {dead:msg} | {stopped:true} */
export function run(ex, code) {
  if (job) stop();
  warm();
  return new Promise((done) => {
    job = { n: ++n, done, timer: 0 };
    worker.postMessage({ type: 'run', n, ex, code });
  });
}

/** the learner pressed stop, or left */
export function stop() {
  if (!job) return;
  const loading = state.phase !== 'ready' && worker;
  if (loading) worker.postMessage({ type: 'drop', n: job.n }); else kill();
  settle({ stopped: true });
  if (!loading) warm();
}

export function listen(f) { ears.add(f); f(state); return () => ears.delete(f); }
