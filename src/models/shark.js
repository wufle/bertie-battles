// BYD Shark 6, modelled from its published dimensions (5457 x 1971 x 1925 mm, 3260 wheelbase, 265/65 R18).
// Local space: metres, forward -Z, right +X, origin on the ground at mid length. `s` runs from the nose back.
import { GORE, CRACK } from '../crash.js';
import { THREE, Builder, grid, rbox, box, cyl, sph, tube, extrude, roundPoly, rectPts, curve, lerp, clamp, smooth, std, tex, M, shape, xf, tidy, outward } from '../lib.js';

// Proportions are scaled off BYD Australia's side-on studio photo; details off CarExpert and Auto Express photos.
const LEN = 5.457, Z = s => s - LEN / 2;
const AX_F = 0.88, AX_R = 4.14, R_TYRE = 0.4, AX = 0.475, AY = 0.55, ARCH_N = 3.3; // arch opening half-width and rise
export const SHARK = { len: LEN, width: 1.971, wheelbase: 3.26, axleF: Z(AX_F), axleR: Z(AX_R), ballZ: Z(5.56), ballY: 0.47, r: R_TYRE };

const shoulder = curve([[0, 1.195], [0.1, 1.215], [0.28, 1.27], [0.55, 1.315], [1.2, 1.35], [2.4, 1.362], [3.58, 1.37], [5.457, 1.38]]);
const sill = curve([[0, 0.76], [0.36, 0.76], [0.40, 0.42], [1.4, 0.40], [3.5, 0.40], [4.7, 0.46], [5.457, 0.49]]);
const halfW = curve([[0.1, 0.885], [0.2, 0.915], [0.38, 0.936], [0.75, 0.948], [1.4, 0.942], [2.6, 0.938], [3.6, 0.944], [4.3, 0.95], [5.1, 0.945], [5.33, 0.93], [5.42, 0.908]]);
const inset = curve([[0.36, 0.035], [0.5, 0.022], [0.66, 0.008], [0.72, 0.0], [0.80, 0.026], [0.95, 0.017], [1.12, 0.002], [1.17, 0.0], [1.23, 0.010], [1.32, 0.022], [1.38, 0.032]]);
const R_SH = 0.055;
const archY = s => { for (const a of [AX_F, AX_R]) { const d = Math.abs(s - a) / AX; if (d < 1) return R_TYRE + AY * (1 - d ** ARCH_N) ** (1 / ARCH_N); } return 0; };
const sideX = (s, y) => halfW(s) - inset(y);

function stations(a, b, step) {
  const v = []; const n = Math.ceil((b - a) / step);
  for (let i = 0; i <= n; i++) v.push(lerp(a, b, i / n));
  for (const ax of [AX_F, AX_R]) for (const e of [-1, 1]) for (const k of [1, 0.9995, 0.99, 0.97, 0.94, 0.9]) { const s = ax + e * AX * k; if (s > a && s < b) v.push(s); }
  return [...new Set(v)].sort((x, y) => x - y);
}
const frontS = x => 0.1 * Math.abs(x / 0.885) ** 3.2;
const faceS = (x, y) => frontS(x) + 0.05 + 0.05 * smooth(1.12, 1.24, y) - 0.05 * smooth(0.79, 0.74, y) + 0.05 * smooth(0.55, 0.40, y);

// cab: near-flat belt line, steep screen, almost upright tail
const belt = s => shoulder(s) - 0.004, roofEdge = curve([[1.85, 1.795], [2.2, 1.822], [2.8, 1.830], [3.55, 1.800]]);
const cabX = v => lerp(0.872, 0.70, Math.max(0, v) ** 1.2);
const cabF = v => lerp(1.40, 1.95, v), cabR = v => lerp(3.585, 3.50, v);
const cabPt = (s, v, o = 0) => [cabX(v) + o, lerp(belt(s), roofEdge(s), v) + o * 0.25, Z(s)];

/** Map a flat polygon in (s, v) onto the cab side, pushed out by o. */
function cabPanel(pts, o) {
  const g = new THREE.ShapeGeometry(shape(pts), 4);
  return outward(remap(g, (s, v) => cabPt(s, v, o)), 0, [1, 0, 0]);
}
function remap(g, f) {
  g = subdivide(g, 0.16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = f(p.getX(i), p.getY(i)); p.setXYZ(i, ...q); }
  g.computeVertexNormals();
  // Keep the surface facing outwards (+x or whichever way f sends it).
  return g;
}
function subdivide(g, max) {
  g = g.index ? g.toNonIndexed() : g; let P = Array.from(g.attributes.position.array), again = true, guard = 0;
  while (again && guard++ < 7) { again = false; const Q = [];
    for (let i = 0; i < P.length; i += 9) {
      const t = [P.slice(i, i + 3), P.slice(i + 3, i + 6), P.slice(i + 6, i + 9)];
      const L = [0, 1, 2].map(k => Math.hypot(t[k][0] - t[(k + 1) % 3][0], t[k][1] - t[(k + 1) % 3][1]));
      const k = L.indexOf(Math.max(...L));
      if (L[k] <= max) { Q.push(...t[0], ...t[1], ...t[2]); continue; }
      again = true; const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0];
      Q.push(...a, ...m, ...c, ...m, ...b, ...c);
    } P = Q; }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
  return o;
}
/** Flat polygon in (s, y) wrapped onto the body side. */
const sidePanel = (pts, o) => outward(remap(new THREE.ShapeGeometry(shape(pts), 4), (s, y) => [sideX(s, y) + o, y, Z(s)]), 0, [1, 0, 0]);
/** Flat polygon in (x, y) wrapped onto the nose. Winding is reversed because the nose faces -Z. */
const facePanel = (pts, o) => {
  const g = remap(new THREE.ShapeGeometry(shape([...pts].map(p => [-p[0], p[1]])), 4), (x, y) => [-x, y, Z(faceS(-x, y)) - o]), P = g.attributes.position, N = g.attributes.normal, h = 0.004;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = (faceS(x + h, y) - faceS(x - h, y)) / (2 * h), c = (faceS(x, y + h) - faceS(x, y - h)) / (2 * h), l = Math.hypot(a, c, 1); N.setXYZ(i, a / l, c / l, -1 / l); }
  return g;
};

