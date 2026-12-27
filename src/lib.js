// Shared geometry, texture and material helpers.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { THREE };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Smooth interpolation through [x,y] keys (monotone x). */
export function curve(keys) {
  return x => {
    if (x <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (x <= keys[i][0]) {
      const [x0, y0] = keys[i - 1], [x1, y1] = keys[i];
      const m = j => {
        if (j <= 0 || j >= keys.length - 1) return 0;
        const a = (keys[j][1] - keys[j - 1][1]) / (keys[j][0] - keys[j - 1][0]);
        const b = (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]);
        return a * b <= 0 ? 0 : 2 * a * b / (a + b);
      };
      const h = x1 - x0, t = (x - x0) / h, m0 = m(i - 1) * h, m1 = m(i) * h;
      return (2*t*t*t - 3*t*t + 1) * y0 + (t*t*t - 2*t*t + t) * m0 + (3*t*t - 2*t*t*t) * y1 + (t*t*t - t*t) * m1;
    }
    return keys[keys.length - 1][1];
  };
}

// ---------- geometry ----------
/** Surface from fn(i,j)->[x,y,z] over nu x nv points. flip reverses winding. */
export function grid(nu, nv, fn, flip = false) {
  const p = [], uv = [], idx = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    p.push(...fn(i, j)); uv.push(i / (nu - 1), j / (nv - 1));
  }
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) {
    const a = i * nv + j, b = a + nv, c = b + 1, d = a + 1;
    flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const rbox = (w, h, d, r = 0.02, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (r0, r1, h, n = 16, open = false) => new THREE.CylinderGeometry(r0, r1, h, n, 1, open);
export const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
const V = p => new THREE.Vector3(p[0], p[1], p[2]);
export function tube(pts, r = 0.02, seg = 0, n = 6, closed = false, straight = false) {
  let c;
  if (straight) { c = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(V(pts[i - 1]), V(pts[i]))); }
  else c = new THREE.CatmullRomCurve3(pts.map(V), closed, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(c, seg || pts.length * 5, r, n, closed);
}
/** Organic limb: tube through pts with a radius per point, rounded at the ends. */
export function limb(pts, radii, n = 9, seg = 0) {
  const c = new THREE.CatmullRomCurve3(pts.map(V)); const S = seg || pts.length * 4;
  const rad = curve(radii.map((r, i) => [i / (radii.length - 1), r]));
  const fr = c.computeFrenetFrames(S, false), P = [], N = [];
  for (let i = 0; i <= S; i++) { P.push(c.getPoint(i / S)); }
  const g = grid(S + 3, n + 1, (i, j) => {
    const k = clamp(i - 1, 0, S), end = i === 0 || i === S + 2, r = end ? 1e-4 : rad(k / S);
    const a = j / n * Math.PI * 2, q = P[k], t = fr.tangents[k];
    const o = i === 0 ? -rad(0) * 0.6 : i === S + 2 ? rad(1) * 0.6 : 0;
    const x = Math.cos(a) * r, y = Math.sin(a) * r, A = fr.normals[k], B = fr.binormals[k];
    return [q.x + A.x * x + B.x * y + t.x * o, q.y + A.y * x + B.y * y + t.y * o, q.z + A.z * x + B.z * y + t.z * o];
  }, true);
  return g;
}
export function shape(pts, holes = []) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  return s;
}
/** Round the corners of a polygon. r may be a number or one per corner. */
export function roundPoly(pts, r, n = 6) {
  const out = [];
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const R = Array.isArray(r) ? r[i] : r;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const k = Math.min(R, la / 2.05, lb / 2.05);
    if (k < 1e-4) { out.push(p); return; }
    const A = [p[0] + (a[0] - p[0]) / la * k, p[1] + (a[1] - p[1]) / la * k];
    const B = [p[0] + (b[0] - p[0]) / lb * k, p[1] + (b[1] - p[1]) / lb * k];
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t;
      out.push([u*u*A[0] + 2*u*t*p[0] + t*t*B[0], u*u*A[1] + 2*u*t*p[1] + t*t*B[1]]); }
  });
  return out;
}
export const rectPts = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export function extrude(pts, depth, { bevel = 0, holes = [], seg = 2 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape(pts, holes), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: seg, curveSegments: 8 });
  return g;
}
export function xf(g, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
  g.applyMatrix4(m);
  if (m.determinant() < 0) flipWinding(g);
  return g;
}
function flipWinding(g) {
  if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
  else for (const k of Object.keys(g.attributes)) { const at = g.attributes[k], n = at.itemSize, a = at.array;
    for (let i = 0; i < a.length; i += n * 3) for (let j = 0; j < n; j++) { const t = a[i + j]; a[i + j] = a[i + n + j]; a[i + n + j] = t; } }
}
/** Make an open surface face away from point c (or along direction dir). */
export function outward(g, c, dir) {
  g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal; let sum = 0;
  for (let i = 0; i < P.count; i++) { const n = [N.getX(i), N.getY(i), N.getZ(i)];
    sum += dir ? n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] : n[0] * (P.getX(i) - c[0]) + n[1] * (P.getY(i) - c[1]) + n[2] * (P.getZ(i) - c[2]); }
  if (sum < 0) { flipWinding(g); g.computeVertexNormals(); }
  return g;
}
/** Split big flat triangles until no edge is longer than max, so the panel can be dented. */
export function tess(g, max = 0.3) {
  const q = g.index ? g.toNonIndexed() : g, K = Object.keys(q.attributes), out = Object.fromEntries(K.map(k => [k, []])), mid = (a, b) => Object.fromEntries(K.map(k => [k, a[k].map((v, i) => (v + b[k][i]) / 2)]));
  const go = t => { let best = max, e = -1; for (let i = 0; i < 3; i++) { const a = t[i].position, b = t[(i + 1) % 3].position, d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d > best) { best = d; e = i; } } if (e < 0) { for (const v of t) for (const k of K) out[k].push(...v[k]); return; } const a = t[e], b = t[(e + 1) % 3], c = t[(e + 2) % 3], m = mid(a, b); go([a, m, c]); go([m, b, c]); };
  const n = q.attributes.position.count; for (let i = 0; i < n; i += 3) go([0, 1, 2].map(j => Object.fromEntries(K.map(k => { const A = q.attributes[k], s = A.itemSize; return [k, Array.from(A.array.slice((i + j) * s, (i + j + 1) * s))]; }))));
  const r = new THREE.BufferGeometry(); for (const k of K) r.setAttribute(k, new THREE.Float32BufferAttribute(out[k], q.attributes[k].itemSize)); return r;
}
export const mirrorX = g => xf(g.clone(), { s: [-1, 1, 1] });

