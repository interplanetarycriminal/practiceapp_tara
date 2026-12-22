/* The paper city. createWorld(host, opts) -> world. dev.html has a button for every call.
   Layout and geometry are pure (layout.js, landmarks.js, city.js); stage.js is behaviour; gl.js and flat.js draw. */
import { buildLayout } from './layout.js';
import { buildCity } from './city.js';
import { createStage } from './stage.js';

let memo = null; // the city is the same every time, so build it once per line
export function createWorld(host, opts = {}) {
  if (!memo || memo.line !== opts.line) { const layout = buildLayout(opts.line); memo = { line: opts.line, layout, city: buildCity(layout) }; }
  const { layout, city } = memo;
  const flat = attach => import('./flat.js').then(m => attach(m.createFlat(layout, city, opts)));
  return createStage(host, layout, city, opts, async (root, attach) => {
    if (opts.flat || !hasWebGL()) return flat(attach);
    try {
      const { createGL } = await import('./gl.js'), r = createGL(layout, city, opts); let t = 0;
      r.onLost = () => { t = setTimeout(() => flat(attach), 2500); }; r.onBack = () => clearTimeout(t); // a phone that takes the GPU away still has a map
      attach(r);
    } catch (e) { console.warn('city: drawing without WebGL', e); return flat(attach); }
  });
}
function hasWebGL() { try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return false; g.getExtension('WEBGL_lose_context')?.loseContext(); return true; } catch { return false; } }