export function wheelGeo(b, { r = 0.4, w = 0.265, rim = 0.235, style = 'shark', road = false, matRim, matFace }, at) {
  // Lathe profile (radius, across). The axle is x.
  const lathe = (pts, mat, n = 40) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n); b.add(xf(g, { r: [0, 0, -Math.PI / 2], p: at }), mat); };
  const h = w / 2, B = 0.03;
  lathe([[rim, -h * 0.82], [rim + 0.02, -h * 0.98], [lerp(rim, r, 0.5), -h * 1.04], [r - B, -h * 0.97], [r - 0.006, -h * 0.8], [r, -h * 0.6],
    [r, -h * 0.5], [r - 0.012, -h * 0.47], [r - 0.012, -h * 0.4], [r, -h * 0.37], [r, -h * 0.07], [r - 0.012, -h * 0.04], [r - 0.012, h * 0.04], [r, h * 0.07],
    [r, h * 0.37], [r - 0.012, h * 0.4], [r - 0.012, h * 0.47], [r, h * 0.5], [r, h * 0.6], [r - 0.006, h * 0.8], [r - B, h * 0.97], [lerp(rim, r, 0.5), h * 1.04], [rim + 0.02, h * 0.98], [rim, h * 0.82]], M.rubber, 44);
  // shoulder tread blocks
  if (!road) for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2; for (const e of [-1, 1])
    b.add(box(h * 0.42, 0.02, 0.034), M.rubber, { p: [at[0] + e * h * 0.8, at[1] + Math.cos(a) * (r - 0.006), at[2] + Math.sin(a) * (r - 0.006)], r: [a, 0, 0] }); }
  lathe([[rim, -h * 0.82], [rim - 0.022, -h * 0.7], [rim - 0.03, 0], [rim - 0.022, h * 0.72], [rim, h * 0.82], [rim + 0.012, h * 0.9], [rim + 0.004, h * 0.96]], matRim, 40);
  b.add(cyl(rim * 0.72, rim * 0.72, 0.02, 24), M.galv, { r: [0, 0, Math.PI / 2], p: [at[0] + h * 0.05, at[1], at[2]] });
  b.add(cyl(rim - 0.03, rim - 0.03, 0.01, 24), M.dark, { r: [0, 0, Math.PI / 2], p: [at[0] - h * 0.2, at[1], at[2]] });
  const circ = (R, n = 40) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.28318) * R, Math.sin(i / n * 6.28318) * R]);
  const polar = (R, a) => [Math.cos(a) * R, Math.sin(a) * R];
  const face = (holes, depth, bevel, mat, x) => b.add(extrude(circ(rim - 0.012), depth, { holes, bevel, seg: 1 }), mat, { r: [0, Math.PI / 2, 0], p: [at[0] + x, at[1], at[2]] });
  if (style === 'shark') {
    // Black six-spoke alloy; each spoke forks at the rim and only the fork tips are machined bright.
    const holes = [], O = rim - 0.03;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, c = a + Math.PI / 6;
      holes.push(roundPoly([polar(0.088, a - 0.10), polar(0.15, a - 0.27), polar(O, a - 0.20), polar(O + 0.003, a), polar(O, a + 0.20), polar(0.15, a + 0.27), polar(0.088, a + 0.10)], 0.008, 2));
      holes.push(roundPoly([polar(0.155, c), polar(O, c - 0.10), polar(O, c + 0.10)], 0.004, 2));
      for (const e of [-1, 1]) b.add(extrude(roundPoly([polar(0.150, c + e * 0.055), polar(O - 0.002, c + e * 0.115), polar(O + 0.014, c + e * 0.315), polar(0.165, c + e * 0.245)], 0.004, 2), 0.004), M.chrome, { r: [0, Math.PI / 2, 0], p: [at[0] + h * 0.55 + 0.0285, at[1], at[2]] }); }
    face(holes, 0.022, 0.006, matFace, h * 0.55);
  } else {
    // Bertie's cream steel wheel: eight rounded windows around a raised hub.
    const holes = [];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2;
      holes.push(roundPoly([polar(rim * 0.55, a - 0.13), polar(rim * 0.84, a - 0.24), polar(rim * 0.84, a + 0.24), polar(rim * 0.55, a + 0.13)], 0.02, 3)); }
    face(holes, 0.012, 0.01, matFace, h * 0.35);
  }
  b.add(cyl(0.05, 0.062, 0.045, 18), style === 'shark' ? M.gloss : M.galv, { r: [0, 0, -Math.PI / 2], p: [at[0] + h * 0.55 + 0.03, at[1], at[2]] });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.5; b.add(cyl(0.011, 0.011, 0.03, 6), M.galv, { r: [0, 0, Math.PI / 2], p: [at[0] + h * 0.55 + 0.026, at[1] + Math.cos(a) * 0.075, at[2] + Math.sin(a) * 0.075] }); }
}