/** Share corners that are the same, so the graphics chip works each one out once instead of up to six times. Marked, so a dent can take it apart again. */
export function weld(g) {
  if (g.index) return g; const A = Object.values(g.attributes), n = g.attributes.position.count, size = 2 ** Math.ceil(Math.log2(n * 1.6 + 8)), slot = new Int32Array(size).fill(-1), idx = new Uint32Array(n), from = new Uint32Array(n); let c = 0;
  const S = A.map(a => a.itemSize), W = S.reduce((a, b) => a + b, 0), Q = new Int32Array(n * W); { let o = 0; A.forEach((a, j) => { const k = S[j], p = a.array; for (let i = 0; i < n; i++) for (let q = 0; q < k; q++) Q[i * W + o + q] = Math.round(p[i * k + q] * 8192); o += k; }); }
  for (let i = 0; i < n; i++) {
    let h = 17; const b = i * W; for (let q = 0; q < W; q++) h = Math.imul(h ^ Q[b + q], 0x5bd1e995) + (h >>> 13); h = (h ^ (h >>> 15)) & (size - 1);
    for (;;) { const s = slot[h]; if (s < 0) { slot[h] = c; from[c] = i; idx[i] = c++; break; } const e = from[s] * W; let q = 0; while (q < W && Q[e + q] === Q[b + q]) q++; if (q === W) { idx[i] = s; break; } h = (h + 1) & (size - 1); }
  }
  if (c > n * 0.8) return g; const out = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], z = a.itemSize, p = new Float32Array(c * z); for (let i = 0; i < c; i++) for (let q = 0; q < z; q++) p[i * z + q] = a.array[from[i] * z + q]; out.setAttribute(k, new THREE.BufferAttribute(p, z)); }
  out.setIndex(new THREE.BufferAttribute(c < 65535 ? new Uint16Array(idx) : idx, 1)); out.userData.welded = true; return out;
}
const MAPS = ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'aoMap'];
/** Join a group's plain one-colour meshes into as few as possible, with the colours in the corners. keep: materials that get changed later. */
export function tidy(grp, keep = []) {
  const sets = new Map();
  for (const m of [...grp.children]) {
    const q = m.material; if (!m.isMesh || m.children.length || keep.includes(q) || q.type !== 'MeshStandardMaterial' || q.transparent || q.vertexColors || q.side !== THREE.FrontSide || q.polygonOffset || q.emissive.getHex() || MAPS.some(k => q[k])) continue;
    const soft = q.metalness < 0.25, k = [m.castShadow, m.receiveShadow, soft ? 's' + Math.round(q.roughness * 5) : q.roughness.toFixed(2) + q.metalness.toFixed(2), q.envMapIntensity].join(); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(m);
  }
  for (const L of sets.values()) { if (L.length < 2) continue; const q = L[0].material, mean = f => L.reduce((a, m) => a + f(m.material), 0) / L.length, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: mean(x => x.roughness), metalness: mean(x => x.metalness), envMapIntensity: q.envMapIntensity });
    const g = mergeGeometries(L.map(m => { m.updateMatrix(); const c = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); return paint(c.applyMatrix4(m.matrix), m.material.color); }), false), o = new THREE.Mesh(weld(g), mat); o.castShadow = L[0].castShadow; o.receiveShadow = L[0].receiveShadow; for (const m of L) grp.remove(m); grp.add(o); }
  return grp;
}
/** tidy() for a whole model or scene: every group's own plain meshes are joined, and the groups themselves still move freely. */
export function tidyAll(root, skip = []) { const L = []; root.traverse(o => { if (o.isGroup) L.push(o); }); for (const g of L) { let p = g; while (p && !skip.includes(p)) p = p.parent; if (!p) tidy(g); } }
/** Collects geometry per material and bakes it down to one mesh per material. */
export class Builder {
  constructor() { this.parts = new Map(); }
  add(g, mat, t) {
    if (t) xf(g, t);
    let q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k);
    if (mat.vertexColors && !q.attributes.color) paint(q, 0xffffff);
    if (!mat.vertexColors && q.attributes.color) q.deleteAttribute('color');
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(q);
    return this;
  }
  /** Add the part and its mirror image in x. */
  both(g, mat, t) { if (t) xf(g, t); this.add(mirrorX(g), mat); return this.add(g, mat); }
  build({ cast = true, receive = false } = {}) {
    const grp = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const m = new THREE.Mesh(weld(mergeGeometries(list, false)), mat);
      m.castShadow = cast && !mat.transparent; m.receiveShadow = receive; grp.add(m);
    }
    return grp;
  }
  /** One geometry with the material colours baked into vertices (cheap props, instancing). */
  bake() {
    const all = [];
    for (const [mat, list] of this.parts) for (const g of list) { if (!mat.vertexColors) paint(g, mat.color); all.push(g); }
    return weld(mergeGeometries(all, false));
  }
}
export function paint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export const vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

