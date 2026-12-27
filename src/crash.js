// Crashes: bent panels, flying bits, skid marks, smoke, and what the rig does once the driver has lost it.
import { prefs } from './prefs.js';
import { THREE, clamp, lerp, smooth, tex, rng } from './lib.js';

const v = new THREE.Vector3(), v2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), q4 = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), R = (a = 1) => (Math.random() - 0.5) * 2 * a;
const wob = (x, y, z) => Math.sin(x * 7.3 + y * 4.1) * Math.sin(z * 6.7 + x * 2.3) * 0.6 + Math.sin(y * 13.1 + z * 11.7 + x * 9.1) * 0.4; // same answer for the same point, so seams stay shut

const spun = obj => { const s = new Set(); for (const w of obj.wheels || []) (w.pivot || w).traverse(o => s.add(o)); return s; };
/** Push the bodywork in around p (in obj's own metres). r: [x, y, z] reach; dir: which way it goes; depth: metres at the middle. */
export function dent(obj, p, r, dir, depth, limit = 0.95) {
  const skip = spun(obj); obj.updateMatrixWorld(true); inv.copy(obj.matrixWorld).invert();
  obj.traverse(o => {
    if (!o.isMesh || skip.has(o)) return; let g = o.geometry; m4.multiplyMatrices(inv, o.matrixWorld);
    if (g.userData.welded) { // bent metal needs its corners apart
      const e = m4.elements, A = g.attributes.position.array; let hit = false; for (let j = 0; j < A.length && !hit; j += 3) { const X = A[j], Y = A[j + 1], Z = A[j + 2], a = (e[0] * X + e[4] * Y + e[8] * Z + e[12] - p[0]) / r[0], b = (e[1] * X + e[5] * Y + e[9] * Z + e[13] - p[1]) / r[1], c = (e[2] * X + e[6] * Y + e[10] * Z + e[14] - p[2]) / r[2]; hit = a * a + b * b + c * c < 1; }
      if (!hit) return; const was = g; g = o.geometry = g.toNonIndexed(); g.userData.from = was;
    }
    const P = g.attributes.position, A = P.array, N = g.attributes.normal, e = m4.elements, flat = !g.index, moved = flat && new Uint8Array(P.count / 3 | 0); let any = false;
    for (let i = 0; i < P.count; i++) {
      const j = i * 3, X = A[j], Y = A[j + 1], Z = A[j + 2], x = e[0] * X + e[4] * Y + e[8] * Z + e[12], y = e[1] * X + e[5] * Y + e[9] * Z + e[13], z = e[2] * X + e[6] * Y + e[10] * Z + e[14];
      const a = (x - p[0]) / r[0], b = (y - p[1]) / r[1], c = (z - p[2]) / r[2], d = a * a + b * b + c * c; if (d >= 1) continue;
      if (!any) { any = true; g.userData.was ||= [A.slice(), N.array.slice()]; } const was = g.userData.was[0], w = (1 - d) * (1 - d * 0.35), n = wob(x, y, z), k = depth * w * (1 + n * 0.38), s = depth * w * 0.3;
      A[j] = was[j] + clamp(X + dir[0] * k + s * wob(y, z, x) - was[j], -limit, limit); A[j + 1] = Math.max(0.12, was[j + 1] + clamp(Y + dir[1] * k + s * Math.abs(n) * (y > 0.8 ? 1.5 : -0.4) - was[j + 1], -limit, limit)); A[j + 2] = was[j + 2] + clamp(Z + dir[2] * k + s * wob(z, x, y) - was[j + 2], -limit, limit); if (flat) moved[i / 3 | 0] = 1;
    }
    if (!any) return; P.needsUpdate = true;
    if (!flat) g.computeVertexNormals(); else { const B = N.array; for (let t = 0; t < moved.length; t++) if (moved[t]) { const j = t * 9, ax = A[j + 3] - A[j], ay = A[j + 4] - A[j + 1], az = A[j + 5] - A[j + 2], bx = A[j + 6] - A[j], by = A[j + 7] - A[j + 1], bz = A[j + 8] - A[j + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; for (let i = 0; i < 9; i += 3) { const nx = B[j + i] * 0.35 + x * 0.65, ny = B[j + i + 1] * 0.35 + y * 0.65, nz = B[j + i + 2] * 0.35 + z * 0.65, q = Math.hypot(nx, ny, nz) || 1; B[j + i] = nx / q; B[j + i + 1] = ny / q; B[j + i + 2] = nz / q; } } }
    N.needsUpdate = true; obj.bent = true;
  });
}
/** Panel beater: put every vertex back. */
export function mend(obj) { if (obj.crack) obj.crack.visible = false; if (obj.gore) obj.gore.visible = false; if (!obj.bent) return; obj.bent = false; obj.traverse(o => { if (o.isMesh && o.geometry.userData.from) { const g = o.geometry; o.geometry = g.userData.from; g.dispose(); } const w = o.isMesh && o.geometry.userData.was; if (w) { o.geometry.attributes.position.array.set(w[0]); o.geometry.attributes.normal.array.set(w[1]); o.geometry.attributes.position.needsUpdate = o.geometry.attributes.normal.needsUpdate = true; } }); }

/** One step of something tall being tipped over. o: { roll, rv }; past the balance point it goes, and lands on its side. Returns the landing speed on impact. */
export function tip(o, dt, balance = 0.72) {
  const a = Math.abs(o.roll), s = Math.sign(o.roll || o.rv || 1); if (a < 1e-4 && Math.abs(o.rv) < 1e-3) return 0; o.rv += s * (a < balance ? -5.5 * (0.35 + (balance - a)) : 9 * Math.sin(a - balance) + 0.6) * dt; o.roll += o.rv * dt;
  if (Math.sign(o.roll) !== s && a < balance) { o.roll = 0; o.rv *= -0.25; if (Math.abs(o.rv) < 0.25) o.rv = 0; return 0; }
  if (Math.abs(o.roll) >= Math.PI / 2) { const hit = Math.abs(o.rv); o.roll = s * Math.PI / 2; o.rv = hit > 0.7 ? -s * hit * 0.2 : 0; return hit; } return 0;
}

const splat = seed => tex(256, 256, (c, w) => { const r = rng(seed); c.clearRect(0, 0, w, w); for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = r() ** 2 * 104, q = lerp(26, 2, d / 104) * (0.5 + r()); c.fillStyle = `rgba(${70 + r() * 34},${4 + r() * 8},6,${0.55 + r() * 0.4})`; c.beginPath(); c.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, q * (1 + d / 60), q, a, 0, 7); c.fill(); } });
export const GORE = () => new THREE.MeshStandardMaterial({ map: splat(5), transparent: true, roughness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
export const CRACK = () => new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: tex(1024, 512, (c, w, h) => { cracks(c, w, h, w * 0.62, h * 0.45); cracks(c, w, h, w * 0.3, h * 0.6); }) });
/** Star cracks with rings, as drawn on the windscreen and over the driver's-eye view. */
export function cracks(c, w, h, x, y, seed = 3) {
  const r = rng(seed), n = 19, L = Math.max(w, h) * 0.62, A = Array.from({ length: n }, (_, i) => (i + r() * 0.7) / n * 6.283), arm = A.map(a => { const p = [[x, y]]; let q = a; for (let k = 1; k <= 9; k++) { q += (r() - 0.5) * 0.24; const d = L * (k / 9) ** 1.5; p.push([x + Math.cos(q) * d, y + Math.sin(q) * d]); } return p; });
  c.lineCap = 'round'; for (const [col, off] of [['rgba(20,28,34,.5)', 1.6], ['rgba(240,248,252,.85)', 0]]) { c.strokeStyle = col; for (const p of arm) { const end = 4 + Math.floor(r() * 6); for (let k = 1; k <= end; k++) { c.lineWidth = lerp(3.2, 0.7, k / 9); c.beginPath(); c.moveTo(p[k - 1][0] + off, p[k - 1][1] + off); c.lineTo(p[k][0] + off, p[k][1] + off); c.stroke(); } } for (let k = 1; k < 6; k++) for (let i = 0; i < n; i++) if (r() < 0.72 - k * 0.09) { const a = arm[i][k], b = arm[(i + 1) % n][k]; c.lineWidth = 1.4; c.beginPath(); c.moveTo(a[0] + off, a[1] + off); c.lineTo(b[0] + off, b[1] + off); c.stroke(); } }
  const g = c.createRadialGradient(x, y, 0, x, y, L * 0.12); g.addColorStop(0, 'rgba(240,248,252,.8)'); g.addColorStop(1, 'rgba(240,248,252,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
}

const NP = 420, NB = 170, NS = 340, ND = 14;
/** Everything loose: smoke, sparks, blood, feathers, glass, bits of trim, skid marks and stains. */
export class Mess {
  constructor(scene, road) {
    this.scene = scene; this.road = road; this.o = {}; const g = new THREE.BufferGeometry(), F = (n, k) => new THREE.BufferAttribute(new Float32Array(n * k), k);
    g.setAttribute('position', F(NP, 3)); g.setAttribute('tint', F(NP, 4)); g.setAttribute('size', F(NP, 1)); this.g = g; this.p = Array.from({ length: NP }, () => ({ t: 0 })); this.pi = 0;
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 500 } }, vertexShader: 'attribute vec4 tint;attribute float size;uniform float px;varying vec4 vT;void main(){vT=tint;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(420.,size*px/max(.4,-m.z));}', fragmentShader: 'varying vec4 vT;void main(){float d=length(gl_PointCoord-.5)*2.;float a=vT.a*smoothstep(1.,.25,d);if(a<.01)discard;gl_FragColor=vec4(vT.rgb,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    const shard = new THREE.BufferGeometry(); shard.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.4, 0.5, 0.06, -0.25, 0.1, 0.02, 0.5, -0.5, 0, -0.4, 0.1, 0.02, 0.5, -0.45, 0.12, 0.2], 3)); shard.computeVertexNormals();
    this.bits = new THREE.InstancedMesh(shard, new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide }), NB); this.bits.castShadow = true; this.b = Array.from({ length: NB }, () => ({ on: 0 })); this.bi = 0; this.bits.setColorAt(0, new THREE.Color(1, 1, 1));
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.skids = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ color: 0x0b0b0c, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), NS); this.si = 0;
    this.stains = Array.from({ length: ND }, (_, i) => { const s = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ map: splat(11 + i % 3), transparent: true, roughness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); s.visible = false; scene.add(s); return s; }); this.di = 0;
    for (const o of [this.points, this.bits, this.skids]) { o.frustumCulled = false; scene.add(o); } this.skids.renderOrder = 1; this.clear();
  }
  clear() { this.skids.count = 0; for (const q of this.p) q.t = 0; for (let i = 0; i < NB; i++) { this.b[i].on = 0; this.bits.setMatrixAt(i, HIDE); } for (let i = 0; i < NS; i++) this.skids.setMatrixAt(i, HIDE); for (const s of this.stains) s.visible = false; this.bits.instanceMatrix.needsUpdate = this.skids.instanceMatrix.needsUpdate = true; this.g.attributes.tint.array.fill(0); this.g.attributes.tint.needsUpdate = true; }
  /** Puff of n particles at world point at. o: col, size, grow, life, vel, spread, g (gravity), drag, a (opacity) */
  puff(at, n, { col = 0xbfc3c6, size = 0.6, grow = 1.2, life = 1.2, vel = [0, 1, 0], spread = 1, g = 0, drag = 1.2, a = 0.5, jit = 0.2 } = {}) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const q = this.p[this.pi = (this.pi + 1) % NP]; Object.assign(q, { t: 1, life: life * (0.6 + Math.random() * 0.8), x: at.x + R(jit), y: at.y + R(jit), z: at.z + R(jit), vx: vel[0] + R(spread), vy: vel[1] + R(spread), vz: vel[2] + R(spread), s: size * (0.6 + Math.random() * 0.8), grow, g, drag, a, c, k: 0.85 + Math.random() * 0.3 }); } }
  sparks(at, n, vel = [0, 2, 0]) { this.puff(at, n, { col: 0xffb347, size: 0.11, grow: -0.05, life: 0.5, vel, spread: 6, g: 14, drag: 0.4, a: 1 }); }
  /** Throw n bits from road position (s, d, y). */
  shards(s, d, y, n, { col = [0x2a2d31], size = 0.2, vs = 0, vd = 0, up = 4, spread = 5 } = {}) { const C = new THREE.Color(); for (let i = 0; i < n; i++) { const k = this.bi = (this.bi + 1) % NB, q = this.b[k]; Object.assign(q, { on: 1, s: s + R(0.5), d: d + R(0.6), y: y + R(0.3), vs: vs * (0.6 + Math.random() * 0.6) + R(spread), vd: vd + R(spread * 0.7), vy: up * (0.3 + Math.random()), z: size * (0.4 + Math.random() * 1.2), r: [R(3), R(3), R(3)], w: [R(14), R(14), R(14)] }); this.bits.setColorAt(k, C.set(col[i % col.length])); } this.bits.instanceColor.needsUpdate = true; }
  glass(s, d, y, n, o = {}) { this.shards(s, d, y, n, { col: [0xd7ecf2, 0xa9ccd6, 0xf4fbff], size: 0.075, up: 5, ...o }); }
  lay(s, d) { const f = this.road.at(s, d, this.o); return Math.abs(d) > 4.8 ? Math.max(this.road.land(s, d), f.y - 1) : f.y; }
  skid(s, d, yaw, w = 0.26, l = 0.5) { const y = this.lay(s, d), f = this.o, k = this.si = (this.si + 1) % NS; this.skids.count = Math.max(this.skids.count, k + 1); this.skids.setMatrixAt(k, m4.compose(v.set(f.x, y + 0.025, f.z), q4.setFromEuler(eu.set(f.pitch, -(f.a + yaw), 0, 'YXZ')), v2.set(w, 1, l))); this.skids.instanceMatrix.needsUpdate = true; }
  stain(s, d, w, l, yaw = 0) { if (!prefs.gore) return; const y = this.lay(s, d), f = this.o, m = this.stains[this.di = (this.di + 1) % ND]; m.visible = true; m.at = s; m.position.set(f.x, y + 0.03 + this.di * 0.0012, f.z); m.rotation.set(f.pitch, -(f.a + yaw), 0, 'YXZ'); m.scale.set(w, 1, l); }
  update(dt, S, px) {
    const P = this.g.attributes.position.array, T = this.g.attributes.tint.array, Z = this.g.attributes.size.array; this.points.material.uniforms.px.value = px; let live = false;
    if (this.fog || this.p.some(q => q.t > 0)) for (let i = 0; i < NP; i++) { const q = this.p[i]; if (q.t <= 0) { T[i * 4 + 3] = 0; continue; } live = true; q.t -= dt / q.life; const k = Math.exp(-q.drag * dt); q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.s = Math.max(0.02, q.s + q.grow * dt); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; Z[i] = q.s; T[i * 4] = q.c.r * q.k; T[i * 4 + 1] = q.c.g * q.k; T[i * 4 + 2] = q.c.b * q.k; T[i * 4 + 3] = q.a * clamp(q.t * 1.6, 0, 1); }
    if (live || this.fog) for (const k of ['position', 'tint', 'size']) this.g.attributes[k].needsUpdate = true; this.points.visible = this.fog = live; this.skids.visible = this.skids.count > 0;
    let dirty = false, loose = false; for (let i = 0; i < NB; i++) { const q = this.b[i]; if (!q.on) continue; loose = true; if (q.s < S - 45) { q.on = 0; this.bits.setMatrixAt(i, HIDE); dirty = true; continue; } if (q.on === 2) continue; dirty = true;
      q.vy -= 12 * dt; q.y += q.vy * dt; q.s += q.vs * dt; q.d += q.vd * dt; for (let a = 0; a < 3; a++) q.r[a] += q.w[a] * dt; if (q.y < 0.02) { q.y = 0.02; if (q.vy < -1.6) { q.vy *= -0.34; q.vs *= 0.6; q.vd *= 0.6; } else { q.vy = 0; const f = Math.exp(-dt * 5); q.vs *= f; q.vd *= f; q.r[0] *= f; q.r[2] *= f; for (let a = 0; a < 3; a++) q.w[a] *= f; if (Math.abs(q.vs) + Math.abs(q.vd) < 0.15) q.on = 2; } }
      const y = this.lay(q.s, q.d); this.bits.setMatrixAt(i, m4.compose(v.set(this.o.x, y + q.y + 0.02, this.o.z), q4.setFromEuler(eu.set(...q.r, 'XYZ')), v2.setScalar(q.z))); }
    this.bits.visible = loose; if (dirty) this.bits.instanceMatrix.needsUpdate = true; for (const s of this.stains) if (s.visible && s.at < S - 45) s.visible = false;
  }
}

