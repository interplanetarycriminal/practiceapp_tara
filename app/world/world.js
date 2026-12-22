/* The map of the path. createWorld(host, opts) -> world. dev.html has a button for every call.
   Layout is pure (layout.js); stage.js is behaviour; labels.js the names; earth.js draws. */
import { buildLayout } from './layout.js';
import { createStage } from './stage.js';
import { createEarth } from './earth.js';

let memo = null; // places never move, so work them out once per line
export function createWorld(host, opts = {}) {
  if (!memo || memo.line !== opts.line) memo = { line: opts.line, layout: buildLayout(opts.line) };
  return createStage(host, memo.layout, opts, async (root, attach) => { const r = createEarth(memo.layout); attach(r); await r.ready; });
}