// ---------- textures ----------
export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c;
}
export function tex(w, h, draw, { repeat, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
export const std = (color, roughness = 0.7, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const matCache = {};
/** Common shared materials by name. */
export const M = new Proxy({}, { get: (_, k) => matCache[k] ||= {
  black: () => std(0x0c0d0f, 0.55), gloss: () => std(0x050608, 0.12, 0.3), rubber: () => std(0x17171a, 0.92),
  plastic: () => std(0x1b1d20, 0.75), chrome: () => std(0xd8dce0, 0.18, 1), alloy: () => std(0xb4b9bf, 0.32, 0.85),
  galv: () => std(0xa8adb0, 0.5, 0.6), white: () => std(0xf1efe8, 0.5), cream: () => std(0xe9dfbd, 0.55),
  glass: () => std(0x1a242c, 0.06, 0.6, { envMapIntensity: 1.7 }), dark: () => std(0x08090a, 0.95),
  lamp: () => std(0xffffff, 0.3, 0, { emissive: 0xf4f8ff, emissiveIntensity: 1.6 }),
  tail: () => std(0xb3080c, 0.25, 0.1, { emissive: 0xff1410, emissiveIntensity: 0.7 }),
  amber: () => std(0xff8a14, 0.3, 0, { emissive: 0xff6a00, emissiveIntensity: 0.45 }),
  lens: () => std(0x9fb2c4, 0.05, 0.9), brown: () => std(0x4a3a34, 0.55, 0.15), red: () => std(0xb82218, 0.5),
}[k]() });
