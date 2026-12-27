// Everything that isn't the hero rig: wildlife, traffic, blokes, bush and roadside furniture.
import { THREE, Builder, grid, rbox, box, cyl, sph, tube, limb, extrude, roundPoly, rectPts, lerp, std, tex, rr, vmat, rng, xf, paint, M } from '../lib.js';

const col = {}; export const c = (hex, gloss = false) => col[hex + gloss] ||= std(hex, gloss ? 0.3 : 0.85);
export const vgloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.15 });
export const mesh = (b, mat = vmat) => { const m = new THREE.Mesh(b.bake(), mat); m.castShadow = true; return m; };
const once = f => { let v; return () => v ||= f(); };
const signCache = {};
export function signMat(text, bg, fg, w = 512, h = 128, font = '700 84px "Barlow Condensed"') {
  return signCache[text + bg + w + h] ||= new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; rr(g, 7, 7, w - 14, h - 14, 14); g.stroke();
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = text.split('\n'); L.forEach((t, i) => g.fillText(t, w / 2, h * (i + 0.5) / L.length * 0.9 + h * 0.06, w - 36)); }) });
}

// ---------------- wildlife ----------------
const rooParts = once(() => {
  const fur = c(0xa4683f), pale = c(0xd9b48c), dk = c(0x4a2d1e), b = new Builder();
  b.add(limb([[0, 0.72, 0.30], [0, 0.80, 0.12], [0, 1.02, -0.10], [0, 1.28, -0.20], [0, 1.46, -0.27]], [0.17, 0.25, 0.21, 0.12, 0.075], 12), fur);
  b.add(limb([[0, 0.74, 0.12], [0, 0.93, -0.16], [0, 1.16, -0.265]], [0.15, 0.155, 0.06], 10), pale);
  b.add(sph(0.095, 12, 10), fur, { p: [0, 1.53, -0.31], s: [0.85, 1, 1.1] }).add(limb([[0, 1.52, -0.34], [0, 1.485, -0.46], [0, 1.47, -0.52]], [0.07, 0.05, 0.036], 8), fur).add(sph(0.027, 8, 6), dk, { p: [0, 1.482, -0.55] });
  for (const e of [-1, 1]) { b.add(limb([[e * 0.045, 1.59, -0.29], [e * 0.085, 1.72, -0.28], [e * 0.10, 1.83, -0.27]], [0.03, 0.042, 0.008], 7), fur).add(limb([[e * 0.052, 1.62, -0.305], [e * 0.088, 1.72, -0.31], [e * 0.098, 1.78, -0.29]], [0.014, 0.024, 0.006], 6), pale);
    b.add(sph(0.017, 8, 6), dk, { p: [e * 0.068, 1.55, -0.37] });
    b.add(limb([[e * 0.12, 1.24, -0.22], [e * 0.16, 1.08, -0.31], [e * 0.10, 1.05, -0.43]], [0.045, 0.034, 0.024], 7), fur).add(sph(0.032, 7, 5), dk, { p: [e * 0.095, 1.045, -0.46] }); }
  const legs = new Builder(); // pivot at the hip
  for (const e of [-1, 1]) legs.add(limb([[e * 0.15, 0.03, 0.02], [e * 0.20, -0.14, -0.14], [e * 0.19, -0.30, -0.12]], [0.15, 0.13, 0.065], 9), fur).add(limb([[e * 0.19, -0.29, -0.13], [e * 0.18, -0.50, 0.16], [e * 0.18, -0.66, 0.13]], [0.06, 0.042, 0.035], 7), fur).add(limb([[e * 0.18, -0.68, 0.15], [e * 0.18, -0.70, -0.08], [e * 0.18, -0.71, -0.26]], [0.035, 0.036, 0.018], 7), dk);
  const tail = new Builder().add(limb([[0, 0, 0], [0, -0.24, 0.26], [0, -0.47, 0.60], [0, -0.52, 1.0]], [0.13, 0.09, 0.055, 0.022], 9), fur);
  return [b.bake(), legs.bake(), tail.bake()];
});
export function makeRoo(scale = 1) {
  const [B, L, T] = rooParts(), g = new THREE.Group(), i = new THREE.Group(); g.add(i);
  const m = q => { const o = new THREE.Mesh(q, vmat); o.castShadow = true; return o; };
  const body = m(B), legs = m(L), tail = m(T); legs.position.set(0, 0.72, 0.18); tail.position.set(0, 0.72, 0.32); i.add(body, legs, tail); i.scale.setScalar(scale);
  g.tick = (t, moving = true) => { // t in hop cycles
    if (!moving) { i.position.y = 0; body.rotation.x = 0; legs.rotation.x = 0; tail.rotation.x = 0; body.rotation.y = Math.sin(t * 2) * 0.12; return; }
    const p = (t % 1 + 1) % 1, a = Math.sin(p * Math.PI);
    i.position.y = a * 0.85 * scale; body.rotation.x = -0.42 + 0.22 * Math.cos(p * 6.283); body.position.set(0, 0.10, 0.28); legs.rotation.x = lerp(0.75, -0.75, p) * -1 + 0.15; tail.rotation.x = 0.35 - a * 0.7; };
  return g;
}
export function makeEmu() {
  const f = emuParts(), g = new THREE.Group(), body = new THREE.Mesh(f[0], vmat); body.castShadow = true; g.add(body);
  const legs = [-1, 1].map(e => { const l = new THREE.Mesh(f[1], vmat); l.castShadow = true; l.position.set(e * 0.13, 0.95, 0.02); g.add(l); return l; });
  g.tick = t => { const a = Math.sin(t * 6.283); legs[0].rotation.x = a * 0.75; legs[1].rotation.x = -a * 0.75; body.position.y = Math.abs(a) * 0.07; body.rotation.z = a * 0.05; };
  return g;
}
const emuParts = once(() => {
  const fe = c(0x7a5f49), dk = c(0x2a221d), bl = c(0x5f8aa0), b = new Builder(), r = rng(4);
  b.add(sph(0.4, 16, 12), fe, { p: [0, 1.14, 0.06], s: [0.82, 0.8, 1.25] });
  for (let i = 0; i < 70; i++) { const a = r() * 6.28, z = r() * 2 - 1, k = Math.sqrt(1 - z * z); const p = [Math.cos(a) * k * 0.31, 1.14 + Math.sin(a) * k * 0.3, 0.1 + z * 0.46]; b.add(new THREE.ConeGeometry(0.05, 0.28, 4), r() > 0.5 ? fe : dk, { p: [p[0], p[1] - 0.05, p[2] + 0.06], r: [2.35, 0, p[0] * 0.9] }); }
  b.add(limb([[0, 1.24, -0.34], [0, 1.52, -0.48], [0, 1.82, -0.46]], [0.12, 0.06, 0.045], 9), bl).add(limb([[0, 1.22, -0.32], [0, 1.42, -0.46]], [0.14, 0.08], 9), dk);
  b.add(sph(0.068, 10, 8), dk, { p: [0, 1.88, -0.48], s: [0.9, 0.95, 1.15] }).add(new THREE.ConeGeometry(0.034, 0.14, 6), dk, { p: [0, 1.865, -0.59], r: [-1.57, 0, 0], s: [1.2, 1, 0.6] });
  for (const e of [-1, 1]) b.add(sph(0.019, 8, 6), c(0xe59a2e), { p: [e * 0.052, 1.9, -0.51] }).add(sph(0.01, 6, 5), c(0x000000), { p: [e * 0.068, 1.9, -0.515] });
  for (let i = 0; i < 8; i++) b.add(new THREE.ConeGeometry(0.009, 0.10, 3), dk, { p: [(r() - 0.5) * 0.07, 1.97, -0.46 + r() * 0.05], r: [r() - 0.3, 0, r() - 0.5] });
  const L = new Builder().add(limb([[0, 0.05, 0], [0, -0.2, -0.03], [0, -0.42, 0.05]], [0.12, 0.09, 0.035], 8), fe).add(limb([[0, -0.42, 0.05], [0, -0.9, -0.02]], [0.028, 0.022], 6), c(0x6e6254));
  for (const a of [-0.45, 0, 0.45]) L.add(limb([[0, -0.92, -0.02], [Math.sin(a) * 0.17, -0.935, -0.02 - Math.cos(a) * 0.18]], [0.021, 0.012], 5), c(0x6e6254));
  return [b.bake(), L.bake()];
});
export function makeCow() {
  const b = new Builder(), w = c(0xf0e6d6), br = c(0x8a4528), k = c(0x2a1c16);
  b.add(limb([[0, 1.12, 0.85], [0, 1.15, 0.3], [0, 1.10, -0.35], [0, 1.2, -0.8]], [0.32, 0.38, 0.37, 0.25], 12), br).add(sph(0.3, 10, 8), w, { p: [0.17, 1.2, 0.2], s: [0.85, 0.7, 1.1] }).add(limb([[0, 1.28, -0.8], [0, 1.45, -1.12], [0, 1.28, -1.42]], [0.2, 0.155, 0.10], 10), w).add(sph(0.095, 8, 6), c(0xd79a86), { p: [0, 1.25, -1.47] });
  for (const e of [-1, 1]) { b.add(sph(0.022, 6, 5), k, { p: [e * 0.125, 1.44, -1.2] }).add(sph(0.09, 8, 6), br, { p: [e * 0.22, 1.47, -1.06], s: [1.4, 0.5, 0.6] }).add(limb([[e * 0.1, 1.56, -1.05], [e * 0.22, 1.68, -1.07], [e * 0.20, 1.79, -1.09]], [0.03, 0.022, 0.006], 6), c(0xe8dcc0));
    for (const z of [-0.6, 0.72]) b.add(limb([[e * 0.2, 0.95, z], [e * 0.2, 0.5, z + 0.03], [e * 0.2, 0.08, z]], [0.12, 0.065, 0.055], 8), z < 0 ? w : br).add(cyl(0.06, 0.07, 0.09, 8), k, { p: [e * 0.2, 0.045, z] }); }
  b.add(limb([[0, 1.25, 1.14], [0, 0.9, 1.22], [0, 0.55, 1.2]], [0.03, 0.02, 0.045], 6), br);
  const g = new THREE.Group(), m = mesh(b); g.add(m); g.tick = t => { m.position.y = Math.abs(Math.sin(t * 5)) * 0.03; m.rotation.z = Math.sin(t * 5) * 0.03; }; return g;
}
export function makeBobtail() { // shingleback lizard, crossing at its own pace
  const b = new Builder(), s = c(0x4b3527), y = c(0xb59a63);
  b.add(limb([[0, 0.07, -0.26], [0, 0.10, -0.08], [0, 0.10, 0.14], [0, 0.07, 0.3], [0, 0.05, 0.4]], [0.055, 0.095, 0.1, 0.07, 0.04], 10), s).add(sph(0.075, 9, 7), s, { p: [0, 0.085, -0.31], s: [1.15, 0.7, 1.1] });
  for (let i = 0; i < 5; i++) b.add(new THREE.TorusGeometry(0.093 - Math.abs(i - 2) * 0.008, 0.012, 5, 12), y, { p: [0, 0.095, -0.12 + i * 0.09] });
  for (let i = 0; i < 40; i++) b.add(new THREE.ConeGeometry(0.02, 0.03, 4), i % 3 ? s : y, { p: [Math.sin(i * 2.4) * 0.07, 0.175 - Math.abs(Math.sin(i * 2.4)) * 0.03, -0.14 + (i / 40) * 0.44], r: [0.8, 0, 0] });
  for (const e of [-1, 1]) for (const z of [-0.14, 0.22]) b.add(limb([[e * 0.07, 0.07, z], [e * 0.15, 0.02, z - 0.03]], [0.026, 0.02], 6), s);
  b.add(rbox(0.035, 0.008, 0.10, 0.003), c(0x3b5fc4), { p: [0, 0.055, -0.41], r: [0.2, 0, 0] }); // blue tongue out
  const g = new THREE.Group(), m = mesh(b); m.scale.setScalar(2.3); g.add(m); g.tick = t => { m.rotation.y = Math.sin(t * 7) * 0.14; }; return g;
}
const galahGeo = once(() => { const b = new Builder(), p = c(0xe0708a), g = c(0xa9adb8), w = c(0xf3cdd2);
  b.add(limb([[0, 0, -0.16], [0, 0, 0], [0, 0, 0.18]], [0.055, 0.085, 0.03], 8), p).add(sph(0.06, 8, 6), p, { p: [0, 0.045, -0.2] }).add(sph(0.05, 7, 5), w, { p: [0, 0.085, -0.19] }).add(new THREE.ConeGeometry(0.024, 0.05, 5), w, { p: [0, 0.03, -0.265], r: [-1.9, 0, 0] }).add(box(0.09, 0.012, 0.18), g, { p: [0, 0, 0.27] });
  const wg = new Builder().add(extrude(roundPoly([[0, -0.1], [0.24, -0.1], [0.46, 0.03], [0.24, 0.11], [0, 0.1]], 0.04), 0.012), g, { r: [Math.PI / 2, 0, 0] }); return [b.bake(), wg.bake()]; });
