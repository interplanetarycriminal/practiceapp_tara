/* The bench's Python, in its own thread so the page never freezes. Classic worker: importScripts works everywhere.
   in:  {type:'run', n, ex, code} · {type:'drop', n}
   out: {type:'progress', step, of, say} · {type:'ready', ms} · {type:'result', n, res} · {type:'dead', msg} */
/* global importScripts, loadPyodide */
const HOME = new URL('../../vendor/pyodide/', self.location.href).href;
const say = (step, line) => self.postMessage({ type: 'progress', step, of: 4, say: line });
let py = null;
let runJson = null;
const dropped = new Set();        // runs the learner stopped while Python was still loading

const ready = (async () => {
  const t0 = performance.now();
  say(1, 'waking Python');
  importScripts(HOME + 'pyodide.js');
  const src = fetch(new URL('harness.py', self.location.href)).then((r) => {
    if (!r.ok) throw new Error('harness.py ' + r.status);
    return r.text();
  });
  py = await loadPyodide({ indexURL: HOME, stdout: () => {}, stderr: () => {} });
  say(2, 'unpacking numpy');
  await py.loadPackage(['numpy', 'einops'], { messageCallback: () => {}, errorCallback: () => {} });
  say(3, 'laying out the tools');
  py.FS.writeFile('/home/pyodide/harness.py', await src);
  runJson = py.runPython('import harness\nharness.run_json');
  say(4, 'ready');
  self.postMessage({ type: 'ready', ms: Math.round(performance.now() - t0) });
})();
ready.catch((e) => self.postMessage({ type: 'dead', msg: String((e && e.message) || e) }));

self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.type === 'drop') dropped.add(m.n);
  if (m.type !== 'run') return;
  try {
    await ready;
    if (dropped.has(m.n)) return;
    self.postMessage({ type: 'started', n: m.n });
    const res = JSON.parse(runJson(JSON.stringify(m.ex), m.code));
    self.postMessage({ type: 'result', n: m.n, res });
  } catch (e) {
    self.postMessage({ type: 'dead', n: m.n, msg: String((e && e.message) || e) });
  }
};