const LETTERS = { // BYD's open-sided letterforms, unit height
  B: { w: 1.32, o: [[0, 1], [1.08, 1], [1.26, 0.88], [1.26, 0.62], [1.14, 0.5], [1.26, 0.38], [1.26, 0.12], [1.08, 0], [0, 0], [0, 0.19], [0.98, 0.19], [1.05, 0.24], [1.05, 0.35], [0.98, 0.41], [0, 0.41], [0, 0.59], [0.98, 0.59], [1.05, 0.65], [1.05, 0.76], [0.98, 0.81], [0, 0.81]] },
  Y: { w: 1.22, o: [[0, 1], [0.21, 1], [0.21, 0.62], [0.30, 0.52], [0.92, 0.52], [1.01, 0.62], [1.01, 1], [1.22, 1], [1.22, 0.50], [1.02, 0.32], [0.72, 0.32], [0.72, 0], [0.50, 0], [0.50, 0.32], [0.20, 0.32], [0, 0.50]] },
  D: { w: 1.28, o: [[0, 1], [0.98, 1], [1.28, 0.74], [1.28, 0.26], [0.98, 0], [0, 0], [0, 0.19], [0.88, 0.19], [1.06, 0.35], [1.06, 0.65], [0.88, 0.81], [0, 0.81]] },
};
function badge(word, height, stretch, depth) {
  const gs = []; let x = 0;
  for (const c of word) { const l = LETTERS[c]; gs.push(xf(extrude(l.o, depth / height, { bevel: 0.02, seg: 1 }), { p: [x, 0, 0] })); x += l.w + 0.26; }
  x -= 0.26; return gs.map(g => xf(g, { p: [-x / 2 * height * stretch, -height / 2, 0], s: [height * stretch, height, height] }));
}