export function makeGalah() { const [B, W] = galahGeo(), g = new THREE.Group(); g.add(new THREE.Mesh(B, vmat)); const ws = [-1, 1].map(e => { const m = new THREE.Mesh(W, vmat2()); m.scale.x = e; m.position.x = e * 0.04; g.add(m); return m; }); g.scale.setScalar(1.6);
  g.tick = t => { const a = Math.sin(t * 6.283) * 0.8; ws[0].rotation.z = -a; ws[1].rotation.z = a; }; return g; }
const vmat2 = once(() => { const m = vmat.clone(); m.side = THREE.DoubleSide; return m; });

// ---------------- traffic ----------------
function wheels(b, list, r, w, rim = 0xc9ccd0) { for (const [x, z] of list) b.add(cyl(r, r, w, 18), c(0x17171a), { r: [0, 0, 1.571], p: [x, r, z] }).add(cyl(r * 0.56, r * 0.56, w + 0.02, 12), c(rim, true), { r: [0, 0, 1.571], p: [x, r, z] }).add(cyl(r * 0.2, r * 0.2, w + 0.06, 8), c(0x55585c), { r: [0, 0, 1.571], p: [x, r, z] }); }
export const ROADTRAIN_LEN = 36;
export function makeRoadTrain(colr = 0xb3221c) {
  const b = new Builder(), P = c(colr, true), ch = c(0xd4d8dc, true), k = c(0x1a1b1e), gl = c(0x18222b, true), W = c(0xe9e7e0), yl = c(0xf0c22b);
  const z0 = -ROADTRAIN_LEN / 2; const at = z => z0 + z;
  // prime mover
  b.add(rbox(1.9, 1.25, 2.0, 0.14, 3), P, { p: [0, 1.5, at(1.75)] }).add(rbox(2.35, 0.5, 2.0, 0.2, 3), P, { p: [0, 1.05, at(1.65)] });
  b.add(rbox(1.35, 1.15, 0.08, 0.05), ch, { p: [0, 1.45, at(0.72)] }); for (let i = -7; i <= 7; i++) b.add(box(0.03, 1.02, 0.03), k, { p: [i * 0.083, 1.45, at(0.67)] });
  b.add(rbox(2.4, 1.75, 1.5, 0.12, 3), P, { p: [0, 2.2, at(3.4)] }).add(rbox(2.4, 2.45, 1.9, 0.14, 3), P, { p: [0, 2.4, at(5.0)] }).add(rbox(2.2, 0.8, 1.9, 0.3, 3), P, { p: [0, 3.55, at(4.9)], r: [-0.18, 0, 0] });
  for (const e of [-1, 1]) b.add(rbox(1.02, 0.68, 0.06, 0.05), gl, { p: [e * 0.54, 2.62, at(2.65)], r: [-0.12, e * -0.06, 0] }).add(rbox(0.04, 0.62, 0.85, 0.05), gl, { p: [e * 1.2, 2.6, at(3.35)] })
    .add(cyl(0.085, 0.085, 2.6, 12), ch, { p: [e * 1.22, 2.7, at(4.3)] }).add(cyl(0.12, 0.12, 1.3, 12), ch, { p: [e * 1.22, 1.9, at(4.3)] }).add(cyl(0.32, 0.32, 1.5, 16), ch, { r: [1.571, 0, 0], p: [e * 1.02, 0.85, at(4.7)] })
    .add(rbox(0.22, 0.42, 0.14, 0.04), ch, { p: [e * 1.5, 2.6, at(2.75)] }).add(cyl(0.12, 0.12, 0.1, 14), c(0xfff6d8), { r: [1.571, 0, 0], p: [e * 0.92, 1.25, at(0.68)] });
  // bull bar, spotties, visor, rack lights
  b.add(rbox(2.4, 0.42, 0.14, 0.05), ch, { p: [0, 0.62, at(0.35)] }); for (const y of [0.95, 1.25, 1.55, 1.8]) b.add(cyl(0.045, 0.045, 2.2 - (y > 1.7 ? 0.5 : 0), 8), ch, { r: [0, 0, 1.571], p: [0, y, at(0.38)] }); for (const x of [-1.05, -0.62, 0.62, 1.05]) b.add(cyl(0.05, 0.05, 1.2, 8), ch, { p: [x, 1.2, at(0.38)] });
  for (const x of [-0.8, -0.3, 0.3, 0.8]) b.add(cyl(0.15, 0.13, 0.12, 14), c(0xfffbe6), { r: [1.571, 0, 0], p: [x, 1.98, at(0.45)] });
  b.add(rbox(2.3, 0.22, 0.4, 0.05), ch, { p: [0, 3.08, at(2.65)], r: [0.3, 0, 0] }); for (let i = -2; i <= 2; i++) b.add(rbox(0.16, 0.07, 0.08, 0.02), c(0xff9d2e), { p: [i * 0.42, 3.98, at(4.05)] });
  b.add(box(0.9, 0.25, 7), k, { p: [0, 0.85, at(4.5)] }); wheels(b, [[-1.05, at(1.6)], [1.05, at(1.6)]], 0.52, 0.32); wheels(b, [-1, 1].flatMap(e => [at(6.6), at(7.95)].map(z => [e * 0.98, z])), 0.52, 0.6);
  // two curtain-sided trailers with a dolly
  const tr = (a, len, side, stripe) => { const m = a + len / 2; b.add(rbox(2.5, 2.75, len, 0.05), side, { p: [0, 2.65, at(m)] }).add(box(2.52, 0.34, len - 0.1), stripe, { p: [0, 1.75, at(m)] }).add(box(2.53, 0.12, len), c(0x9aa0a4), { p: [0, 1.24, at(m)] }).add(box(2.53, 0.1, len), c(0x9aa0a4), { p: [0, 4.02, at(m)] });
    for (let z = 1.2; z < len; z += 1.2) b.both(box(0.02, 2.2, 0.05), c(0x7d8286), { p: [1.255, 2.9, at(a + z)] }); b.add(box(1.0, 0.25, len), k, { p: [0, 1.05, at(m)] });
    wheels(b, [-1, 1].flatMap(e => [len - 1.2, len - 2.45, len - 3.7].map(z => [e * 0.96, at(a + z)])), 0.52, 0.58);
    b.both(box(0.6, 0.6, 0.03), k, { p: [0.95, 0.75, at(a + len - 0.4)] }).both(rbox(0.45, 0.14, 0.04, 0.02), c(0xd81e14), { p: [0.9, 1.12, at(a + len + 0.02)] }); };
  tr(6.0, 13.6, W, P); tr(21.8, 14.0, W, P); wheels(b, [-1, 1].flatMap(e => [at(23.0), at(24.3)].map(z => [e * 0.96, z])), 0.52, 0.58); b.add(box(0.2, 0.2, 2.5), k, { p: [0, 0.95, at(21)] });
  const g = new THREE.Group(); g.add(mesh(b, vgloss)); const sm = signMat('ROAD TRAIN', '#f2c81f', '#111');
  const s1 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), sm); s1.position.set(0, 0.62, at(0.27)); s1.rotation.y = Math.PI; const s2 = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.5), sm); s2.position.set(0, 1.85, at(35.84)); g.add(s1, s2);
  const lg = signMat('DAZZA\'S\nHAULAGE', '#e9e7e0', '#a81d18', 512, 220, '100px "Spicy Rice"'); for (const e of [-1, 1]) for (const z of [12.8, 28.8]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.7), lg); p.position.set(e * 1.275, 3.0, at(z)); p.rotation.y = e * Math.PI / 2; g.add(p); }
  g.dims = { w: 2.55, l: ROADTRAIN_LEN }; return g;
}
/** Generic lofted car: silhouettes for wagon, sedan, dual-cab. */
export function makeCar(kind = 'wagon', colr = 0xf0f0ee) {
  const b = new Builder(), P = c(colr, true), gl = c(0x18222b, true), k = c(0x1a1b1e); const L = kind === 'sedan' ? 4.7 : 4.95, tall = kind === 'sedan' ? 1.42 : 1.82, bl = kind === 'sedan' ? 0.92 : 1.12;
  const low = roundPoly([[0, 0.35], [0, bl - 0.22], [0.12, bl - 0.1], [1.25, bl], [L - 0.05, bl + 0.02], [L, 0.4]], [0.08, 0.1, 0.1, 0.1, 0.12, 0.08], 4);
  b.add(extrude(low, 1.68, { bevel: 0.07, seg: 3 }), P, { r: [0, -Math.PI / 2, 0], p: [0.84, 0, -L / 2] });
  const end = kind === 'ute' ? 3.35 : kind === 'sedan' ? 4.1 : L - 0.12, top = roundPoly([[1.2, bl - 0.05], [2.0, tall], [end - (kind === 'sedan' ? 0.9 : 0.22), tall], [end, bl - 0.05]], [0.05, 0.22, 0.2, 0.05], 5);
  b.add(extrude(top, 1.34, { bevel: 0.08, seg: 3 }), P, { r: [0, -Math.PI / 2, 0], p: [0.67, 0, -L / 2] });
  const win = roundPoly([[1.45, bl + 0.03], [2.04, tall - 0.1], [end - (kind === 'sedan' ? 0.88 : 0.27), tall - 0.1], [end - 0.12, bl + 0.03]], 0.05, 3); b.add(extrude(win, 1.52), gl, { r: [0, -Math.PI / 2, 0], p: [0.76, 0, -L / 2] });
  const sc = (z0, y0, z1, y1, o) => { const a = Math.atan2(z1 - z0, y1 - y0), h = Math.hypot(z1 - z0, y1 - y0); b.add(rbox(1.3, h * 0.84, 0.03, 0.02), gl, { r: [a, 0, 0], p: [0, (y0 + y1) / 2, (z0 + z1) / 2 - L / 2 + o] }); };
  sc(1.2, bl, 2.0, tall, -0.085); sc(end, bl, end - (kind === 'sedan' ? 0.9 : 0.22), tall, 0.085);
  if (kind === 'ute') b.add(box(1.5, 0.1, 1.4), k, { p: [0, bl + 0.03, L / 2 - 0.82] });
  for (const e of [-1, 1]) { b.add(rbox(0.36, 0.15, 0.1, 0.04), c(0xfff9e8), { p: [e * 0.62, bl - 0.24, -L / 2 - 0.03] }).add(rbox(0.16, 0.34, 0.08, 0.03), c(0xc9170f), { p: [e * 0.78, bl - 0.2, L / 2 + 0.02] }).add(rbox(0.2, 0.14, 0.1, 0.03), P, { p: [e * 1.0, bl + 0.12, -L / 2 + 1.55] }); }
  b.add(rbox(1.1, 0.26, 0.08, 0.04), k, { p: [0, 0.62, -L / 2 - 0.05] }).add(rbox(1.75, 0.16, 0.16, 0.05), k, { p: [0, 0.42, -L / 2 - 0.02] }).add(rbox(1.75, 0.16, 0.16, 0.05), k, { p: [0, 0.45, L / 2] });
  for (const z of [0.92, L - 1.0]) b.add(cyl(0.44, 0.44, 1.78, 18), k, { r: [0, 0, 1.571], p: [0, 0.42, z - L / 2] }); wheels(b, [-1, 1].flatMap(e => [0.92, L - 1.0].map(z => [e * 0.80, z - L / 2])), 0.37, 0.24);
  const g = new THREE.Group(); g.add(mesh(b, vgloss)); g.dims = { w: 1.9, l: L }; return g;
}
export function makeModernVan(stripe = 0x8b9096) { // big white box on wheels
  const b = new Builder(), w = c(0xf2f2ef, true), k = c(0x1a1b1e), gl = c(0x18222b, true), L = 6.2;
  b.add(extrude(roundPoly([[0.1, 0.62], [0, 1.4], [0.45, 2.95], [L - 0.1, 2.95], [L, 0.62]], [0.05, 0.2, 0.18, 0.12, 0.05], 4), 2.3, { bevel: 0.04 }), w, { r: [0, -Math.PI / 2, 0], p: [1.15, 0, -L / 2] });
  b.add(box(2.40, 0.42, L - 0.3), k, { p: [0, 0.88, 0.05] }).add(box(2.402, 0.09, L - 0.8), c(stripe), { p: [0, 1.35, 0.2] }).add(box(2.402, 0.05, L - 0.8), k, { p: [0, 1.5, 0.2] });
  for (const e of [-1, 1]) { for (const z of [-1.7, 1.7]) b.add(rbox(0.04, 0.55, 1.1, 0.05), gl, { p: [e * 1.2, 2.15, z] }); b.add(rbox(0.12, 0.5, 0.05, 0.02), c(0xc9170f), { p: [e * 1.02, 1.3, L / 2 + 0.04] }).add(rbox(0.06, 0.05, L * 0.75, 0.02), k, { p: [e * 1.22, 2.9, 0] }); }
  b.add(rbox(0.03, 1.95, 0.68, 0.05), c(0xdcdcd8), { p: [-1.2, 1.75, 0.2] }).add(rbox(1.5, 0.6, 0.04, 0.05), gl, { p: [0, 2.1, L / 2 + 0.04] }).add(cyl(0.36, 0.36, 0.2, 18), k, { r: [1.571, 0, 0], p: [0, 1.1, L / 2 + 0.14] }).add(rbox(0.5, 0.14, 0.6, 0.04), c(0xcfd2d4), { p: [0, 3.02, 0.5] });
  b.add(box(0.12, 0.12, 1.4), k, { p: [0, 0.55, -L / 2 - 0.6] }).add(box(1.6, 0.12, L - 0.6), k, { p: [0, 0.58, 0] }); wheels(b, [-1, 1].flatMap(e => [0.05, 0.95].map(z => [e * 1.0, z])), 0.38, 0.24);
  const g = new THREE.Group(); g.add(mesh(b, vgloss)); g.dims = { w: 2.4, l: L }; return g;
}
export function makeTourer() { const g = new THREE.Group(), a = makeCar('wagon', 0xd9d4c6), v = makeModernVan(); a.position.z = -4.6; v.position.z = 2.4; g.add(a, v); g.dims = { w: 2.4, l: 14 }; return g; }

