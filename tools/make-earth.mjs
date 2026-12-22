/* tools/make-earth.mjs: makes app/world/earth.bin, the real coastlines and real towns under the path.
 *
 * Run it only to change the map. It needs three npm packages, so run it from a scratch folder:
 *   npm i all-the-cities world-atlas topojson-client
 *   node /path/to/repo/tools/make-earth.mjs /path/to/repo/app/world/earth.bin
 *
 * Towns: GeoNames, every place over 1,000 people (CC BY 4.0). Coastlines: Natural Earth 1:50m (public domain).
 * File: Uint32 [towns, rings, points], Uint32 ring lengths, then Int16 [x, z, size] per town and Int16 [x, z] per point.
 * Units are the map's own, times 100. app/world/earth.js reads it.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const need = createRequire(path.join(process.cwd(), 'x.js'));
const towns = need('all-the-cities'), topo = need('topojson-client'), land = need('world-atlas/land-50m.json');

const LON = 125, DEG = .78, merc = (a) => Math.log(Math.tan(Math.PI / 4 + a * Math.PI / 360)) * 180 / Math.PI, Z0 = merc(-28);
const X = (lon) => (lon - LON) / DEG, Z = (lat) => 1 - (merc(lat) - Z0) / DEG, BOX = { x0: -95, x1: 115, z0: -150, z1: 45 };
const S = (v) => Math.max(-32000, Math.min(32000, Math.round(v * 100)));

const T = [];
for (const c of towns) { const [lon, lat] = c.loc.coordinates; if (Math.abs(lat) > 72) continue; const x = X(lon), z = Z(lat); if (x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1) T.push([S(x), S(z), Math.round(Math.log10(Math.max(1000, c.population)) * 100)]); }
T.sort((a, b) => a[2] - b[2]);

const clip = (ring, inside, cut) => { const o = []; for (let i = 0; i < ring.length; i++) { const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], A = inside(a), B = inside(b); if (A !== B) o.push(cut(a, b)); if (B) o.push(b); } return o; };
const at = (k, v) => (a, b) => { const t = (v - a[k]) / (b[k] - a[k]), p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; p[k] = v; return p; };
const thin = (r, d) => { const o = [r[0]]; for (const p of r) { const q = o[o.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > d) o.push(p); } return o; };
const rings = [];
for (const f of topo.feature(land, land.objects.land).features) for (const poly of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) {
  let r = poly[0].map(([lon, lat]) => [X(lon), Z(Math.max(-72, Math.min(78, lat)))]);
  r = clip(r, (p) => p[0] > BOX.x0, at(0, BOX.x0)); r = clip(r, (p) => p[0] < BOX.x1, at(0, BOX.x1)); r = clip(r, (p) => p[1] > BOX.z0, at(1, BOX.z0)); r = clip(r, (p) => p[1] < BOX.z1, at(1, BOX.z1));
  if (r.length < 4) continue; r = thin(r, .12); if (r.length > 3) rings.push(r);
}
const pts = rings.flat(), head = Uint32Array.from([T.length, rings.length, pts.length, ...rings.map((r) => r.length)]);
fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from(head.buffer), Buffer.from(Int16Array.from(T.flat()).buffer), Buffer.from(Int16Array.from(pts.flatMap((p) => [S(p[0]), S(p[1])])).buffer)]));
console.log(`${T.length} towns, ${rings.length} coastlines, ${pts.length} points`);