export function makeShark() {
  // Deep Sea Blue is a slate metallic, not a primary blue.
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x3f5b80, metalness: 0.5, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 });
  const clad = std(0x2a2d31, 0.78), dkclad = std(0x141618, 0.8), b = new Builder(), seam = std(0x070b12, 0.9), silver = std(0xcfd4d9, 0.34, 0.55), red = std(0xc3141a, 0.18, 0.1, { emissive: 0xb00a0c, emissiveIntensity: 0.35 });

  // ---- body sides (lofted, wheel arches cut from the lower edge)
  const S = stations(0.1, 5.42, 0.07), NY = 24, NA = 5;
  b.both(grid(S.length, NY + NA, (i, j) => {
    const s = S[i], top = shoulder(s) - R_SH, bot = Math.min(Math.max(sill(s), archY(s)), top - 0.02);
    if (j < NY) { const y = lerp(bot, top, j / (NY - 1)); return [sideX(s, y), y, Z(s)]; }
    const a = (j - NY + 1) / NA * Math.PI / 2; return [sideX(s, top) - R_SH * (1 - Math.cos(a)), top + R_SH * Math.sin(a), Z(s)];
  }, true), paint);
  const inner = s => sideX(s, shoulder(s) - R_SH) - R_SH;

  // ---- bonnet: broad raised centre stepping down to the guards
  const NB = 34, NX = 41;
  b.add(grid(NB, NX, (i, j) => {
    const q = j / (NX - 1) * 2 - 1, t = i / (NB - 1), x = q * lerp(inner(0.1), inner(1.44), t), s = lerp(faceS(x, 1.24), 1.46, t), a = Math.abs(q);
    const dome = 0.02 * (1 - a * a) + 0.026 * smooth(0.86, 0.70, a) * smooth(0, 0.2, t) - 0.010 * smooth(0.45, 0.30, a) * smooth(0.1, 0.4, t);
    return [x, shoulder(s) + dome * smooth(1, 0.95, a), Z(s)];
  }), paint);

  // ---- painted nose panel, then the dark bumper below it
  const onNose = (x, y, o) => [x, y, Z(faceS(x, y)) - o], XN = 0.845;
  const faceBand = (y0, y1, mat, n = 14) => { b.add(grid(41, n, (i, j) => { const x = lerp(XN, -XN, i / 40), top = y1 > 1.2 ? shoulder(faceS(x, 1.24)) + 0.02 * (1 - (x / XN) ** 2) : y1, y = lerp(y0, top, j / (n - 1)); return [x, y, Z(faceS(x, y))]; }), mat);
    b.both(outward(grid(7, n, (i, j) => { const y = lerp(y0, y1 > 1.2 ? shoulder(0.1) - 0.015 : y1, j / (n - 1)), k = i / 6 * Math.PI / 2, s0 = faceS(XN, y), x1 = sideX(0.12, y) + (mat === clad ? 0.012 : 0); return [lerp(XN, x1, Math.sin(k)), y, Z(lerp(s0, Math.max(0.12, s0 + 0.03), 1 - Math.cos(k)))]; }), 0, [0.7, 0, -1]), mat); };
  faceBand(0.77, 1.25, paint, 22); faceBand(0.40, 0.772, clad, 14);
  b.add(tube(Array.from({ length: 21 }, (_, i) => { const x = lerp(-0.86, 0.86, i / 20); return [x, 0.77, Z(faceS(x, 0.765)) + 0.004]; }), 0.012, 40, 6), clad);

  // rolled lip that closes the bonnet onto the nose
  b.add(tube(Array.from({ length: 19 }, (_, i) => { const x = lerp(-0.853, 0.853, i / 18), s = faceS(x, 1.24), k = (Math.abs(x) / 0.853) ** 8; return [x, shoulder(s) + 0.002 - 0.016 * k, Z(s + 0.012 + 0.01 * k)]; }), 0.018, 80, 8), paint);
  // headlamps: black lamp block held in a bright C bracket, joined by the strip under the bonnet lip
  const lampPanel = (pts, o, mat) => { const g = facePanel(pts, o); b.add(g, mat); b.add(facePanel(pts.map(([x, y]) => [-x, y]).reverse(), o), mat); };
  lampPanel(roundPoly([[0.555, 1.195], [0.843, 1.195], [0.843, 0.80], [0.52, 0.80], [0.52, 0.845], [0.765, 0.875], [0.765, 1.14], [0.555, 1.15]], 0.008, 2), 0.022, silver);
  lampPanel(roundPoly([[0.535, 1.145], [0.77, 1.145], [0.77, 0.868], [0.56, 0.868]], 0.015, 3), 0.014, M.gloss);
  b.add(facePanel([[-0.56, 1.158], [0.56, 1.158], [0.56, 1.196], [-0.56, 1.196]], 0.020), silver);
  b.both(rbox(0.022, 0.30, 0.012, 0.004), M.lamp, { p: onNose(0.752, 1.0, 0.024) });
  for (const y of [1.075, 0.945]) { b.both(rbox(0.165, 0.105, 0.02, 0.012), M.plastic, { p: onNose(0.655, y, 0.018), r: [0, -0.06, 0] });
    b.both(rbox(0.15, 0.014, 0.012, 0.004), M.lamp, { p: onNose(0.655, y - 0.042, 0.032), r: [0, -0.06, 0] });
    for (const dx of [-0.038, 0.038]) b.both(rbox(0.058, 0.055, 0.016, 0.012), M.lens, { p: onNose(0.655 + dx, y + 0.008, 0.028), r: [0, -0.06, 0] }); }
  // grille slot with the big badge; a thin black rail ties it to the lamps
  b.add(facePanel(roundPoly([[-0.50, 0.915], [0.50, 0.915], [0.50, 1.125], [-0.50, 1.125]], 0.012, 2), 0.010), M.gloss);
  for (let i = 0; i < 7; i++) b.add(rbox(0.80, 0.006, 0.012, 0.002, 1), M.plastic, { p: onNose(0, 0.94 + i * 0.027, 0.014) });
  b.both(rbox(0.075, 0.165, 0.02, 0.008), paint, { p: onNose(0.435, 1.02, 0.018) });
  b.both(rbox(0.14, 0.014, 0.018, 0.005), M.black, { p: onNose(0.56, 1.02, 0.018) });
  for (const g of badge('BYD', 0.118, 1.02, 0.018)) b.add(xf(g, { r: [0, Math.PI, 0], p: onNose(0, 1.02, 0.020) }), M.chrome);
  // lower intakes either side of a centre post
  for (const e of [-1, 1]) { const q = [[0.06, 0.785], [0.50, 0.785], [0.435, 0.862], [0.06, 0.862]].map(([x, y]) => [x * e, y]); b.add(facePanel(roundPoly(e > 0 ? q : q.reverse(), 0.008, 2), 0.010), M.dark); for (const y of [0.805, 0.825, 0.845]) b.add(rbox(0.36, 0.006, 0.012, 0.002, 1), M.plastic, { p: onNose(e * 0.25, y, 0.014) }); }
  // bumper: fog lamp slots, silver bash plate with raised horns, number plate, tow eye
  b.both(rbox(0.27, 0.07, 0.03, 0.012), M.black, { p: onNose(0.665, 0.70, 0.004), r: [0, -0.12, 0] }); b.both(rbox(0.05, 0.035, 0.02, 0.012), M.lamp, { p: onNose(0.60, 0.70, 0.022) });
  for (const y of [0.685, 0.70, 0.715]) b.both(rbox(0.13, 0.005, 0.02, 0.002, 1), clad, { p: onNose(0.715, y, 0.014), r: [0, -0.16, 0] });
  const skid = roundPoly([[-0.74, 0.40], [-0.52, 0.37], [0.52, 0.37], [0.74, 0.40], [0.56, 0.60], [0.44, 0.61], [0.36, 0.545], [-0.36, 0.545], [-0.44, 0.61], [-0.56, 0.60]], 0.02, 3);
  { const g = extrude(skid, 0.03, { bevel: 0.012, holes: [roundPoly(rectPts(-0.34, 0.425, -0.03, 0.475), 0.01, 2), roundPoly(rectPts(0.03, 0.425, 0.34, 0.475), 0.01, 2)] }), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, P.getZ(i) + Z(0.0) - 0.022 + 0.10 * Math.abs(x / 0.8) ** 2.4 + 0.045 * smooth(0.47, 0.37, y) - 0.012 * smooth(0.36, 0.45, Math.abs(x))); } g.computeVertexNormals(); b.add(g, std(0x9fa3a5, 0.42, 0.55)); }
  b.add(box(0.8, 0.06, 0.02), M.dark, { p: [0, 0.45, Z(0.012)] }); for (const y of [0.505, 0.525]) b.add(rbox(0.78, 0.005, 0.008, 0.002, 1), M.galv, { p: [0, y, Z(-0.012) - 0.032] });
  b.add(rbox(0.44, 0.15, 0.02, 0.01), M.black, { p: [0, 0.665, Z(0) - 0.012] });
  const plate = t => new THREE.MeshStandardMaterial({ roughness: 0.4, map: tex(384, 120, (c, w, h) => { c.fillStyle = '#f4f3ee'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#1a2f5c'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12); c.font = '700 84px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText(t, w / 2, 90); }) }), PL = plate('SHARK 6');
  b.add(new THREE.PlaneGeometry(0.372, 0.115), PL, { r: [0, Math.PI, 0], p: [0, 0.665, Z(0) - 0.0235] });

  // ---- cab: painted roof cap over blacked-out pillars
  const NC = 26, bow = (x, k) => k * (1 - (x / 0.88) ** 2), RV = 0.93, xr = cabX(RV) - 0.05;
  const pill = []; for (let j = 0; j < 9; j++) pill.push(j / 8 * RV);
  b.both(outward(grid(NC, pill.length, (i, j) => { const v = pill[j], s = lerp(cabF(v), cabR(v), i / (NC - 1)); return cabPt(s, v); }), 0, [1, 0, 0]), M.gloss);
  const cap = []; for (let j = 0; j <= 5; j++) { const a = j / 5 * Math.PI / 2; cap.push([xr + 0.05 * Math.cos(a) + 0.004, RV + (1 - RV) * Math.sin(a), 0]); }
  for (let j = 1; j <= 8; j++) { const x = xr * (1 - j / 8); cap.push([x, 1, 0.06 * (1 - (x / xr) ** 2)]); }
  const full = [...cap, ...cap.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]])];
  b.add(outward(grid(NC, full.length, (i, j) => { const [x, v, up] = full[j], s = lerp(cabF(v) - bow(x, 0.10), cabR(v) + 0.02, i / (NC - 1)); return [x, lerp(belt(s), roofEdge(s), v) + up, Z(s)]; }), 0, [0, 1, 0]), paint);
  const screen = (edge, bowBase, bowTop, dir, inX, v0, v1, o, mat, to = b) => to.add(grid(25, 10, (i, j) => {
    const q = (i / 24 * 2 - 1) * dir, v = lerp(v0, v1, j / 9), s0 = edge(v), x = q * (cabX(v * 0.96) - inX), w = 1 - q * q;
    return [x, lerp(belt(s0), roofEdge(s0), v) + 0.06 * w * v + 0.02 * w * (1 - v), Z(s0 - lerp(bowBase, bowTop, v) * w + dir * o)];
  }), mat);
  screen(cabF, 0.16, 0.10, -1, 0.0, 0, 1, 0.0, M.gloss); screen(cabF, 0.16, 0.10, -1, 0.05, 0.03, 0.965, 0.006, M.glass);
  screen(cabR, 0, 0, 1, 0.0, 0, 1, 0.0, M.gloss); screen(cabR, 0, 0, 1, 0.10, 0.12, 0.92, 0.006, M.glass);
  b.add(rbox(1.52, 0.03, 0.17, 0.012), dkclad, { p: [0, 1.372, Z(1.32)] });
  for (const [x0, x1] of [[-0.58, 0.0], [0.05, 0.62]]) b.add(tube([[x0, 1.392, Z(1.28)], [x1, 1.418, Z(1.315)]], 0.008, 6, 5), M.black);
  // body-colour kick-up at the foot of the C pillar
  b.both(cabPanel([[3.13, -0.01], [3.586, -0.01], [3.572, 0.20], [3.30, 0.20], [3.19, 0.05]], 0.010), paint);

  // ---- side glass
  const A = v => cabF(v) + 0.10;
  b.both(cabPanel(roundPoly([[A(0.05) + 0.14, 0.05], [2.455, 0.05], [2.455, 0.88], [A(0.88) + 0.05, 0.88]], [0.03, 0.02, 0.02, 0.06], 5), 0.007), M.glass);
  b.both(cabPanel(roundPoly([[2.655, 0.05], [3.15, 0.05], [3.30, 0.23], [3.30, 0.88], [2.655, 0.88]], [0.02, 0.05, 0.05, 0.03, 0.02], 5), 0.007), M.glass);
  b.both(tube(Array.from({ length: 12 }, (_, i) => cabPt(lerp(1.50, 3.13, i / 11), 0.012, 0.011)), 0.008, 30, 5), M.plastic);
  b.both(tube([[3.335, 0.26], [3.40, 0.10], [3.43, 0.90]].map(([s, v]) => cabPt(s, v, 0.004)).slice(1), 0.004, 4, 4), M.black);

  // ---- shut lines, handles, flaps
  const line = (pts, r = 0.0045) => b.both(tube(pts.map(([s, y]) => [sideX(s, y) + 0.0005, y, Z(s)]), r, pts.length * 6, 4, false, true), seam);
  const seg = (a, c, n = 10) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], c[0], i / n), lerp(a[1], c[1], i / n)]);
  line(seg([1.44, 1.31], [1.44, 0.96], 14)); line(seg([2.55, 1.315], [2.55, 0.42], 26)); line(seg([3.52, 1.32], [3.52, 0.8], 14).concat(seg([3.52, 0.78], [3.50, 0.72], 3)));
  line(seg([3.585, 1.33], [3.585, 0.98], 12), 0.0065);
  b.both(tube(Array.from({ length: 16 }, (_, i) => { const s = lerp(0.24, 1.40, i / 15); return [inner(s) - 0.012, shoulder(s) + 0.003, Z(s)]; }), 0.004, 40, 4), seam);
  for (const s of [2.34, 3.31]) { b.both(rbox(0.014, 0.075, 0.15, 0.03, 3), seam, { p: [sideX(s, 1.18) - 0.003, 1.182, Z(s)] }); b.both(rbox(0.034, 0.036, 0.265, 0.014, 3), paint, { p: [sideX(s, 1.18) + 0.022, 1.18, Z(s)] }); }
  { const c = [[3.74, 1.12], [3.99, 1.12], [3.99, 1.285], [3.74, 1.285]], p = roundPoly(c, 0.04, 4); b.both(tube([...p, p[0]].map(([s, y]) => [sideX(s, y) + 0.0005, y, Z(s)]), 0.0035, 60, 4, false, true), seam); }

  // ---- dark lower cladding: doors, ahead of the front wheel, behind the rear wheel
  const band = (s0, s1, y0, y1, o, mat = clad) => { b.both(sidePanel([...seg([s0, y0], [s1, y0], 14), ...seg([s1, y1], [s0, y1], 14)], o), mat); b.both(tube(seg([s0, y1], [s1, y1], 14).map(([s, y]) => [sideX(s, y) + o * 0.5, y, Z(s)]), o * 0.62, 20, 5), mat); };
  band(1.32, 3.70, 0.40, 0.645, 0.014); band(0.12, 0.40, 0.40, 0.772, 0.014); band(4.60, 5.42, 0.47, 0.69, 0.014);
  b.both(sidePanel(roundPoly([[1.62, 0.41], [3.40, 0.41], [3.26, 0.50], [1.76, 0.50]], 0.02, 3), 0.022), dkclad);
  line(seg([2.55, 0.64], [2.55, 0.42], 6).map(([s, y]) => [s, y]));
  b.both(rbox(0.17, 0.055, 2.16, 0.024, 3), clad, { p: [0.93, 0.355, Z(2.52)] }); for (let i = 0; i < 26; i++) b.both(box(0.11, 0.006, 0.022), dkclad, { p: [0.945, 0.384, Z(1.58 + i * 0.075)] });

  // ---- squared-off arch flares, liners and mudflaps
  for (const ax of [AX_F, AX_R]) {
    const N = 56, front = ax === AX_F, k = (a, rx, ry) => { const q = (Math.abs(Math.cos(a)) ** ARCH_N + Math.abs(Math.sin(a)) ** ARCH_N) ** (-1 / ARCH_N); return [Math.cos(a) * q * rx, Math.sin(a) * q * ry]; };
    const prof = [[-0.02, -0.05], [-0.012, 0.018], [0.012, 0.034], [0.075, 0.034], [0.125, 0.022], [0.138, 0.0], [0.138, -0.02]];
    b.both(outward(grid(N, prof.length, (i, j) => { const a = lerp(0, Math.PI, i / (N - 1)), [dx, dy] = k(a, AX + prof[j][0], AY + prof[j][0]); let s = clamp(ax + dx, 0.13, 5.38), y = R_TYRE + dy; if (i === 0 || i === N - 1) y = front === (i === 0) ? 0.36 : 0.5; return [sideX(s, clamp(y, 0.42, 1.05)) + prof[j][1], y, Z(s)]; }), 0, [1, 0, 0]), clad);
    b.both(outward(grid(30, 2, (i, j) => { const [dx, dy] = k(lerp(0, Math.PI, i / 29), AX, AY); return [j ? 0.93 : 0.5, R_TYRE + dy, Z(ax + dx)]; }), 0, [0, -1, 0]), M.dark);
    b.both(outward(grid(30, 2, (i, j) => { const [dx, dy] = k(lerp(0, Math.PI, i / 29), AX, AY); return [0.55, R_TYRE + dy * j, Z(ax + dx * j)]; }), 0, [1, 0, 0]), M.dark);
    b.both(rbox(0.24, 0.30, 0.018, 0.006), M.rubber, { p: [0.82, 0.40, Z(ax + AX + 0.02)], r: [-0.08, 0, 0] });
  }
  b.add(box(1.05, 0.22, 4.6), M.dark, { p: [0, 0.47, Z(2.75)] }).add(box(1.62, 0.12, 2.1), M.dark, { p: [0, 0.46, Z(2.5)] });
  b.both(tube([[0.42, 0.36, Z(0.4)], [0.42, 0.34, Z(2.6)], [0.42, 0.45, Z(5.2)]], 0.035, 12, 6), M.black);
  for (const a of [AX_F, AX_R]) b.add(cyl(0.042, 0.042, 1.5, 8), M.black, { r: [0, 0, Math.PI / 2], p: [0, 0.4, Z(a)] });

  // ---- mirrors
  b.both(rbox(0.15, 0.04, 0.09, 0.015), M.black, { p: [0.93, 1.375, Z(1.66)] });
  b.both(rbox(0.235, 0.18, 0.14, 0.055, 4), paint, { p: [1.055, 1.47, Z(1.63)], r: [0, -0.12, 0] }); b.both(rbox(0.225, 0.05, 0.145, 0.02), M.black, { p: [1.05, 1.395, Z(1.63)], r: [0, -0.12, 0] });
  b.both(rbox(0.195, 0.14, 0.01, 0.03), M.chrome, { p: [1.05, 1.475, Z(1.702)], r: [0, -0.12, 0] });

  // ---- tub
  const T0 = 3.62, T1 = 5.36, FL = 0.86;
  b.add(box(1.5, 0.03, T1 - T0), M.black, { p: [0, FL, Z((T0 + T1) / 2)] }); for (let i = -5; i <= 5; i++) b.add(box(0.05, 0.02, T1 - T0 - 0.05), M.plastic, { p: [i * 0.13, FL + 0.02, Z((T0 + T1) / 2)] });
  b.both(outward(grid(12, 5, (i, j) => { const s = lerp(3.60, 5.42, i / 11), y = shoulder(s), e = [[inner(s) + 0.012, y + 0.002], [inner(s), y + 0.012], [inner(s) - 0.09, y + 0.012], [0.765, y - 0.02], [0.75, FL]][j]; return [e[0], e[1], Z(s)]; }), 0, [-0.7, 1, 0]), dkclad);
  b.add(box(1.56, 0.5, 0.04), M.black, { p: [0, 1.11, Z(3.62)] }).add(rbox(1.62, 0.035, 0.08, 0.012), dkclad, { p: [0, 1.376, Z(3.635)] });
  // tailgate: light bar groove, embossed badge, sculpted lower step
  b.add(grid(45, 40, (i, j) => { const x = lerp(-0.86, 0.86, i / 44), y = lerp(0.70, 1.38, j / 39), a = Math.abs(x);
    const step = lerp(0.835, 0.775, smooth(0.50, 0.66, a)); return [x, y, Z(5.42 + 0.028 * (1 - (x / 0.88) ** 4) + 0.02 * smooth(step + 0.03, step - 0.01, y) + 0.012 * smooth(1.25, 1.27, y))]; }), paint);
  b.add(box(1.7, 0.52, 0.05), M.black, { p: [0, 1.11, Z(5.375)] }).add(rbox(1.70, 0.022, 0.10, 0.01), dkclad, { p: [0, 1.384, Z(5.40)] });
  b.both(outward(grid(6, 10, (i, j) => { const y = lerp(0.70, 1.33, j / 9), k = i / 5 * Math.PI / 2; return [lerp(sideX(5.42, y), 0.85, 1 - Math.cos(k)), y, Z(lerp(5.418, 5.436, Math.sin(k)))]; }), 0, [0.5, 0, 1]), paint);
  b.both(tube([[0.70, 0.71, Z(5.452)], [0.70, 1.37, Z(5.452)]], 0.004, 2, 4), seam);
  b.add(rbox(1.42, 0.052, 0.02, 0.006), M.gloss, { p: [0, 1.225, Z(5.449)] }).add(rbox(1.42, 0.034, 0.02, 0.008), M.tail, { p: [0, 1.225, Z(5.455)] });
  // wrap-round lamps with clear strips and dark ribs
  b.both(rbox(0.235, 0.43, 0.24, 0.03, 3), M.gloss, { p: [0.827, 1.045, Z(5.338)] }); b.both(rbox(0.21, 0.405, 0.24, 0.03, 3), red, { p: [0.846, 1.045, Z(5.347)] });
  for (const y of [1.145, 0.945]) b.both(rbox(0.213, 0.008, 0.243, 0.003, 1), std(0xf0c9b8, 0.3), { p: [0.846, y, Z(5.346)] }).both(rbox(0.213, 0.010, 0.243, 0.003, 1), M.gloss, { p: [0.846, y - 0.013, Z(5.347)] });
  for (let i = 0; i < 9; i++) b.both(rbox(0.105, 0.006, 0.02, 0.002, 1), std(0x5e090d, 0.4), { p: [0.795, 0.985 + i * 0.0165, Z(5.462)] });
  b.both(rbox(0.03, 0.40, 0.02, 0.008), M.tail, { p: [0.925, 1.045, Z(5.460)] });
  for (const g of badge('BYD', 0.135, 1.08, 0.006)) b.add(xf(g, { p: [0, 1.035, Z(5.447)] }), std(0x4a6d98, 0.3, 0.6));
  b.add(rbox(0.05, 0.035, 0.012, 0.006), M.black, { p: [0, 0.885, Z(5.456)] });
  // rear bumper: deep dark step with corner wraps
  b.add(rbox(1.90, 0.215, 0.22, 0.03, 3), clad, { p: [0, 0.585, Z(5.40)] }); b.add(rbox(1.0, 0.05, 0.10, 0.01), dkclad, { p: [0, 0.675, Z(5.49)] }).add(rbox(1.72, 0.12, 0.09, 0.03, 3), clad, { p: [0, 0.545, Z(5.495)] });
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) b.add(box(0.30, 0.006, 0.014), dkclad, { p: [e * 0.60, 0.695, Z(5.42 + i * 0.022)] });
  b.both(rbox(0.13, 0.032, 0.02, 0.006), M.tail, { p: [0.62, 0.545, Z(5.536)] }).both(rbox(0.06, 0.032, 0.02, 0.006), M.white, { p: [0.52, 0.545, Z(5.536)] });
  b.add(new THREE.PlaneGeometry(0.372, 0.115), PL, { p: [0, 0.72, Z(5.476)] });
  b.add(box(1.1, 0.07, 0.07), M.black, { p: [0, 0.40, Z(5.30)] }).add(box(0.06, 0.06, 0.32), M.black, { p: [0, 0.40, Z(5.42)] });
  b.add(cyl(0.018, 0.022, 0.06, 10), M.chrome, { p: [0, 0.435, Z(5.56)] }).add(sph(0.026, 12, 10), M.chrome, { p: [0, 0.47, Z(5.56)] });

  // ---- black blade roof rails, shark-fin aerial
  for (const e of [1, -1]) b.add(tube([[e * 0.665, 1.845, Z(2.0)], [e * 0.665, 1.905, Z(2.22)], [e * 0.665, 1.918, Z(2.8)], [e * 0.665, 1.905, Z(3.30)], [e * 0.665, 1.84, Z(3.44)]], 0.021, 40, 8), dkclad).add(rbox(0.035, 0.05, 0.16, 0.012), dkclad, { p: [e * 0.665, 1.872, Z(2.10)] }).add(rbox(0.035, 0.05, 0.12, 0.012), dkclad, { p: [e * 0.665, 1.872, Z(3.35)] });
  b.add(extrude(roundPoly([[0, 0], [0.17, 0], [0.14, 0.075], [0.11, 0.075]], 0.012, 3), 0.018, { bevel: 0.006 }), paint, { r: [0, -Math.PI / 2, 0], p: [0.009, 1.868, Z(3.26)] });

  // ---- camping gear in the tray
  b.add(rbox(0.62, 0.36, 0.40, 0.05), std(0x2a6fb0, 0.5), { p: [-0.34, 1.06, Z(4.62)] }).add(rbox(0.64, 0.09, 0.42, 0.035), M.white, { p: [-0.34, 1.26, Z(4.62)] });
  b.add(cyl(0.2, 0.2, 0.9, 16), std(0x6d7348, 0.95), { r: [0, 0, Math.PI / 2], p: [0.1, 1.08, Z(5.08)] }); for (const x of [-0.2, 0.4]) b.add(cyl(0.206, 0.206, 0.04, 16), M.brown, { r: [0, 0, Math.PI / 2], p: [x, 1.08, Z(5.08)] });
  b.add(rbox(0.36, 0.4, 0.2, 0.04), M.red, { p: [0.42, 1.07, Z(4.60)] });

  const car = b.build({ receive: true }), casters = new Set([paint, clad, dkclad, M.gloss, M.rubber]);
  for (const m of car.children) m.castShadow = casters.has(m.material); // trim adds nothing to the shadow but cost
  tidy(car, [paint, M.tail, M.lamp]);
  // ---- wheels (separate so they roll and steer)
  car.wheels = [];
  const rimMat = std(0x15171a, 0.35, 0.6), wb = new Builder();
  const faceMat = std(0x17191c, 0.3, 0.6); car.rims = [rimMat, faceMat]; wheelGeo(wb, { r: R_TYRE, w: 0.265, rim: 0.256, matRim: rimMat, matFace: faceMat, road: true }, [0, 0, 0]);
  const proto = wb.build(); for (const m of proto.children) m.castShadow = m.material === M.rubber; tidy(proto, car.rims);
  for (const [x, z, front] of [[-1, AX_F, 1], [1, AX_F, 1], [-1, AX_R, 0], [1, AX_R, 0]]) {
    const pivot = new THREE.Group(), w = proto.clone(); pivot.position.set(x * 0.83, R_TYRE, Z(z));
    if (x < 0) pivot.scale.x = -1;
    pivot.add(w); car.add(pivot); car.wheels.push({ pivot, spin: w, front, r: R_TYRE });
  }
  // brake lights brighten through this material
  car.brakeMat = M.tail; car.paint = paint;
  // crash damage, hidden until earned: a starred windscreen and a mucky nose
  { const k = new Builder(); screen(cabF, 0.16, 0.10, -1, 0.05, 0.03, 0.965, 0.012, CRACK(), k); car.crack = k.build({ cast: false }); const n = new Builder(); n.add(grid(25, 11, (i, j) => { const x = lerp(0.82, -0.82, i / 24), y = lerp(0.48, 1.22, j / 10); return [x, y, Z(faceS(x, y)) - 0.045]; }), GORE()); car.gore = n.build({ cast: false }); car.crack.visible = car.gore.visible = false; car.add(car.crack, car.gore); }
  car.roll = (dist, steer = 0) => { for (const w of car.wheels) { w.spin.rotation.x -= dist / w.r; if (w.front) w.pivot.rotation.y = -steer * (w.pivot.scale.x < 0 ? 1 : 1); } };
  return car;
}