// ---------------- people ----------------
/** Tanya directs the hitching, at volume. Kerry thinks it's all marvellous. */
export const LADIES = {
  tanya: { seated: false, drink: false, hat: 'ponytail', hair: 0x6a4128, shirt: 0xe4576b, shorts: 0x4a6a96, slim: true },
  kerry: { seated: false, drink: false, hat: 'curls', hair: 0xdedad2, shirt: 0x7a5fa8, dress: 0x7a5fa8, shorts: 0x7a5fa8, skin: 0xe2b094, belly: 0.02, glasses: true, feet: 'crocs' },
};
/** Plain colours baked into one mesh, printed cloth kept as its own. */
const part = b => { const cloth = new Builder(), rest = new Builder(); for (const [m, l] of b.parts) (m.map ? cloth : rest).parts.set(m, l); if (!cloth.parts.size) return mesh(b); const g = cloth.build(); if (rest.parts.size) g.add(mesh(rest)); return g; };
export function makeBloke({ shirt = 0x2c4f86, shorts = 0x4c5240, hat = 'cap', hatCol = 0x33553a, beard = 0, skin = 0xd99b77, seated = true, belly = 0.1, drink = true, chair = 0x2f6a4d, hoodie = false, feet = 'thongs', hair = 0x6b4a32, dress = 0, glasses = false, slim = false, bare = false, robe = 0, bow = 0xe4576b, walk = false, custom = null } = {}) {
  let b = new Builder(); const g = new THREE.Group(), S = c(skin), T = bare ? S : c(shirt), Q = c(shorts), k = c(0x1a1b1e); const y = seated ? 0.52 : 0.92;
  if (slim) { // fitted tee tucked into high-waisted shorts
    const turn = (pts, m) => b.add(new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, h]) => new THREE.Vector2(r, y + h))).getPoints(28).map(q => (q.x = Math.max(0, q.x), q)), 28), m, { s: [1, 1, 0.74] });
    turn([[0.119, 0.08], [0.121, 0.15], [0.141, 0.26], [0.151, 0.34], [0.14, 0.40], [0.09, 0.44], [0.045, 0.462]], T); turn([[0.02, -0.036], [0.10, -0.03], [0.142, 0.0], [0.147, 0.03], [0.134, 0.08], [0.122, 0.118]], Q); turn([[0.126, 0.088], [0.129, 0.103], [0.125, 0.12]], c(0x7a4a2c)); b.add(rbox(0.035, 0.03, 0.012, 0.004), c(0xd9b75a, true), { p: [0, y + 0.104, -0.097] }).add(cyl(0.042, 0.05, 0.16, 16), S, { p: [0, y + 0.50, 0] }); for (const e of [-1, 1]) b.add(sph(0.056, 14, 10), T, { p: [e * 0.142, y + 0.378, 0], s: [1.1, 0.95, 1] });
  } else b.add(limb([[0, y, 0.04], [0, y + 0.2, 0.0 - belly * 0.4], [0, y + 0.42, 0.0]], [0.17, 0.18 + belly * 0.55, 0.165], 14), T).add(sph(0.18, 12, 8), Q, { p: [0, y - 0.02, 0.03], s: [1.05, 0.7, 1] }).add(limb([[0, y + 0.42, 0], [0, y + 0.56, 0]], [0.065, 0.06], 8), S);
  if (!slim) b.add(limb([[-0.19, y + 0.40, 0], [0, y + 0.45, 0], [0.19, y + 0.40, 0]], [0.075, 0.09, 0.075], 9), T);
  if (bare) { // shirt off: a gut over the waistband, chest, nipples and a belly button
    b.add(sph(0.2, 20, 14), S, { p: [0, y + 0.15, -0.065], s: [1.13, 0.94, 1.04] }).add(sph(0.012, 8, 6), c(0x8f5a42), { p: [0, y + 0.13, -0.272], s: [1, 1.2, 0.5] }).add(new THREE.TorusGeometry(0.185, 0.022, 8, 24), Q, { p: [0, y + 0.02, 0.01], r: [1.45, 0, 0] });
    for (const e of [-1, 1]) b.add(sph(0.095, 14, 10), S, { p: [e * 0.085, y + 0.34, -0.1], s: [1, 0.78, 0.75] }).add(sph(0.014, 8, 6), c(0xa8604c), { p: [e * 0.095, y + 0.33, -0.171], s: [1, 1, 0.5] }); }
  if (hoodie) b.add(new THREE.TorusGeometry(0.105, 0.045, 8, 14), T, { r: [1.75, 0, 0], p: [0, y + 0.46, 0.03] }).add(rbox(0.2, 0.11, 0.05, 0.03), T, { p: [0, y + 0.1, -0.2] });
  const legs = []; for (const e of [-1, 1]) { // walk: hips and knees that bend, for people you see walking up close
    const up = walk ? new Builder() : b, lo = walk ? new Builder() : b; if (walk) legs.push({ e, up, lo });
    if (slim) { const X = e * 0.078; up.add(cyl(0.079, 0.082, 0.25, 20, true), Q, { p: [X, y - 0.115, 0], s: [1, 1, 1.38] }).add(sph(0.079, 20, 12), Q, { p: [X, y + 0.01, 0], s: [1, 0.7, 1.38] }).add(cyl(0.083, 0.0835, 0.014, 20, true), c(0x7d9cc4), { p: [X, y - 0.234, 0], s: [1, 1, 1.38] }); if (walk) { up.add(limb([[X * 1.04, y - 0.14, 0], [X * 1.07, 0.62, -0.005], [X * 1.08, 0.47, -0.01]], [0.071, 0.056, 0.047], 14), S); lo.add(limb([[X * 1.08, 0.48, -0.01], [X * 1.1, 0.3, 0.012], [X * 1.1, 0.08, 0.01]], [0.047, 0.052, 0.029], 14), S); } else b.add(limb([[X * 1.04, y - 0.14, 0], [X * 1.08, 0.5, -0.01], [X * 1.08, 0.44, -0.01], [X * 1.1, 0.3, 0.012], [X * 1.1, 0.08, 0.01]], [0.071, 0.05, 0.047, 0.052, 0.029], 14), S); lo.add(limb([[X * 1.1, 0.045, 0.04], [X * 1.15, 0.04, -0.12]], [0.034, 0.032], 9), S).add(rbox(0.078, 0.02, 0.23, 0.008), c(0xf3ead8), { p: [X * 1.13, 0.012, -0.045] }).add(tube([[X * 1.13 - 0.036, 0.03, -0.02], [X * 1.13, 0.078, -0.075], [X * 1.13 + 0.036, 0.03, -0.02]], 0.006, 8, 5), c(0xe4576b)); continue; }
    const leg = seated ? [[e * 0.10, y - 0.02, 0], [e * 0.14, y + 0.0, -0.40], [e * 0.15, 0.08, -0.46]] : [[e * 0.10, y, 0.02], [e * 0.11, 0.48, -0.02], [e * 0.12, 0.08, 0.02]]; const K = leg[1], A = leg[2], long = hoodie;
    up.add(limb([leg[0], [lerp(leg[0][0], K[0], 0.6), lerp(leg[0][1], K[1], 0.6), lerp(leg[0][2], K[2], 0.6)], K], [0.095, 0.088, 0.075], 9), Q); lo.add(limb([K, [lerp(K[0], A[0], 0.5), lerp(K[1], A[1], 0.5), lerp(K[2], A[2], 0.5) + 0.02], A], long ? [0.08, 0.075, 0.055] : [0.06, 0.062, 0.04], 8), long ? Q : S);
    if (feet === 'crocs') lo.add(limb([[A[0], 0.05, A[2] + 0.07], [A[0], 0.06, A[2] - 0.05], [A[0], 0.05, A[2] - 0.17]], [0.055, 0.062, 0.058], 8), c(0x4b5364)); else lo.add(limb([[A[0], 0.05, A[2] + 0.04], [A[0], 0.045, A[2] - 0.14]], [0.045, 0.04], 7), S).add(rbox(0.1, 0.022, 0.28, 0.01), k, { p: [A[0], 0.012, A[2] - 0.06] }); }
  if (dress) { const D = c(dress); b.add(cyl(0.165, 0.29, 0.58, 18, true), D, { p: [0, y - 0.18, 0] }).add(cyl(0.29, 0.29, 0.03, 18), c(0xf3ead8), { p: [0, y - 0.47, 0] }); for (let i = 0; i < 34; i++) { const a = i * 2.4, v = Math.abs(Math.sin(i * 12.9) * 437.58) % 1, up = i % 3 === 0, r = up ? 0.193 : lerp(0.17, 0.292, v); b.add(sph(0.017, 6, 5), c([0xf3ead8, 0xf0b63c, 0xe8708a][i % 3]), { p: [Math.cos(a) * r, up ? y + 0.12 + v * 0.22 : y + 0.10 - v * 0.55, Math.sin(a) * r] }); } }
  if (robe) { // dressing gown: past the knees, tied at the waist, shawl collar
    const D = c(robe), t = c(new THREE.Color(robe).multiplyScalar(0.7).getHex()); b.add(cyl(0.2 + belly * 0.35, 0.265, 0.66, 18, true), D, { p: [0, y - 0.22, 0] }).add(cyl(0.268, 0.268, 0.03, 18), t, { p: [0, y - 0.54, 0] }).add(new THREE.TorusGeometry(0.195 + belly * 0.38, 0.02, 6, 20), t, { r: [1.571, 0, 0], p: [0, y + 0.08, 0] }); for (const e of [-1, 1]) b.add(tube([[e * 0.02, y + 0.1, -0.2 - belly * 0.4], [e * 0.07, y + 0.3, -0.18 - belly * 0.2], [e * 0.1, y + 0.45, -0.04]], 0.024, 6, 5), t).add(tube([[e * 0.02, y + 0.07, -0.21 - belly * 0.4], [e * 0.05, y - 0.14, -0.25 - belly * 0.3]], 0.011, 4, 5), t); }
  if (seated) { const C = c(chair), F = c(0x33363a); b.add(rbox(0.6, 0.035, 0.52, 0.01), C, { p: [0, y - 0.15, 0.02] }).add(rbox(0.58, 0.6, 0.035, 0.012), C, { p: [0, y + 0.18, 0.27], r: [0.18, 0, 0] }); for (const e of [-1, 1]) b.add(tube([[e * 0.3, 0.02, -0.24], [e * 0.31, y - 0.12, 0.24]], 0.013, 2, 5), F).add(tube([[e * 0.3, 0.02, 0.28], [e * 0.31, y - 0.12, -0.24]], 0.013, 2, 5), F).add(tube([[e * 0.31, y - 0.12, 0.24], [e * 0.3, y + 0.48, 0.34]], 0.013, 2, 5), F).add(rbox(0.055, 0.025, 0.46, 0.01), C, { p: [e * 0.33, y + 0.07, 0.02] }).add(tube([[e * 0.32, y - 0.14, -0.22], [e * 0.33, y + 0.06, -0.2]], 0.013, 2, 5), F); }
  if (custom) { b = new Builder(); custom.body(b, y); } g.add(part(b));
  if (walk) g.legs = legs.map(({ e, up, lo }) => { const hip = new THREE.Group(), knee = new THREE.Group(), x = e * 0.1, u = part(up), l = part(lo); hip.position.set(x, y, 0); u.position.set(-x, -y, 0); knee.position.set(0, 0.48 - y, 0); l.position.set(-x, -0.48, 0); knee.add(l); hip.add(u, knee); g.add(hip); hip.knee = knee; return hip; });
  // head turns to follow the action
  let h = new Builder(); const H = new THREE.Group(); H.position.set(0, y + 0.56, 0);
  h.add(sph(0.115, 16, 12), S, { p: [0, 0.10, 0], s: [0.9, 1.14, 1] }).add(sph(0.022, 8, 6), S, { p: [0, 0.095, -0.12], s: [1, 1.1, 1.2] });
  for (const e of [-1, 1]) h.add(sph(0.026, 8, 6), S, { p: [e * 0.104, 0.10, 0.005], s: [0.5, 1.2, 1] }).add(sph(0.0215, 9, 7), c(0xffffff), { p: [e * 0.042, 0.128, -0.096] }).add(sph(0.011, 7, 6), k, { p: [e * 0.041, 0.127, -0.114] }).add(rbox(0.05, 0.011, 0.02, 0.004), c(beard || hair), { p: [e * 0.042, slim ? 0.174 : 0.163, -0.107], r: [0, 0, e * (slim ? -0.2 : -0.12)] });
  if (beard) h.add(sph(0.105, 14, 10), c(beard), { p: [0, 0.035, -0.022], s: [0.92, 0.95, 1.0] }).add(rbox(0.09, 0.022, 0.03, 0.01), c(beard), { p: [0, 0.068, -0.115] }).add(rbox(0.05, 0.012, 0.02, 0.005), c(0x9c4a40), { p: [0, 0.045, -0.123] }); else h.add(rbox(0.055, 0.012, 0.02, 0.005), c(0x9c4a40), { p: [0, 0.045, -0.104] });
  const HC = c(hatCol);
  if (hat === 'cap') h.add(new THREE.SphereGeometry(0.122, 16, 8, 0, 6.283, 0, 1.45), HC, { p: [0, 0.135, 0.004], s: [0.95, 1, 1.03] }).add(rbox(0.16, 0.014, 0.12, 0.006), HC, { p: [0, 0.158, -0.15], r: [0.12, 0, 0] });
  else if (hat === 'akubra') h.add(cyl(0.21, 0.215, 0.012, 24), HC, { p: [0, 0.165, 0], s: [0.95, 1, 1.12] }).add(cyl(0.085, 0.112, 0.12, 18), HC, { p: [0, 0.225, 0], s: [0.95, 1, 1.12] }).add(cyl(0.114, 0.115, 0.022, 18), k, { p: [0, 0.182, 0], s: [0.95, 1, 1.12] });
  else if (hat === 'bucket') h.add(cyl(0.105, 0.165, 0.10, 18, true), HC, { p: [0, 0.155, 0] }).add(cyl(0.098, 0.108, 0.07, 18), HC, { p: [0, 0.225, 0] });
  else if (hat === 'ponytail') { for (const e of [-1, 1]) h.add(limb([[e * 0.045, 0.205, -0.072], [e * 0.09, 0.16, -0.062], [e * 0.103, 0.06, -0.035]], [0.012, 0.018, 0.006], 8), c(hair)).add(tube([[e * 0.022, 0.142, -0.108], [e * 0.044, 0.152, -0.112], [e * 0.066, 0.146, -0.1]], 0.0042, 6, 5), k); h.add(sph(0.121, 16, 10), c(hair), { p: [0, 0.128, 0.026], s: [0.95, 1.06, 0.98] }).add(sph(0.034, 8, 6), c(bow), { p: [0, 0.18, 0.145] }).add(limb([[0, 0.18, 0.15], [0, 0.13, 0.23], [0, -0.02, 0.24], [0, -0.13, 0.2]], [0.035, 0.052, 0.045, 0.012], 8), c(hair)); }
  else if (hat === 'bob') { h.add(sph(0.123, 16, 10), c(hair), { p: [0, 0.126, 0.024], s: [0.98, 1.05, 0.98] }).add(new THREE.TorusGeometry(0.118, 0.011, 6, 20, Math.PI), c(bow), { p: [0, 0.135, 0.0] }); for (const e of [-1, 1]) h.add(limb([[e * 0.095, 0.15, 0.01], [e * 0.112, 0.05, 0.02], [e * 0.1, -0.05, 0.02]], [0.035, 0.04, 0.02], 7), c(hair)); h.add(limb([[0, 0.12, 0.09], [0, 0.02, 0.1], [0, -0.06, 0.08]], [0.08, 0.085, 0.04], 8), c(hair)); }
  else if (hat === 'curls') for (let i = 0; i < 46; i++) { const u = (i + 0.5) / 46, a = i * 2.4, t = u * 1.95, z = Math.sin(a) * Math.sin(t); if (z < -0.45 && t > 0.95) continue; h.add(sph(0.036, 7, 6), c(i % 3 ? hair : 0xf6f4ef), { p: [Math.cos(a) * Math.sin(t) * 0.112, 0.115 + Math.cos(t) * 0.122, 0.012 + z * 0.108] }); }
  else h.add(sph(0.118, 12, 8), c(0xb9b2a8), { p: [0, 0.125, 0.02], s: [0.92, 1.02, 0.98] });
  if (glasses) for (const e of [-1, 1]) h.add(new THREE.TorusGeometry(0.031, 0.005, 6, 16), c(0x8c2f55), { p: [e * 0.042, 0.126, -0.121] }).add(tube([[e * 0.072, 0.13, -0.118], [e * 0.105, 0.125, 0]], 0.004, 2, 4), c(0x8c2f55));
  if (glasses) h.add(new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), c(0x9c4a40), { r: [Math.PI, 0, 0], p: [0, 0.056, -0.108] });
  const yell = hat === 'ponytail' ? new THREE.Mesh(sph(0.03, 10, 8).scale(1, 1.15, 0.5), new THREE.MeshStandardMaterial({ color: 0x5a1420, roughness: 0.8 })) : null; if (yell) { yell.position.set(0, 0.043, -0.108); H.add(yell); }
  if (custom) { h = new Builder(); custom.head(h); } H.add(part(h)); g.add(H); g.head = H;
  const arms = [-1, 1].map(e => { const a = new Builder(), G = new THREE.Group(); G.position.set(e * (slim ? 0.165 : 0.215), y + 0.39, 0); const sl = hoodie; if (custom) { custom.arm(a, e); G.add(part(a)); g.add(G); return G; }
    if (walk) { // hanging loose at the side, with an elbow
      const k = slim ? 0.86 : 1.1, F = new THREE.Group(), f = new Builder(); a.add(limb([[0, 0, 0], [e * 0.022, -0.07, 0], [e * 0.03, -0.14, 0]], [0.055 * k, 0.052 * k, 0.047 * k], 12), T).add(limb([[e * 0.024, -0.1, 0], [e * 0.034, -0.2, 0], [e * 0.036, -0.27, 0]], [0.037 * k, 0.035 * k, 0.031 * k], 10), S); F.position.set(e * 0.036, -0.265, 0); f.add(limb([[0, 0.01, 0], [0, -0.11, -0.004], [0, -0.215, -0.01]], [0.032 * k, 0.03 * k, 0.021 * k], 10), S).add(sph(0.033, 10, 8), S, { p: [0, -0.262, -0.014], s: [0.62, 1.3, 0.9] }); F.add(mesh(f)); G.add(mesh(a), F); G.elbow = F; F.rotation.x = 0.25; g.add(G); return G; }
    if (slim) { a.add(limb([[0, 0, 0], [e * 0.03, -0.07, 0], [e * 0.042, -0.125, -0.01]], [0.05, 0.05, 0.047], 12), T).add(limb([[e * 0.02, -0.03, 0], [e * 0.04, -0.13, -0.012], [e * 0.055, -0.24, -0.03], [e * 0.02, -0.265, -0.15], [e * -0.01, -0.25, -0.27]], [0.03, 0.036, 0.032, 0.029, 0.021], 12), S).add(sph(0.032, 10, 8), S, { p: [e * -0.012, -0.25, -0.295], s: [0.85, 0.8, 1.2] }); G.add(mesh(a)); g.add(G); return G; }
    a.add(limb([[0, 0, 0], [e * 0.045, -0.13, -0.01], [e * 0.055, -0.24, -0.03]], [0.066, 0.058, 0.05], 8), T).add(limb([[e * 0.055, -0.23, -0.03], [e * 0.02, -0.27, -0.16], [e * -0.02, -0.25, -0.28]], sl ? [0.052, 0.05, 0.045] : [0.043, 0.04, 0.03], 8), sl ? T : S).add(sph(0.042, 8, 7), S, { p: [e * -0.02, -0.25, -0.31] });
    if (e > 0 && drink) a.add(cyl(0.036, 0.036, 0.10, 12), c(0x1f7a4a), { p: [-0.02, -0.215, -0.335] }).add(cyl(0.03, 0.033, 0.045, 12), c(0xd9b13b, true), { p: [-0.02, -0.145, -0.335] });
    G.add(mesh(a)); g.add(G); return G; });
  g.arms = arms;
  /** A step of walking or running, after pose(). q: how far through the stride (radians), k: 0 standing to 1 striding, run: 0 to 1. */
  g.stride = (q, k, run = 0, free = true) => { if (!g.legs) return; g.legs.forEach((h, i) => { const a = q + i * Math.PI, s = Math.sin(a); h.rotation.x = k * (s * lerp(0.42, 0.75, run) + run * 0.18); h.knee.rotation.x = -k * (0.12 + Math.max(0, Math.cos(a)) * lerp(0.65, 1.5, run)); }); g.children[0].rotation.x = 0;
    if (free) arms.forEach((A, i) => { A.rotation.set(-k * Math.sin(q + i * Math.PI) * lerp(0.4, 0.85, run) + Math.sin(q * 0.1 + i) * 0.03 * (1 - k), 0, (i ? 1 : -1) * 0.07); A.elbow.rotation.x = lerp(0.18, lerp(0.35, 1.45, run), k); }); else arms.forEach(A => { A.elbow.rotation.x = 0.3; }); };
  g.pose = (mode, t) => { const [L, R] = arms; const s = Math.sin(t * 9); if (yell) yell.visible = mode === 'panic' || mode === 'point' || (mode === 'signal' && Math.sin(t * 8) > -0.3);
    if (mode === 'panic' || mode === 'admire' || mode === 'clap') { // screaming with both arms going; hands clasped; polite applause
      if (mode === 'panic') { L.rotation.set(2.1 + Math.sin(t * 13) * 0.4, 0, -0.35); R.rotation.set(2.1 - Math.sin(t * 13) * 0.4, 0, 0.35); H.rotation.set(0.16, 0, Math.sin(t * 17) * 0.09); }
      else { const k = mode === 'clap' ? 0.42 + Math.abs(Math.sin(t * 10)) * 0.24 : 0.62; L.rotation.set(0.4, -k, 0); R.rotation.set(0.4, k, 0); H.rotation.set(0.02, 0, Math.sin(t * 1.3) * 0.14); } return; }
    if (mode === 'signal') { // directions nobody could follow: a new move every half second or so, and the arms never agree
      const n = Math.floor(t / 0.62 + Math.sin(t * 0.7) * 0.6), k = Math.abs(Math.sin(n * 12.9898) * 43758.5) % 1, f = Math.sin(t * 12), w = t * 9, M = [
        [[1.5, 0, -1.35], [2.9, 0, 0.2 + f * 0.3]], // that way! no, up!
        [[0.2, 0, -1.5], [1.45 + f * 0.35, 0, 1.45]], // both ways at once
        [[1.6 + Math.sin(w), 0, -0.5 + Math.cos(w) * 0.6], [1.6 - Math.sin(w), 0, 0.5 + Math.cos(w) * 0.6]], // winding two different handles
        [[1.5, -0.5 + f * 0.5, 0], [1.5, 0.5 + f * 0.5, 0]], // washing a window
        [[1.6 + f * 0.8, 0, -0.1], [0.1, 0, 1.5]], // come back, but also over there
        [[1.5, 0, 0], [1.5 + f * 0.1, 0, 1.5]], // stop, and turn
        [[2.9, 0.0, -0.5 + f * 0.4], [2.9, 0, 0.5 + f * 0.4]], // landing a plane
        [[1.2, -1.0, 0], [1.2 + f * 0.3, 1.0, 0]], // crossed over
      ][Math.floor(k * 8)]; const ease = (A, v) => A.rotation.set(A.rotation.x + (v[0] - A.rotation.x) * 0.3, A.rotation.y + (v[1] - A.rotation.y) * 0.3, A.rotation.z + (v[2] - A.rotation.z) * 0.3); ease(L, M[0]); ease(R, M[1]); H.rotation.set(0.05, 0, Math.sin(t * 7) * 0.12); return; }
    H.rotation.z = 0; L.rotation.y = R.rotation.y = 0;
    if (mode === 'cheer') { L.rotation.x = R.rotation.x = 2.3 + s * 0.2; H.rotation.x = 0.15; } else if (mode === 'laugh') { L.rotation.x = 0.1; R.rotation.x = 0.1 + s * 0.08; H.rotation.x = 0.3 + s * 0.09; } else if (mode === 'facepalm') { L.rotation.x = 1.75; H.rotation.x = -0.35; R.rotation.x = 0; } else if (mode === 'point') { L.rotation.x = 1.25; L.rotation.z = -0.25; H.rotation.x = 0; }
    else if (custom?.idle) custom.idle(t, arms, H); else { L.rotation.set(0, 0, 0); R.rotation.x = Math.max(0, Math.sin(t * 0.5 + g.id)) ** 12 * 1.35; H.rotation.x = R.rotation.x * 0.15; } };
  return g;
}

