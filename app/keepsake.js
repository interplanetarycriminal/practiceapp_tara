/* app/keepsake.js: one small 3D object per week, yours once every lamp of the week is lit.
   The picture is always there; the model and three.js load only when somebody picks it up. */
import { el, icon, reduced } from './ui.js';

let list = null;
export const keepsakes = () => (list = list || fetch(new URL('./keepsakes/index.json', import.meta.url)).then((r) => (r.ok ? r.json() : { items: [] })).then((d) => d.items).catch(() => { list = null; return []; }));
const file = (k, ext) => new URL(`./keepsakes/${k.id}.${ext}`, import.meta.url).href;

/** The card in a week's panel: a shadow until the week is whole. */
export function card(k, count) {
  const mine = count.total > 0 && count.done >= count.total, left = count.total - count.done;
  const pic = el('img', { src: file(k, 'webp'), alt: '', width: 96, height: 96, loading: 'lazy' });
  return mine ? el('button.keep.mine', { 'data-k': 'keep', onclick: () => hold(k) }, pic, el('span', el('b', k.name), el('small', k.line), el('em', icon('cube'), 'Hold it')))
    : el('div.keep', pic, el('span', el('b', 'This week\u2019s keepsake'), el('small', `${left} more ${left === 1 ? 'lamp' : 'lamps'} and it is yours.`)));
}

/** All fifteen in a row, for home. */
export function shelf(items, count) {
  const got = items.filter((k) => { const c = count(k.week); return c.total > 0 && c.done >= c.total; });
  return el('div.keepshelf', el('p', el('b', 'Your shelf'), ` ${got.length} of ${items.length} keepsakes`),
    el('div', items.map((k) => { const on = got.includes(k), pic = el('img', { src: file(k, 'webp'), alt: '', width: 48, height: 48, loading: 'lazy' });
      return on ? el('button.on', { title: k.name, 'aria-label': `${k.name}, from week ${k.week}`, onclick: () => hold(k) }, pic) : el('a', { href: '#path/w' + k.week, title: `Week ${k.week}`, 'aria-label': `Week ${k.week}, not yours yet` }, pic); })));
}

/** Pick it up: a dialog with the model turning slowly, and yours to turn. */
export function hold(k) {
  const stage = el('div.turntable', { tabindex: '0', role: 'img', 'aria-label': `${k.name}. Drag, or use the arrow keys, to turn it.` }, el('img', { src: file(k, 'webp'), alt: '' }));
  const d = el('dialog.keepsake', { 'aria-label': k.name }, el('button.fu-iconbtn', { 'aria-label': 'Close', onclick: () => d.close() }, icon('close')), stage,
    el('div.say', el('p.kick', `from week ${k.week}`), el('h2', k.name), el('p', k.line), el('small', 'Drag to turn it.')));
  let stop = null, shut = false;
  d.onclose = () => { shut = true; if (stop) stop(); d.remove(); }; d.onclick = (e) => { if (e.target === d) d.close(); };
  document.body.append(d); d.showModal(); stage.focus();
  show(stage, file(k, 'glb'), k).then((s) => { if (shut) s(); else stop = s; }).catch((e) => console.warn('keepsake: showing the picture instead,', e.message));
  return d;
}

/** Draws a model into `stage`; `ry` and `rx` are its best side, `still` stops it turning. Resolves to a function that cleans up. */
export async function show(stage, url, { ry: side = -.4, rx: tilt = 0, still = false } = {}) {
  const [T, { GLTFLoader }] = await Promise.all([import('../objects/vendor/three.js'), import('../objects/vendor/GLTFLoader.js')]);
  const { scene: model } = await new GLTFLoader().loadAsync(url);
  const gl = new T.WebGLRenderer({ antialias: true, alpha: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, .1, 50), turn = new T.Group();
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  const box = new T.Box3().setFromObject(model), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()), k = Math.min(2.1 / size.y, 2.3 / Math.hypot(size.x, size.z));
  model.position.copy(mid).multiplyScalar(-k); model.scale.setScalar(k); turn.add(model); scene.add(turn);
  scene.add(new T.HemisphereLight(0xdfe6ff, 0x5a4632, 2.2));
  for (const [c, i, x, y, z] of [[0xffe2b0, 3.4, 3, 4, 4], [0x9db4ff, 1.6, -4, 2, -3]]) { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); }
  cam.position.set(0, .9, 5.4); cam.lookAt(0, 0, 0);

  let ry = side, rx = tilt, vel = still || reduced() ? 0 : .35, held = false, px = 0, py = 0, last = 0, raf = 0; const idle = vel;
  const fit = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 28 * h / w : 28; cam.updateProjectionMatrix(); };
  const draw = (t) => { raf = requestAnimationFrame(draw); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!held) { vel += (idle - vel) * Math.min(1, dt * 1.5); ry += vel * dt; rx += (tilt - rx) * Math.min(1, dt * .8); } turn.rotation.set(rx, ry, 0); gl.render(scene, cam); };
  const c = gl.domElement;
  c.onpointerdown = (e) => { held = true; px = e.clientX; py = e.clientY; c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => { if (!held) return; const dx = e.clientX - px; ry += dx * .01; vel = dx * .4; rx = Math.max(-.9, Math.min(1.3, rx + (e.clientY - py) * .008)); px = e.clientX; py = e.clientY; };
  c.onpointerup = c.onpointercancel = () => { held = false; vel = Math.max(-6, Math.min(6, vel)); };
  stage.onkeydown = (e) => { const s = { ArrowLeft: -.25, ArrowRight: .25 }[e.key]; if (s) { ry += s; e.preventDefault(); } };
  const ro = new ResizeObserver(fit); stage.replaceChildren(c); ro.observe(stage); fit(); raf = requestAnimationFrame(draw);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); model.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); } } }); gl.dispose(); gl.forceContextLoss(); };
}