const BODY = { roo: [0.8, 0.24], emu: [1.05, 0.32], cow: [1.12, 0.4] };
/** An animal after the bullbar: thrown, bounces, slides, stays down. */
export function toss(e, vs, vd, vy) { const [h] = BODY[e.type]; e.rag = { h, y: h, vs, vd, vy, yaw: e.yaw, r: 0, p: 0, wr: R(3) + Math.sign(vd || 1) * -6, wp: -3 - Math.random() * 5, side: Math.sign(vd || 1) * -1 }; e.vs = e.vd = 0; }
export function ragdoll(e, dt, road, o, land) {
  const g = e.rag, low = BODY[e.type][1]; let thump = 0; g.vy -= 12.3 * dt; g.y += g.vy * dt; e.s += g.vs * dt; e.d += g.vd * dt; g.r += g.wr * dt; g.p += g.wp * dt;
  if (g.y < low) { g.y = low; if (g.vy < -1.5) { thump = -g.vy; g.vy *= -0.28; g.wr *= 0.5; g.wp *= 0.3; } else g.vy = 0; const sp = Math.hypot(g.vs, g.vd), k = Math.max(0, 1 - dt * 8.5 / Math.max(sp, 0.1)); g.vs *= k; g.vd *= k; const want = Math.round((g.r - g.side * Math.PI / 2) / 6.283) * 6.283 + g.side * Math.PI / 2, t = Math.min(1, dt * 7); g.r += (want - g.r) * t; g.p += (Math.round(g.p / 6.283) * 6.283 - g.p) * t; g.wr *= 1 - t; g.wp *= 1 - t; }
  const f = road.at(e.s, e.d, o), y = Math.abs(e.d) > 5 ? land(e.s, e.d) : f.y; e.obj.rotation.set(g.p, -(f.a + g.yaw), g.r, 'YXZ'); v.set(0, g.h, 0).applyEuler(e.obj.rotation); e.obj.position.set(f.x - v.x, y + g.y - v.y, f.z - v.z); return thump;
}
/** World sideways shift for something w metres half-wide rolled over its bottom edge: [right, up]. */
export const edge = (roll, w) => { const p = -Math.sign(roll) * w; return [p - p * Math.cos(roll), -p * Math.sin(roll)]; };