// ---------------- bush ---------------- (each returns baked geometry for instancing)
const blob = (b, x, y, z, r, mat, seed, sq = 0.75) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, q = rng(seed * 977 + 3), k = new Map(); for (let i = 0; i < p.count; i++) { const id = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!k.has(id)) k.set(id, 0.75 + q() * 0.5); const s = k.get(id); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * sq, p.getZ(i) * s); } g.computeVertexNormals(); b.add(g, mat, { p: [x, y, z] }); };
export const bush = {
  gum: once(() => { const b = new Builder(), t = c(0xcdbda6), r = rng(2), G = [0x8c9c58, 0x9dab62, 0x7a8c50].map(q => c(q));
    b.add(limb([[0, -0.4, 0], [0.12, 1.6, 0], [-0.05, 3.2, 0.1], [0.3, 4.8, 0]], [0.24, 0.17, 0.13, 0.07], 7), t).add(limb([[0.02, 2.4, 0], [-0.9, 3.7, 0.3], [-1.5, 4.8, 0.4]], [0.1, 0.07, 0.04], 6), t).add(limb([[0.0, 3.0, 0], [0.9, 4.0, -0.5], [1.4, 5.0, -0.8]], [0.09, 0.06, 0.03], 6), t);
    [[0.3, 5.3, 0, 1.25], [-1.5, 5.1, 0.4, 1.0], [1.4, 5.2, -0.8, 1.05], [-0.5, 5.9, -0.4, 1.0], [0.6, 4.6, 0.9, 0.75], [-0.9, 4.3, -0.5, 0.7]].forEach((p, i) => blob(b, ...p, G[i % 3], i + 1, 0.62)); return b.bake(); }),
  salmon: once(() => { const b = new Builder(), t = c(0xc98f72), G = [0x728a4c, 0x83994f].map(q => c(q)); b.add(limb([[0, -0.4, 0], [0.05, 3, 0], [0.2, 6.5, 0.1]], [0.2, 0.15, 0.06], 7), t).add(limb([[0.05, 4, 0], [1, 5.8, 0.4], [1.5, 6.8, 0.6]], [0.09, 0.05, 0.03], 6), t).add(limb([[0.05, 4.4, 0], [-1, 6, -0.3], [-1.4, 7, -0.4]], [0.09, 0.05, 0.03], 6), t); [[1.5, 7.1, 0.6, 1.1], [-1.4, 7.3, -0.4, 1.15], [0.2, 7.5, 0.1, 1.2]].forEach((p, i) => blob(b, ...p, G[i % 2], i + 20, 0.5)); return b.bake(); }),
  scrub: once(() => { const b = new Builder(), G = [0x7f8d57, 0x9a9b62, 0x6d8156].map(q => c(q)); [[0, 0.35, 0, 0.75], [0.75, 0.3, 0.3, 0.55], [-0.6, 0.25, -0.35, 0.6], [0.2, 0.22, -0.8, 0.45]].forEach((p, i) => blob(b, ...p, G[i % 3], i + 40, 0.72)); return b.bake(); }),
  wattle: once(() => { const b = new Builder(); [[0, 0.7, 0, 0.8], [0.6, 0.5, 0.2, 0.55], [-0.5, 0.6, -0.3, 0.6]].forEach((p, i) => blob(b, ...p, c([0x8a9c55, 0xe8b830, 0xe3b93a][i]), i + 50, 0.85)); return b.bake(); }),
  balga: once(() => { const b = new Builder(), L = [0x6f8246, 0x59703c].map(q => c(q)); b.add(cyl(0.17, 0.22, 1.3, 8), c(0x2a211c), { p: [0, 0.55, 0] }).add(cyl(0.03, 0.045, 1.7, 5), c(0x5b4630), { p: [0.04, 2.3, 0], r: [0, 0, 0.05] }).add(cyl(0.05, 0.06, 0.9, 6), c(0x8c7a50), { p: [0, 2.9, 0], r: [0, 0, 0.05] });
    for (let i = 0; i < 34; i++) { const a = i * 2.4, e = 0.15 + (i / 34) * 1.75; b.add(new THREE.ConeGeometry(0.045, 1.0, 3), L[i % 2], { p: [Math.cos(a) * Math.sin(e) * 0.48, 1.25 + Math.cos(e) * 0.5, Math.sin(a) * Math.sin(e) * 0.48], r: [0, -a, -e], }); } return b.bake(); }),
  spinifex: once(() => { const b = new Builder(), r = rng(9), G = [0xb7a45c, 0xa39850, 0xc4b36d].map(q => c(q)); for (let i = 0; i < 16; i++) { const a = r() * 6.28, e = r() * 0.95; b.add(new THREE.ConeGeometry(0.05, 0.7, 3), G[i % 3], { p: [Math.cos(a) * Math.sin(e) * 0.28, Math.cos(e) * 0.28, Math.sin(a) * Math.sin(e) * 0.28], r: [0, -a, -e] }); } return b.bake(); }),
  pinnacle: once(() => { const b = new Builder(), g = limb([[0, -0.4, 0], [0.05, 0.8, 0], [-0.04, 1.7, 0.05], [0.08, 2.5, 0]], [0.52, 0.44, 0.34, 0.14], 7, 9), p = g.attributes.position, r = rng(5); for (let i = 0; i < p.count; i++) { const k = 0.86 + r() * 0.28; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); b.add(g, c(0xd8b36a)); return b.bake(); }),
  leaning: once(() => { const b = new Builder(), t = c(0xa79a86), G = [0x788d56, 0x8a9b5d].map(q => c(q)); b.add(limb([[0, -0.3, 0], [0.4, 0.9, 0], [1.7, 1.35, 0], [3.6, 1.2, 0.1], [5.0, 1.3, 0]], [0.32, 0.3, 0.22, 0.14, 0.06], 8), t); [[2.8, 1.8, 0.2, 0.95], [4.0, 1.75, -0.2, 1.05], [5.1, 1.7, 0.1, 0.95], [3.6, 2.2, 0.5, 0.75]].forEach((p, i) => blob(b, ...p, G[i % 2], i + 70, 0.55)); return b.bake(); }),
  norfolk: once(() => { const b = new Builder(), G = [0x3f7a4c, 0x4d8855].map(q => c(q)); b.add(cyl(0.09, 0.26, 10, 7), c(0x6b5442), { p: [0, 5, 0] }); for (let i = 0; i < 9; i++) b.add(new THREE.ConeGeometry(2.4 - i * 0.25, 0.75, 9), G[i % 2], { p: [0, 1.9 + i * 0.95, 0] }); return b.bake(); }),
  canola: once(() => { const b = new Builder(), r = rng(3); for (let i = 0; i < 12; i++) b.add(new THREE.ConeGeometry(0.22, 0.75, 4), c(i % 3 ? 0xe8c81e : 0x7f9a35), { p: [(r() - 0.5) * 2.2, 0.3, (r() - 0.5) * 2.2], r: [0, r() * 3, 0] }); return b.bake(); }),
  dune: once(() => { const b = new Builder(); b.add(sph(1, 18, 8), c(0xf4ecd6), { s: [15, 5, 24], p: [0, -0.8, 0] }); return b.bake(); }),
  redrock: once(() => { const b = new Builder(); [[0, 0.8, 0, 1.6], [1.3, 0.4, 0.6, 1.1], [-1.1, 0.4, -0.5, 1.1]].forEach((p, i) => blob(b, ...p, c([0xa3492b, 0xb65c36, 0x8c3c26][i]), i + 90, 0.8)); return b.bake(); }),
};

