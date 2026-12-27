// The camp in the middle of the Dongara loop: dome tents, a big canvas one, and camper trailers folded out for the week.
import { THREE, Builder, rbox, box, cyl, sph, tube } from '../lib.js';
import * as P from './props.js';

const c = P.c, DARK = 0x2b2a2c, METAL = 0xaeb4b8;
/** A flat sheet through some corners, seen from both sides. */
function sheet(pts) { const v = [], t = (a, b, q) => v.push(...a, ...b, ...q, ...a, ...q, ...b); for (let i = 1; i < pts.length - 1; i++) t(pts[0], pts[i], pts[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals(); return g; }
const guy = (b, a, z) => { b.add(tube([a, z], 0.012, 2, 4), c(0xe9e4d2)).add(cyl(0.02, 0.02, 0.22, 5), c(METAL), { p: [z[0], 0.08, z[2]] }); };
const done = b => { const g = new THREE.Group(); g.add(P.mesh(b)); g.children[0].receiveShadow = true; return g; };

/** Two-pole dome with a fly and an open door at the front (-z). */
export function makeDome(fly, body) {
  const b = new Builder(); b.add(new THREE.SphereGeometry(1.35, 20, 8, 0, 6.2832, 0, 1.571), c(body), { s: [1, 0.98, 1.15] }).add(new THREE.SphereGeometry(1.39, 20, 8, 0, 6.2832, 0, 1.12), c(fly), { s: [1, 0.99, 1.16] });
  for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; p.push([Math.cos(a) * 1.0 * s, Math.sin(a) * 1.4 + 0.01, Math.cos(a) * 1.13]); } b.add(tube(p, 0.018, 24, 5), c(DARK)); }
  const d = [[-0.5, 0.03, -1.52], [0.5, 0.03, -1.52], [0.36, 0.72, -1.36], [0, 1.02, -1.16], [-0.36, 0.72, -1.36]]; b.add(sheet(d), c(0x1c1d20)); b.add(sheet([[0.5, 0.03, -1.54], [0.36, 0.72, -1.38], [0.72, 0.5, -1.6], [0.95, 0.03, -1.7]]), c(body)); b.add(box(1.1, 0.02, 0.6), c(0x4a5a4c), { p: [0, 0.015, -1.8] });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) guy(b, [x * 0.86, 0.85, z * 0.98], [x * 1.55, 0.05, z * 1.85]); return done(b);
}
/** Big canvas family tent, hipped roof, door and awning at the front (-z). */
export function makeCanvas(wall, roof) {
  const b = new Builder(), W = 1.75, D = 1.7, h = 1.75, t = 2.5; b.add(box(W * 2, h, D * 2), c(wall), { p: [0, h / 2, 0] }); const e = 0.16, A = [-W - e, h - 0.05, -D - e], B = [W + e, h - 0.05, -D - e], C = [W + e, h - 0.05, D + e], E = [-W - e, h - 0.05, D + e], R0 = [-0.7, t, 0], R1 = [0.7, t, 0];
  for (const f of [[A, B, R1, R0], [B, C, R1], [C, E, R0, R1], [E, A, R0]]) b.add(sheet(f), c(roof)); b.add(box(1.0, 1.6, 0.03), c(0x1c1d20), { p: [0, 0.82, -D - 0.01] }).add(cyl(0.07, 0.07, 1.6, 8), c(wall), { p: [0.56, 0.82, -D - 0.07] }); for (const x of [-1.2, 1.2]) b.add(box(0.7, 0.5, 0.03), c(0x3a4540), { p: [x, 1.15, -D - 0.01] }); for (const s of [-1, 1]) b.add(box(0.03, 0.55, 1.6), c(0x3a4540), { p: [s * (W + 0.005), 1.15, 0] });
  b.add(sheet([[-W, h - 0.02, -D], [W, h - 0.02, -D], [W, 1.95, -D - 1.6], [-W, 1.95, -D - 1.6]]), c(roof)); for (const x of [-W + 0.05, W - 0.05]) { b.add(cyl(0.022, 0.022, 1.95, 6), c(METAL), { p: [x, 0.97, -D - 1.58] }); guy(b, [x, 1.94, -D - 1.58], [x * 1.45, 0.05, -D - 2.3]); }
  for (const x of [-1, 1]) guy(b, [x * W, h - 0.1, D], [x * 2.4, 0.05, D + 0.8]); return done(b);
}
/** Camper trailer, folded out: a box trailer with its lid flipped over, canvas up over both, and an awning down the side (+x). The drawbar points at -z. */
export function makeCamper(paintCol, canvas, trim) {
  const b = new Builder(), k = c(DARK), p = c(paintCol, true), cv = c(canvas), al = c(METAL); b.add(rbox(1.75, 0.62, 2.3, 0.04), p, { p: [0, 0.83, -1.0] }).add(box(1.79, 0.12, 2.34), k, { p: [0, 0.56, -1.0] }).add(box(1.8, 0.05, 2.36), al, { p: [0, 1.15, -1.0] });
  for (const s of [-1, 1]) { b.add(cyl(0.36, 0.36, 0.22, 18), c(0x17171a), { r: [0, 0, 1.571], p: [s * 0.98, 0.36, -0.95] }).add(cyl(0.2, 0.2, 0.24, 10), c(0xd4d7da, true), { r: [0, 0, 1.571], p: [s * 0.98, 0.36, -0.95] }).add(rbox(0.3, 0.06, 1.05, 0.03), k, { p: [s * 0.98, 0.76, -0.95] }).add(box(0.06, 0.08, 1.5), k, { p: [s * 0.36, 0.5, -2.75], r: [0, s * 0.45, 0] }).add(box(0.05, 0.62, 0.05), al, { p: [s * 0.8, 0.28, 0.05] }); }
  b.add(rbox(0.9, 0.4, 0.45, 0.03), al, { p: [0, 0.78, -2.42] }).add(box(0.12, 0.1, 0.3), al, { p: [0, 0.5, -3.45] }).add(cyl(0.05, 0.05, 0.55, 8), al, { p: [0.12, 0.28, -3.2] }).add(cyl(0.12, 0.12, 0.08, 10), k, { p: [0.12, 0.1, -3.2], r: [0, 0, 1.571] }).add(rbox(0.32, 0.45, 0.16, 0.03), c(0x3f6b3a), { p: [-0.7, 0.8, -2.28] });
  b.add(rbox(1.75, 0.16, 2.1, 0.03), p, { p: [0, 1.08, 1.25] }); for (const s of [-1, 1]) b.add(box(0.05, 1.0, 0.05), al, { p: [s * 0.8, 0.5, 2.2] }); // the lid, flipped over to hold up the bed
  // canvas over the lot: straight sides, and a ridge along it
  const x = 0.95, z0 = -2.1, z1 = 2.35, y0 = 1.12, y1 = 1.95, y2 = 2.55; for (const s of [-1, 1]) b.add(sheet([[s * x, y0, z0], [s * x, y0, z1], [s * x, y1, z1 - 0.12], [s * x, y1, z0 + 0.12]]), cv).add(sheet([[s * (x + 0.08), y1 - 0.02, z0], [s * (x + 0.08), y1 - 0.02, z1], [0, y2, z1 - 0.15], [0, y2, z0 + 0.15]]), c(trim)).add(box(0.02, 0.45, 1.3), c(0x39423f), { p: [s * (x + 0.012), 1.55, 1.2] });
  for (const [z, q] of [[z0, 1], [z1, -1]]) b.add(sheet([[-x, y0, z], [x, y0, z], [x, y1, z + q * 0.12], [0, y2, z + q * 0.15], [-x, y1, z + q * 0.12]]), cv).add(box(0.9, 0.42, 0.02), c(0x39423f), { p: [0, 1.6, z + q * 0.03] });
  b.add(sheet([[x + 0.05, 1.98, z0 + 0.1], [x + 0.05, 1.98, z1 - 0.1], [x + 2.2, 1.85, z1 - 0.1], [x + 2.2, 1.85, z0 + 0.1]]), c(trim)); for (const z of [z0 + 0.12, 0.12, z1 - 0.12]) b.add(cyl(0.022, 0.022, 1.86, 6), al, { p: [x + 2.18, 0.93, z] }); for (const z of [z0 + 0.12, z1 - 0.12]) guy(b, [x + 2.18, 1.85, z], [x + 2.9, 0.05, z * 1.12]);
  b.add(box(2.1, 0.02, 4.1), c(0x6b7f79), { p: [x + 1.1, 0.02, 0.12] }).add(rbox(0.6, 0.05, 1.2, 0.02), c(0xc8a878), { p: [x + 0.7, 0.72, -1.2] }).add(rbox(0.42, 0.14, 0.3, 0.03), c(0x2f6fb0), { p: [x + 0.7, 0.82, -1.4] }); for (const [i, j] of [[-0.24, -0.5], [0.24, -0.5], [-0.24, 0.5], [0.24, 0.5]]) b.add(cyl(0.015, 0.015, 0.7, 5), al, { p: [x + 0.7 + i, 0.36, -1.2 + j] });
  for (let i = 0; i < 3; i++) b.add(box(0.5, 0.05, 0.22), al, { p: [x + 0.12 + i * 0.16, 0.95 - i * 0.3, 0.95] }); return done(b);
}
/** Ring of stones with a small fire going, and logs to sit on. */
export function makeFire() { const b = new Builder(); for (let i = 0; i < 10; i++) { const a = i * 0.628; b.add(sph(0.16, 6, 5), c(i % 2 ? 0x8f8a80 : 0x79746b), { p: [Math.cos(a) * 0.55, 0.09, Math.sin(a) * 0.55], s: [1.1, 0.8, 1] }); } b.add(cyl(0.5, 0.5, 0.04, 14), c(0x2a2422), { p: [0, 0.03, 0] }); for (let i = 0; i < 4; i++) b.add(cyl(0.05, 0.06, 0.8, 7), c(0x5a3c26), { p: [0, 0.16, 0], r: [1.35, i * 0.8, 0] }); b.add(new THREE.ConeGeometry(0.2, 0.55, 7), c(0xf08a24), { p: [0.03, 0.38, 0] }).add(new THREE.ConeGeometry(0.11, 0.34, 6), c(0xf6d04a), { p: [-0.03, 0.33, 0.08] }); return done(b); }
/** Rope between two poles with the beach towels out. */
export function makeLine() { const b = new Builder(); for (const x of [-1.6, 1.6]) b.add(cyl(0.03, 0.035, 1.9, 6), c(0x8a6a48), { p: [x, 0.95, 0] }); b.add(tube([[-1.6, 1.8, 0], [0, 1.68, 0], [1.6, 1.8, 0]], 0.012, 10, 4), c(0xe9e4d2)); [[-0.95, 0x2f8f9a], [-0.1, 0xe4574f], [0.85, 0xf2c81f]].forEach(([x, k], i) => b.add(box(0.68, 0.95 - i * 0.1, 0.03), c(k), { p: [x, 1.22 + i * 0.04, 0] }).add(box(0.68, 0.12, 0.034), c(0xf7f3e6), { p: [x, 1.05, 0] })); return done(b); }
