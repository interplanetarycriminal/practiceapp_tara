/* Draws the city with three.js. Everything still is merged by district; one shadow map is drawn once; lamplight is a
   small baked picture sampled by every surface; glows are one instanced sprite batch. No postprocessing. */
import * as T from '../../objects/vendor/three.js';

const SKY = '#363b7c';

export function createGL(L, city, opts) {
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
  gl.setClearColor(SKY); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; gl.info.autoReset = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 900); scene.fog = new T.Fog(SKY, 100, 400);

  /* shared pictures: light switches, lamplight, path glow, paper grain */
  const count = city.N + city.W + 2, stateTex = new T.DataTexture(new Float32Array(Math.ceil(count / 4) * 4), Math.ceil(count / 4) * 4, 1, T.RedFormat, T.FloatType);
  const grain = new Uint8Array(128 * 128); { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < grain.length; i++) grain[i] = 128 + (r() - .5) * 74; for (let k = 0; k < 220; k++) { let x = r() * 128, y = r() * 128; const a = r() * 6.28, v = 100 + r() * 90; for (let j = 0; j < 9; j++) { grain[(y & 127) * 128 + (x & 127)] = v; x += Math.cos(a) + 128; y += Math.sin(a) + 128; } } }
  const grainTex = new T.DataTexture(grain, 128, 128, T.RedFormat); grainTex.wrapS = grainTex.wrapT = T.RepeatWrapping; grainTex.magFilter = T.LinearFilter; grainTex.minFilter = T.LinearMipmapLinearFilter; grainTex.generateMipmaps = true; grainTex.needsUpdate = true;
  let lightTex = null, glowTex = null; const black = new T.DataTexture(new Uint8Array(4), 1, 1); black.needsUpdate = true;
  const U = { uState: { value: stateTex }, uLight: { value: black }, uLightBox: { value: new T.Vector4(0, 0, 1, 1) }, uGrain: { value: grainTex }, uGlow: { value: black }, uDim: { value: 1 }, uSLen: { value: L.sLen } };

  const paper = (o = {}) => {
    const m = new T.MeshLambertMaterial({ vertexColors: true, side: o.side ?? T.FrontSide, fog: o.fog !== false }); m.shadowSide = T.FrontSide;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 ext; uniform sampler2D uState; varying vec3 vW; varying vec3 vN2; varying float vAbove; varying float vEmber; ${o.path ? 'varying vec2 vPath;' : ''}`)
        .replace('#include <color_vertex>', `#include <color_vertex>
        vColor.rgb = pow(vColor.rgb, vec3(2.2));`)
        .replace('#include <fog_vertex>', `#include <fog_vertex>
        vW = (modelMatrix * vec4(transformed, 1.)).xyz; vN2 = normalize(mat3(modelMatrix) * objectNormal); vAbove = ext.x;
        ${o.path ? 'vPath = ext.yz; vEmber = 0.;' : 'vEmber = ext.y * texelFetch(uState, ivec2(int(ext.z + .5), 0), 0).r;'}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uLight, uGrain, uGlow; uniform vec4 uLightBox; uniform float uDim, uSLen; varying vec3 vW; varying vec3 vN2; varying float vAbove; varying float vEmber; ${o.path ? 'varying vec2 vPath;' : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vN2); vec2 guv = an.y > .6 ? vW.xz : an.x > an.z ? vW.zy : vW.xy; float gr = texture2D(uGrain, guv * .42).r + texture2D(uGrain, guv * .11).r - 1.; diffuseColor.rgb *= 1. + gr * .34;
        ${o.path ? `float edge = smoothstep(.74, .8, abs(vPath.y)); diffuseColor.rgb *= mix(.62, .95, edge); float dash = smoothstep(.10, .06, abs(vPath.y)) * step(.5, fract(vPath.x * .55)); diffuseColor.rgb *= 1. - dash * .3;` : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 pool = texture2D(uLight, (vW.xz + vN2.xz * .8 - uLightBox.xy) * uLightBox.zw).rgb; pool = -log(max(vec3(.004), 1. - pool)); vec3 lamp = pool * exp(-max(0., vAbove - .9) * .34) * (.72 + .28 * vN2.y);
        vec3 ember = vEmber > 0. ? vec3(1., .66, .27) * vEmber : diffuseColor.rgb * -vEmber * 1.5;
        ${o.path ? `vec4 pg = texture2D(uGlow, vec2(vPath.x / uSLen, .5)); float mid = 1. - .55 * abs(vPath.y); ember = vec3(1., .62, .24) * pg.r * .2 * mid + vec3(.98, .84, .38) * pg.g * .8 * mid + vec3(.42, .75, .06) * pg.b * .9 * mid;` : ''}
        totalEmissiveRadiance += ember;`)
        .replace('#include <opaque_fragment>', `outgoingLight = (outgoingLight - totalEmissiveRadiance + diffuseColor.rgb * lamp * .95) * uDim + totalEmissiveRadiance;
        float mx = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (mx > .55) outgoingLight *= (.55 + .4 * (1. - exp(-(mx - .55) * 1.6))) / mx; // bright paper keeps its colour
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'paper' + (o.path ? 1 : 0); return m;
  };
  const geo = d => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(d.pos.slice(), 3)); g.setAttribute('normal', new T.BufferAttribute(d.nor.slice(), 4, true)); g.setAttribute('color', new T.BufferAttribute(d.col.slice(), 4, true)); g.setAttribute('ext', new T.BufferAttribute(d.ext.slice(), 3)); g.computeBoundingSphere(); return g; };
  const mat = paper(), matBack = paper({ fog: false }), matWay = paper({ path: true }); const mesh = (d, m, cast, recv = true) => { const o = new T.Mesh(geo(d), m); o.castShadow = cast; o.receiveShadow = recv; o.matrixAutoUpdate = false; scene.add(o); return o; };
  mesh(city.ground, mat, true); mesh(city.ways, matWay, false); mesh(city.back, matBack, false, false); city.parts.forEach(p => mesh(p, mat, true));

  /* moonlight from the front left, and the blue that fills a night */
  scene.add(new T.HemisphereLight('#9a98dc', '#3d2f63', 1.35)); const moon = new T.DirectionalLight('#c9cbf5', 1.7), cx = -1.5, cz = -43; moon.position.set(cx - 46, 92, cz + 34); moon.target.position.set(cx, 0, cz); moon.castShadow = true;
  const big = Math.min(gl.capabilities.maxTextureSize, Math.min(innerWidth, innerHeight) < 500 ? 2048 : 3072), sc = moon.shadow.camera; moon.shadow.mapSize.set(big, big); sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 20; sc.far = 200; moon.shadow.normalBias = .06; moon.shadow.bias = -.0006; moon.shadow.radius = 2.2; scene.add(moon, moon.target);

  /* beams: added light */
  const glowMat = new T.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec3 ext; attribute vec4 color; uniform sampler2D uState; varying vec3 vC; void main(){ vC = pow(color.rgb, vec3(2.2)) * texelFetch(uState, ivec2(int(ext.z + .5), 0), 0).r; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vC; uniform float uDim; void main(){ gl_FragColor = vec4(vC * uDim, 1.); \n#include <colorspace_fragment>\n }' });
  const beams = mesh(city.beams, glowMat, false, false); beams.renderOrder = 3;
  const sweepMat = new T.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec3 ext; attribute vec4 color; uniform sampler2D uState; varying vec3 vC; varying float vX; void main(){ vX = abs(position.x) / 30.; vC = pow(color.rgb, vec3(2.2)) * (.35 + .65 * texelFetch(uState, ivec2(int(ext.z + .5), 0), 0).r); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vC; varying float vX; uniform float uDim; void main(){ gl_FragColor = vec4(vC * pow(1. - vX, 1.6) * 1.5 * uDim, 1.); \n#include <colorspace_fragment>\n }' });

  /* haze lying between the districts */
  let haze;
  { const p = [], c = [], q = (x0, x1, y, h, z, a) => { const s = [0, .35, .8, 1, .8, .45, .16, 0]; for (let k = 0; k < 7; k++) { const v = [[x0, y + h * k / 7, s[k]], [x1, y + h * k / 7, s[k]], [x1, y + h * (k + 1) / 7, s[k + 1]], [x0, y + h * (k + 1) / 7, s[k + 1]]]; for (const i of [0, 1, 2, 0, 2, 3]) { p.push(v[i][0], v[i][1], z); c.push(v[i][2]); } } };
    L.acts.forEach((A, a) => { const m = (A.x0 + A.x1) / 2, w = (A.x1 - A.x0) / 2, back = Math.min(A.zb, ...L.weeks.filter(W => W.act === a).map(W => W.mark.z - W.mark.d / 2)), next = L.acts[a + 1]; q(m - w - 26, m + w + 26, A.y - 1.4, 8.5, next ? (back + next.zf) / 2 - .4 : back - 4, .5); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('a', new T.Float32BufferAttribute(c, 1));
    const m = haze = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uDim: U.uDim, uC: { value: new T.Color('#5a62b8') }, uK: { value: .42 } }, transparent: true, depthWrite: false, vertexShader: 'attribute float a; varying float vA; varying float vX; void main(){ vA = a; vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vA; varying float vX; uniform vec3 uC; uniform float uK; uniform float uDim; void main(){ float e = smoothstep(50., 18., abs(vX + 1.5)); gl_FragColor = vec4(uC * uDim, vA * e * uK); \n#include <colorspace_fragment>\n }' })); m.renderOrder = 2; m.matrixAutoUpdate = false; scene.add(m); }

  /* lamp glows, sparks and the runner: one batch of billboards */
  const SP = 40, nS = city.N + city.W + 2 + SP, sp = new Float32Array(nS * 4), sc2 = new Float32Array(nS * 4), si = new Float32Array(nS), put = (i, x, y, z, r, c, k, idx) => { sp.set([x, y, z, r], i * 4); sc2.set([c[0], c[1], c[2], k], i * 4); si[i] = idx; };
  const warm = [1, .5, .15], lime = [.55, 1, .1];
  L.ideas.forEach(d => put(d.i, d.x, d.y + 1.3 * (d.side ? .8 : 1), d.z + .2, d.side ? 1.1 : 1.5, warm, .5, d.i)); L.weeks.forEach(w => { const top = w.n === 14; put(city.N + w.n, w.mark.x, w.y + (top ? 9 : w.mark.h * .45), w.mark.z + (top ? .8 : w.mark.d * .5), top ? 7.5 : 0, warm, top ? .8 : 0, city.N + w.n); }); const iNow = city.N + city.W, iMoon = iNow + 1; put(iNow, 0, 0, 0, 0, lime, 0, city.ON); put(iMoon, 17, 5, -117.5, 24, [.7, .6, .8], .06, city.ON);
  const sg = new T.InstancedBufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); const aP = new T.InstancedBufferAttribute(sp, 4), aC = new T.InstancedBufferAttribute(sc2, 4); aP.setUsage(T.DynamicDrawUsage); aC.setUsage(T.DynamicDrawUsage); sg.setAttribute('aP', aP); sg.setAttribute('aC', aC); sg.setAttribute('aI', new T.InstancedBufferAttribute(si, 1)); sg.instanceCount = iMoon + 1;
  const sprites = new T.Mesh(sg, new T.ShaderMaterial({ uniforms: { uState: U.uState, uPx: { value: 1 } }, transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec4 aP, aC; attribute float aI; uniform sampler2D uState; uniform float uPx; varying vec2 vU; varying vec4 vC; void main(){ float s = texelFetch(uState, ivec2(int(aI + .5), 0), 0).r; vU = position.xy; vC = vec4(aC.rgb, aC.a * s); vec4 p = modelViewMatrix * vec4(aP.xyz, 1.); float r = aP.w * (.8 + .25 * s); if (aP.w == 0.) s = 0.; r = max(r, -p.z * uPx * step(.001, r)); p.xy += position.xy * r * step(.004, s); p.z += .35; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float d = length(vU); if (d > 1.) discard; float f = (1. - d) * (1. - d); f = f * .55 + pow(1. - d, 7.) * 1.1; gl_FragColor = vec4(vC.rgb * vC.a * f + vec3(1., .9, .7) * pow(1. - d, 16.) * vC.a * .5, 1.); \n#include <colorspace_fragment>\n }' })); sprites.frustumCulled = false; sprites.renderOrder = 5; scene.add(sprites);

  /* walker, kite, lighthouse beam */
  const mov = {}; for (const k in city.mov) { const m = city.mov[k]; if (!m) continue; const o = new T.Mesh(geo(m.geo), k === 'sweep' ? sweepMat : k === 'kite' ? (() => { const q = paper({ side: T.DoubleSide }); q.customProgramCacheKey = () => 'paperK'; return q; })() : mat); o.position.set(...m.at); if (k === 'sweep') { o.renderOrder = 4; o.frustumCulled = false; } scene.add(o); mov[k] = o; }
  const stops = city.mov.walker?.stops;
  function animate(t) {
    if (mov.sweep) mov.sweep.rotation.y = .6 + Math.sin(t * .22) * .33;
    if (mov.kite) { mov.kite.rotation.z = Math.sin(t * .8) * .06; mov.kite.rotation.y = Math.sin(t * .5 + 1) * .1; }
    if (mov.walker && stops) { const n = stops.length - 1, u = (t * .7 + 3.4) % (n + 3), i = Math.min(n - 1, Math.floor(u)), f = u >= n ? 1 : Math.min(1, (u - i) * 1.6), a = stops[i], b = stops[i + 1], e = f * f * (3 - 2 * f); mov.walker.position.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e + Math.sin(Math.PI * f) * .32, a[2] + (b[2] - a[2]) * e); }
  }

  let W = 1, H = 1, dpr = 1, top = 2, hist = 0, lost = false, last = 0; const base = () => Math.min(devicePixelRatio || 1, opts.maxDpr || 2, top);
  const size = (w, h) => { W = w; H = h; dpr = base(); gl.setPixelRatio(dpr); gl.setSize(w, h, false); };
  const onLost = e => { e.preventDefault(); lost = true; api.onLost?.(); }, onBack = () => { lost = false; gl.shadowMap.needsUpdate = true; api.onBack?.(); }; canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);

  const api = {
    kind: 'webgl', canvas, alive: true, size,
    lights(levels, light, glow) {
      stateTex.image.data.set(levels.subarray(0, stateTex.image.data.length)); stateTex.needsUpdate = true;
      if (!lightTex) { lightTex = new T.DataTexture(light.data, light.w, light.h); lightTex.minFilter = lightTex.magFilter = T.LinearFilter; U.uLight.value = lightTex; U.uLightBox.value.set(light.x0, light.z0, light.px / light.w, light.px / light.h); glowTex = new T.DataTexture(glow, glow.length / 4, 1); glowTex.minFilter = glowTex.magFilter = T.LinearFilter; U.uGlow.value = glowTex; }
      lightTex.needsUpdate = true; glowTex.needsUpdate = true;
    },
    draw(v, F) {
      if (lost) return; const t = performance.now();
      if (F.moving && last) { const d = Math.min(120, t - last); hist = hist * .9 + d * .1; if (hist > 30 && top > 1) { top = Math.max(1, Math.min(top, dpr) - .35); hist = 16; size(W, H); } } last = F.moving ? t : 0; // drop resolution before dropping frames
      cam.position.set(v.ex, v.ey, v.ez); cam.rotation.set(-v.pitch, 0, 0); cam.fov = 2 * Math.atan(H / 2 / v.f) * 180 / Math.PI; cam.aspect = W / H; cam.near = Math.max(1, v.dist - 95); cam.far = v.dist + 330; cam.setViewOffset(W, H, W / 2 - v.cx, H / 2 - v.cy, W, H);
      scene.fog.near = v.dist - 8; scene.fog.far = v.dist + 215; U.uDim.value = F.dim; { const k = Math.max(0, Math.min(1, (v.dist / v.far - .5) / .45)); haze.material.uniforms.uK.value = .5 * k; haze.visible = k > 0; } sprites.material.uniforms.uPx.value = 2.6 / v.f;
      const c = F.current; put(iNow, c ? c.x : 0, c ? c.y + 1.2 : 0, c ? c.z + .3 : 0, c ? 3 : 0, lime, .75, city.ON); let n = iMoon + 1; for (const s of F.sparks.slice(0, SP)) put(n++, s.x, s.y, s.z, s.r, s.lime ? lime : warm, s.k, city.ON); sg.instanceCount = n; aP.needsUpdate = aC.needsUpdate = true; sg.attributes.aI.needsUpdate = true;
      animate(F.t); gl.info.reset(); gl.render(scene, cam);
    },
    stats: () => ({ calls: gl.info.render.calls, tris: gl.info.render.triangles, dpr }),
    destroy() { api.alive = false; canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); [stateTex, grainTex, lightTex, glowTex, black].forEach(x => x?.dispose()); gl.dispose(); gl.forceContextLoss(); canvas.remove(); }
  };
  return api;
}