// ---------------- roadside furniture ----------------
const post = (b, x, h) => b.add(cyl(0.04, 0.04, h, 6), c(0x9aa0a4), { p: [x, h / 2, 0] });
export function makeSign(text, { bg = '#0c6b3d', fg = '#fff', w = 3.4, h = 1.3, y = 1.5 } = {}) {
  const g = new THREE.Group(), b = new Builder(); post(b, -w * 0.32, y + h); post(b, w * 0.32, y + h); const out = w < 1.5 ? 0.13 : 0; b.add(rbox(w, h, 0.05, 0.02), c(0x8b9094), { p: [0, y + h / 2, out - 0.05] }); g.add(mesh(b));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.985, h * 0.97), signMat(text, bg, fg, 512, Math.round(512 * h / w), `700 ${Math.round(512 * h / w / text.split('\n').length * 0.64)}px "Barlow Condensed"`)); m.position.set(0, y + h / 2, out - 0.018); g.add(m); return g;
}
const wild = {};
export function makeWarnSign(kind) { // yellow diamond with a drawn animal
  const mat = wild[kind] ||= new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.4, roughness: 0.6, map: tex(256, 256, (g, w) => { g.translate(w / 2, w / 2); g.rotate(Math.PI / 4); g.fillStyle = '#f6c417'; rr(g, -86, -86, 172, 172, 14); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 6; rr(g, -78, -78, 156, 156, 10); g.stroke(); g.rotate(-Math.PI / 4); g.fillStyle = '#111'; g.strokeStyle = '#111'; g.lineCap = 'round'; g.lineJoin = 'round';
    const L = (p, lw) => { g.lineWidth = lw; g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(...p[i], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); g.lineTo(...p[p.length - 1]); g.stroke(); };
    if (kind === 'roo') { L([[26, 8], [10, -14], [-18, -26], [-26, -38]], 24); L([[-26, -38], [-34, -48], [-46, -44]], 13); L([[-24, -46], [-20, -60], [-18, -66]], 6); L([[28, 8], [52, 14], [66, 44]], 11); L([[22, 12], [2, 22], [22, 34], [30, 52], [6, 54]], 10); L([[-12, -20], [-24, -10], [-34, -14]], 7); }
    else if (kind === 'emu') { L([[-6, -4], [16, -12], [36, 8]], 38); L([[-16, -8], [-30, -26], [-24, -58]], 9); L([[-24, -60], [-34, -60], [-42, -56]], 9); L([[8, 14], [2, 34], [10, 58], [-4, 58]], 6); L([[20, 14], [30, 34], [24, 58], [38, 58]], 6); }
    else { g.textAlign = 'center'; g.font = '700 46px "Barlow Condensed"'; kind.split('|').forEach((t, i, a) => g.fillText(t, 0, 16 + (i - (a.length - 1) / 2) * 42)); } }) });
  const g = new THREE.Group(), b = new Builder(); post(b, 0, 2.4); g.add(mesh(b)); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), mat); m.position.set(0, 2.1, 0.05); g.add(m); return g;
}
/** Shop at the back, one pump island at z = 10.5, room for a van under the canopy on the +z side. */
export function makeServo(name = 'SHAZ\'S PIES & FUEL') {
  const b = new Builder(), w = c(0xf2ead6), rd = c(0xc3341f), k = c(0x1a1b1e), gl = c(0x1c2a33, true), con = c(0xb9b5aa); b.add(box(16, 3.6, 8), w, { p: [0, 1.8, 0] }).add(box(16.6, 0.5, 8.6), rd, { p: [0, 3.8, 0] }).add(box(7, 2, 0.1), gl, { p: [-3, 1.8, 4.02] }).add(box(1.5, 2.3, 0.1), gl, { p: [3.5, 1.2, 4.02] });
  b.add(box(13, 0.3, 11), c(0xe9e5da), { p: [0, 4.75, 10.3] }); for (const z of [4.8, 15.8]) b.add(box(13.1, 0.6, 0.1), rd, { p: [0, 4.8, z] }); for (const x of [-6.5, 6.5]) b.add(box(0.1, 0.6, 11), rd, { p: [x, 4.8, 10.3] });
  b.add(box(9.5, 0.16, 1.1), con, { p: [0, 0.08, 10.5] }); for (const x of [-4, 4]) b.add(cyl(0.13, 0.13, 4.7, 10), w, { p: [x, 2.35, 10.5] });
  for (const x of [-2, 1.6]) { b.add(rbox(0.85, 1.75, 0.55, 0.05), rd, { p: [x, 1.0, 10.5] }).add(box(0.68, 0.42, 0.57), k, { p: [x, 1.5, 10.5] }).add(box(0.6, 0.2, 0.585), c(0xd7f0c8), { p: [x, 1.55, 10.5] }); for (const e of [-1, 1]) b.add(tube([[x + e * 0.44, 1.25, 10.62], [x + e * 0.66, 0.75, 10.68], [x + e * 0.56, 0.35, 10.66], [x + e * 0.47, 0.95, 10.64]], 0.022, 14, 5), k).add(rbox(0.07, 0.24, 0.1, 0.02), c(e > 0 ? 0x3d8f3a : 0xe0b020), { p: [x + e * 0.47, 1.1, 10.64] }); }
  b.add(rbox(0.6, 1.8, 0.4, 0.05), c(0xeef2f4), { p: [3.1, 1.05, 10.5] }).add(box(0.44, 0.5, 0.42), c(0x2aa7b8), { p: [3.1, 1.45, 10.5] }); // fast charger
  b.add(rbox(1.1, 1.9, 0.8, 0.04), c(0xdfe9ef), { p: [5.6, 0.95, 4.6] }).add(box(0.9, 0.4, 0.82), c(0x2b62a8), { p: [5.6, 1.5, 4.61] }); // ice freezer
  for (let i = 0; i < 5; i++) b.add(cyl(0.15, 0.15, 0.5, 10), c(0x6f8f9a), { p: [6.6 + (i % 3) * 0.33, 0.25 + Math.floor(i / 3) * 0.5, 4.4] });
  b.add(cyl(1.7, 1.25, 1.1, 22), c(0xc98a45), { p: [4, 5.1, 0] }).add(cyl(1.85, 1.75, 0.25, 22), c(0xdba356), { p: [4, 5.75, 0] }).add(sph(1.5, 18, 8), c(0xb5201a), { p: [4, 5.85, 0], s: [0.75, 0.22, 0.75] }); // the big pie
  const g = new THREE.Group(); g.add(mesh(b)); for (const [x, y, z, r, wd] of [[0, 4.8, 15.87, 0, 9], [6.57, 4.8, 10.3, Math.PI / 2, 9], [-6.57, 4.8, 10.3, -Math.PI / 2, 9]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(wd, 0.95), signMat(name, '#c3341f', '#ffe9b8', 1024, 108, '78px "Spicy Rice"')); s.position.set(x, y, z); s.rotation.y = r; g.add(s); } return g;
}
export function makePriceBoard(price) { const g = makeSign(`PETROL  ${(price * 100 - 0.1).toFixed(1)}\nPIES  HOT`, { w: 2.6, h: 1.9, y: 2.2, bg: '#1d1f22', fg: '#ffd35a' }); return g; }
export function makeHouse(colr = 0xd9d2c2, roof = 0x7a3b2e) { const b = new Builder(); b.add(box(9, 2.7, 7), c(colr), { p: [0, 1.35, 0] }).add(new THREE.ConeGeometry(7.4, 2, 4), c(roof), { r: [0, Math.PI / 4, 0], p: [0, 3.6, 0], s: [1, 1, 0.82] }); for (const x of [-2.6, 2.6]) b.add(box(1.6, 1.1, 0.1), c(0x24323c, true), { p: [x, 1.6, 3.52] }); b.add(box(0.95, 2, 0.1), c(0x4d6a62), { p: [0, 1, 3.52] }).add(cyl(1, 1, 2, 14), c(0x6d8b7c), { p: [5.8, 1, -1] }); const g = new THREE.Group(); g.add(mesh(b)); return g; }
export function makeLighthouse() { const b = new Builder(); for (let i = 0; i < 7; i++) b.add(cyl(1.9 - (i + 1) * 0.13, 1.9 - i * 0.13, 3.2, 18), c(i % 2 ? 0xc4281e : 0xf2f0ea), { p: [0, 1.6 + i * 3.2, 0] }); b.add(cyl(1.5, 1.5, 0.3, 18), c(0x33363a), { p: [0, 22.5, 0] }).add(cyl(0.85, 0.85, 1.7, 12), c(0xfff1b8), { p: [0, 23.5, 0] }).add(new THREE.ConeGeometry(1.15, 1.1, 14), c(0xc4281e), { p: [0, 24.9, 0] }); const g = new THREE.Group(); g.add(mesh(b)); return g; }
export function makeTurbine() { const b = new Builder(), w = c(0xeceeef); b.add(cyl(0.7, 1.3, 42, 10), w, { p: [0, 21, 0] }).add(rbox(1.8, 1.8, 4.5, 0.4), w, { p: [0, 42.4, 0.6] }); const g = new THREE.Group(); g.add(mesh(b)); const r = new Builder(); for (let i = 0; i < 3; i++) r.add(xf(limb([[0, 0, 0], [0.5, 6, 0], [0, 19, 0]], [0.6, 0.8, 0.12], 6), { s: [1, 1, 0.3], r: [0, 0, i * 2.0944] }), w); r.add(sph(1, 10, 8), w); const R = mesh(r); R.castShadow = false; R.position.set(0, 42.4, -1.9); g.add(R); g.tick = t => { R.rotation.z = t; }; return g; }
export function makeWindpump() { const b = new Builder(), s = c(0x8f9599); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add(tube([[x, 0, z], [x * 0.15, 8.5, z * 0.15]], 0.05, 2, 5), s); for (const y of [2, 4, 6]) { const k = 1 - y / 10; b.add(box(2 * k, 0.05, 0.05), s, { p: [0, y, k] }).add(box(2 * k, 0.05, 0.05), s, { p: [0, y, -k] }); } b.add(box(0.05, 1, 1.6), c(0xb1382a), { p: [0, 8.7, 1.8] }).add(cyl(2, 2, 1.8, 18), c(0x9ea39f), { p: [4, 0.9, 1] }); const g = new THREE.Group(); g.add(mesh(b)); const r = new Builder(); for (let i = 0; i < 14; i++) r.add(xf(box(0.34, 1.2, 0.03), { p: [0, 0.95, 0] }), s, { r: [0, 0, i / 14 * 6.283] }); const R = mesh(r); R.position.set(0, 8.7, -0.5); g.add(R); g.tick = t => { R.rotation.z = t * 2; }; return g; }

// ---------------- pick-ups and road muck ----------------
export function makePie() { const b = new Builder(); b.add(cyl(0.5, 0.38, 0.32, 20), c(0xc98a45), { p: [0, 0, 0] }).add(cyl(0.55, 0.52, 0.09, 20), c(0xdba356), { p: [0, 0.19, 0] }).add(sph(0.36, 14, 8), c(0xc01f16, true), { p: [0, 0.23, 0], s: [1, 0.35, 1] }); const g = new THREE.Group(); g.add(mesh(b, vgloss)); return g; }
export function makeCoffee() { const b = new Builder(); b.add(rbox(0.5, 0.75, 0.5, 0.03), c(0x7a4a2b), { p: [0, 0, 0] }).add(box(0.51, 0.24, 0.51), c(0xf3e6c8), { p: [0, 0.05, 0] }).add(extrude([[-0.25, 0], [0.25, 0], [0, 0.28]], 0.5), c(0x5f3820), { p: [0, 0.37, -0.25] }).add(box(0.5, 0.12, 0.05), c(0xf3e6c8), { p: [0, 0.68, 0] }); const g = new THREE.Group(); g.add(mesh(b)); return g; }
export function makeTyreScrap() { const b = new Builder(), k = c(0x1a1a1c); b.add(new THREE.TorusGeometry(0.5, 0.13, 6, 12, 2.2), k, { r: [1.4, 0, 0], p: [0, 0.12, 0] }).add(new THREE.TorusGeometry(0.4, 0.1, 5, 9, 1.4), k, { r: [1.6, 0, 1.2], p: [0.7, 0.1, 0.5] }); const g = new THREE.Group(); g.add(mesh(b)); return g; }
export function makePothole() { const b = new Builder(); b.add(new THREE.CircleGeometry(0.75, 9), c(0x8f4a2a), { r: [-1.571, 0, 0], s: [1.2, 1, 1], p: [0, 0.015, 0] }).add(new THREE.CircleGeometry(0.58, 9), c(0x2c1a12), { r: [-1.571, 0, 0], s: [1.2, 1, 1], p: [0, 0.03, 0] }); const g = new THREE.Group(), m = mesh(b); m.castShadow = false; g.add(m); return g; }
export function makeWilly() { // willy-willy: a dust devil
  const m = new THREE.MeshBasicMaterial({ color: 0xc27a4a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, map: tex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(255,255,255,${0.2 + (i % 5) * 0.13})`; g.lineWidth = 2 + i % 5; const y = i / 26 * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 22); g.stroke(); } }, { repeat: [2, 2] }) });
  const g = new THREE.Group(), L = []; for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(new THREE.CylinderGeometry(2.3 - i * 0.55, 0.4, 7 - i, 14, 4, true), m); q.position.y = 3.5 - i * 0.5; g.add(q); L.push(q); } g.tick = t => L.forEach((q, i) => { q.rotation.y = -t * (4 + i * 2); q.position.x = Math.sin(t * 2 + i) * 0.2; }); return g; }
export function makeSpeedCam() { const b = new Builder(); b.add(rbox(0.5, 0.7, 0.4, 0.05), c(0x6d7175), { p: [0, 1.25, 0] }).add(cyl(0.13, 0.13, 0.1, 14), c(0x101418, true), { r: [1.571, 0, 0], p: [0, 1.35, 0.22] }); for (const a of [0, 2.1, 4.2]) b.add(tube([[0, 1, 0], [Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5]], 0.025, 2, 5), c(0x33363a)); const g = new THREE.Group(); g.add(mesh(b)); return g; }

// ---------------- things to pack ---------------- each sits centred on the ground, sized for 0.42 m cells
export const packables = {
  esky: () => { const b = new Builder(); b.add(rbox(0.76, 0.36, 0.36, 0.05), c(0x2a6fb0, true), { p: [0, 0.2, 0] }).add(rbox(0.78, 0.09, 0.38, 0.03), c(0xf3f1ea, true), { p: [0, 0.41, 0] }).add(tube([[-0.36, 0.33, 0.2], [-0.2, 0.36, 0.24], [0.2, 0.36, 0.24], [0.36, 0.33, 0.2]], 0.014, 12, 5), c(0xf3f1ea)); return b; },
  scope: () => { const b = new Builder(), k = c(0x111317, true), w = c(0xe6e8ea, true); b.add(cyl(0.11, 0.11, 0.86, 22), k, { r: [0, 0, 1.571], p: [0, 0.34, 0] }); for (const x of [-0.45, 0.45]) b.add(cyl(0.12, 0.12, 0.06, 22), w, { r: [0, 0, 1.571], p: [x, 0.34, 0] }); for (const x of [-0.14, 0.16]) b.add(cyl(0.122, 0.122, 0.035, 22), w, { r: [0, 0, 1.571], p: [x, 0.34, 0] }); b.add(cyl(0.025, 0.025, 0.24, 12), k, { r: [0, 0, 1.571], p: [-0.26, 0.52, 0] }).add(cyl(0.03, 0.03, 0.1, 12), k, { p: [-0.33, 0.47, 0.06] }).add(rbox(0.12, 0.1, 0.1, 0.02), w, { p: [0, 0.2, 0] }); for (const z of [-0.1, 0, 0.1]) b.add(rbox(1.05, 0.04, 0.045, 0.01), c(0xb6bbbf, true), { p: [0, 0.07, z] }).add(rbox(0.09, 0.05, 0.055, 0.01), k, { p: [0.5, 0.07, z] }); return b; },
  toolbox: () => { const b = new Builder(), g = c(0xb4babd, true); b.add(rbox(1.14, 0.3, 0.38, 0.015), g, { p: [0, 0.16, 0] }).add(rbox(1.16, 0.03, 0.40, 0.01), c(0x9ca3a7, true), { p: [0, 0.32, 0] }).add(box(1.0, 0.01, 0.3), c(0xd2482a), { p: [0, 0.338, 0] }).add(rbox(0.16, 0.06, 0.01, 0.004), c(0xc8281e), { p: [0.42, 0.25, 0.195] }).add(rbox(0.06, 0.07, 0.03, 0.01), c(0x33363a), { p: [0, 0.27, 0.2] }); return b; },
  water: () => { const b = new Builder(), w = c(0x3f7fc9); b.add(rbox(0.34, 0.4, 0.3, 0.05), w, { p: [0, 0.21, 0] }).add(cyl(0.045, 0.045, 0.07, 12), c(0xf3f1ea), { p: [0.1, 0.44, 0] }).add(tube([[-0.13, 0.4, 0], [-0.1, 0.5, 0], [0.0, 0.5, 0], [0.03, 0.4, 0]], 0.02, 12, 6), w); return b; },
  chairs: () => { const b = new Builder(); [0x2f6a4d, 0xb23a2a].forEach((q, i) => b.add(cyl(0.085, 0.085, 1.05, 14), c(q), { r: [0, 0, 1.571], p: [0, 0.1 + i * 0.13, i ? 0.02 : -0.05] }).add(cyl(0.09, 0.09, 0.05, 14), c(0x1a1b1e), { r: [0, 0, 1.571], p: [0.42, 0.1 + i * 0.13, i ? 0.02 : -0.05] })); b.add(cyl(0.085, 0.085, 1.05, 14), c(0x2b4e85), { r: [0, 0, 1.571], p: [0, 0.1, 0.12] }); return b; },
  swag: () => { const b = new Builder(), g = c(0x6d7348), k = c(0x4a3426); for (const [z, y] of [[-0.18, 0.18], [0.2, 0.18], [0.01, 0.46]]) { b.add(cyl(0.18, 0.18, 0.74, 18), g, { r: [0, 0, 1.571], p: [0, y, z] }); for (const x of [-0.2, 0.2]) b.add(cyl(0.186, 0.186, 0.04, 18), k, { r: [0, 0, 1.571], p: [x, y, z] }); } return b; },
  barbie: () => { const b = new Builder(), k = c(0x24272b, true); b.add(sph(0.33, 20, 12), k, { p: [0, 0.5, 0], s: [1, 0.72, 1] }).add(cyl(0.335, 0.335, 0.025, 24), c(0xb4babd, true), { p: [0, 0.5, 0] }).add(rbox(0.2, 0.025, 0.03, 0.01), c(0x8a5a35), { p: [0, 0.77, 0] }); for (let i = 0; i < 3; i++) { const a = i * 2.094; b.add(tube([[Math.sin(a) * 0.2, 0.34, Math.cos(a) * 0.2], [Math.sin(a) * 0.33, 0.02, Math.cos(a) * 0.33]], 0.016, 2, 6), c(0xb4babd, true)); } return b; },
  rods: () => { const b = new Builder(); [0xb23a2a, 0x2b4e85, 0xd9a92c].forEach((q, i) => { b.add(cyl(0.009, 0.02, 1.55, 6), c(q), { r: [0, 0, 1.571], p: [0, 0.07, (i - 1) * 0.1] }).add(cyl(0.026, 0.026, 0.3, 8), c(0xb58a5a), { r: [0, 0, 1.571], p: [-0.62, 0.07, (i - 1) * 0.1] }).add(cyl(0.05, 0.05, 0.06, 12), c(0x9ea4a8, true), { p: [-0.4, 0.13, (i - 1) * 0.1] }); }); return b; },
  crocs: () => { const b = new Builder(), k = c(0x4b5364), d = c(0x2f3542); for (const e of [-1, 1]) { b.add(limb([[e * 0.09, 0.07, 0.12], [e * 0.09, 0.075, 0], [e * 0.09, 0.07, -0.12]], [0.06, 0.066, 0.068], 10), k).add(sph(0.05, 10, 6), d, { p: [e * 0.09, 0.125, 0.09], s: [1, 0.45, 1.3] }).add(tube([[e * 0.09 - 0.06, 0.12, 0.03], [e * 0.09, 0.13, 0.19], [e * 0.09 + 0.06, 0.12, 0.03]], 0.012, 12, 5), k); for (let i = 0; i < 6; i++) b.add(cyl(0.009, 0.009, 0.01, 6), d, { p: [e * 0.09 + (i % 2 ? 0.02 : -0.02), 0.143, -0.05 - Math.floor(i / 2) * 0.03] }); } return b; },
  slab: () => { const b = new Builder(); b.add(rbox(0.74, 0.2, 0.36, 0.015), c(0x1f7a4a), { p: [0, 0.1, 0] }).add(box(0.745, 0.07, 0.365), c(0xe3c04a), { p: [0, 0.11, 0] }); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) b.add(cyl(0.05, 0.05, 0.012, 12), c(0xd4d8dc, true), { p: [(i - 2.5) * 0.12, 0.205, (j - 1) * 0.115] }); return b; },
  awning: () => { const b = new Builder(); b.add(limb([[-0.76, 0.17, 0], [0, 0.18, 0], [0.76, 0.17, 0]], [0.14, 0.17, 0.14], 12), c(0xe4d9bd)); for (const x of [-0.45, 0, 0.45]) b.add(cyl(0.18, 0.18, 0.035, 14), c(0xec6a1c), { r: [0, 0, 1.571], p: [x, 0.175, 0] }); return b; },
  snags: () => { const b = new Builder(); b.add(rbox(0.34, 0.1, 0.3, 0.02), c(0xf0eee8), { p: [0, 0.06, 0] }); for (let i = 0; i < 5; i++) b.add(limb([[-0.12, 0.13, (i - 2) * 0.054], [0, 0.145, (i - 2) * 0.054], [0.12, 0.13, (i - 2) * 0.054]], [0.024, 0.026, 0.024], 7), c(i % 2 ? 0xb9573f : 0xa84a34)); return b; },
};
export const makePackable = k => { const g = new THREE.Group(); g.add(mesh(packables[k](), vgloss)); return g; };
