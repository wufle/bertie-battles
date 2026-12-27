// What happens when the rig meets the street: brick comes apart, steel bends, fences fold, glass goes everywhere. Slow and heavy, so most things take more than one go, and some never give.
import { THREE, clamp, lerp, smooth, tex, rng, tess } from './lib.js';
import { Mess, dent, mend } from './crash.js';
import { overlap } from './park.js';
import * as A from './audio.js';

const v = new THREE.Vector3(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), eu = new THREE.Euler(), R = (a = 1) => (Math.random() - 0.5) * 2 * a;
/** hp: how much of a hit (speed squared, added up) it takes to bring it down; none means it never comes down. hurt: what it does to the rig. at: height of the hit. reach: how wide a dent it leaves. */
const KIND = {
  letterbox: { hp: 3.6, hurt: 1.3, at: 0.7, reach: [0.55, 0.6, 0.6], did: ['cracked', 'flattened'] }, sign: { hp: 6.5, hurt: 0.8, at: 0.9, reach: [0.24, 0.9, 0.5], did: ['bent', 'flattened'] }, post: { hp: 7, hurt: 0.9, at: 0.9, reach: [0.26, 0.9, 0.5], did: ['bent', 'brought down'] },
  pole: { hurt: 2.6, at: 1, reach: [0.34, 1.1, 0.9], did: ['bent'], lean: 0.09 }, bin: { hp: 0.3, hurt: 0.2, at: 0.6, reach: [0.4, 0.4, 0.4], did: ['nudged', 'knocked over'] }, hedge: { hp: 6, hurt: 0.35, at: 0.8, reach: [0.7, 0.5, 0.4], did: ['squashed', 'flattened'] },
  tent: { hp: 3, hurt: 0.12, at: 0.7, reach: [0.5, 0.4, 0.3], did: ['squashed', 'flattened'] }, sapling: { hp: 11, hurt: 1.2, at: 0.8, reach: [0.4, 0.8, 0.6], did: ['bent', 'snapped'] }, tree: { hurt: 2.4, at: 0.9, reach: [0.5, 1, 0.9], did: ['shook'], lean: 0.07 }, fence: { hp: 13, hurt: 0.7, at: 1, reach: [0.9, 0.7, 0.5], did: ['buckled', 'flattened'] },
  scrub: { hurt: 0.5, at: 0.8, reach: [0.9, 0.4, 0.3], did: ['scraped'] }, cabin: { hurt: 2, at: 0.9, reach: [1.1, 0.7, 0.7], did: ['dented'] }, car: { hurt: 1.6, at: 0.8, reach: [1, 0.6, 0.8], did: ['dented'] }, van: { hurt: 1.5, at: 1, reach: [1, 0.8, 0.7], did: ['dented'] }, house: { hurt: 2.3, at: 0.85, reach: [1.1, 0.8, 0.8], did: ['cracked'] },
};
const GREEN = [0x4a662f, 0x35512b, 0x6f9c48], PAINT = { shark: [0x3f5b80, 0x2a2d31, 0x5c7ca6], bertie: [0xf0eee6, 0xf6c544, 0xec6a1c, 0xa9bd45] };

/** Fold everything above y0 over towards a world direction, like a steel post. angle is from straight, not from last time. */
export function kink(obj, y0, dx, dz, angle) {
  obj.updateMatrixWorld(true); inv.copy(obj.matrixWorld).invert(); const d = v.set(dx, 0, dz).transformDirection(inv).clone(), ax = new THREE.Vector3(d.z, 0, -d.x).normalize(), p = new THREE.Vector3(), n = new THREE.Vector3(), back = new THREE.Matrix4(), nm = new THREE.Matrix3(), nb = new THREE.Matrix3();
  obj.traverse(o => { if (!o.isMesh) return; const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, was = g.userData.was ||= [P.array.slice(), N.array.slice()]; m4.multiplyMatrices(inv, o.matrixWorld); back.copy(m4).invert(); nm.setFromMatrix4(m4); nb.setFromMatrix4(back);
    for (let i = 0; i < P.count; i++) { p.fromArray(was[0], i * 3).applyMatrix4(m4); q1.setFromAxisAngle(ax, angle * smooth(y0 - 0.2, y0 + 0.25, p.y)); p.y -= y0; p.applyQuaternion(q1); p.y += y0; p.applyMatrix4(back).toArray(P.array, i * 3); n.fromArray(was[1], i * 3).applyMatrix3(nm).applyQuaternion(q1).applyMatrix3(nb).normalize().toArray(N.array, i * 3); }
    P.needsUpdate = N.needsUpdate = true; }); obj.bent = true;
}

const inBox = (o, x, z, m = 0) => { const c = Math.cos(o.a || 0), s = Math.sin(o.a || 0), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c + dz * s) < o.hx + m && Math.abs(-dx * s + dz * c) < o.hz + m; };
const rim = b => { const c = Math.cos(b.a || 0), s = Math.sin(b.a || 0), out = [], nx = Math.max(1, Math.ceil(b.hx / 0.18)), nz = Math.max(1, Math.ceil(b.hz / 0.18)), put = (u, w) => out.push([b.x + u * c - w * s, b.z + u * s + w * c]); for (let i = -nx; i <= nx; i++) for (const e of [-1, 1]) put(b.hx * i / nx, e * b.hz); for (let i = 1 - nz; i < nz; i++) for (const e of [-1, 1]) put(e * b.hx, b.hz * i / nz); return out; };
/** Where rig box b touches o, and how fast that bit of the rig is moving (b0: the same box a frame ago). */
export function contact(b, o, b0, dt) {
  let L = rim(b).filter(p => inBox(o, ...p, 0.02)); if (!L.length) L = rim(o).filter(p => inBox(b, ...p, 0.02)); if (!L.length) L = [[o.x, o.z]]; const x = L.reduce((a, p) => a + p[0], 0) / L.length, z = L.reduce((a, p) => a + p[1], 0) / L.length;
  const c = Math.cos(b.a), s = Math.sin(b.a), u = (x - b.x) * c + (z - b.z) * s, w = -(x - b.x) * s + (z - b.z) * c, C = Math.cos(b0.a), S = Math.sin(b0.a), vx = (x - (b0.x + u * C - w * S)) / dt, vz = (z - (b0.z + u * S + w * C)) / dt, sp = Math.hypot(vx, vz); return { x, z, sp, dx: sp > 1e-3 ? vx / sp : 0, dz: sp > 1e-3 ? vz / sp : 1 };
}

/** Cracks that step along the mortar, with bricks missing in the middle. The canvas covers 2 m by 2 m, same as the wall. */
const wallTex = [0, 1, 2].map(k => { let t; return () => t ||= tex(512, 512, (c, w) => { const r = rng(7 + k), B = w / 8, H = w / 24, n = [0, 7, 17][k]; c.lineCap = 'round';
  for (let i = 0; i < 7 + k * 4; i++) { let x = 4 + Math.round(R(0.5 + k * 0.5)), y = 12 + Math.round(R(1 + k)), up = r() < 0.6 ? -1 : 1, dir = r() < 0.5 ? -1 : 1, px = x * B, py = y * H; const len = 5 + r() * (6 + k * 4); for (let j = 0; j < len; j++) { const nx = px + dir * B / 2 * (r() < 0.8 ? 1 : 0), ny = py + up * H; for (const [col, lw, o] of [['rgba(20,10,8,.9)', 4.2 * (1 - j / len) + 1.2, 0], ['rgba(255,235,215,.28)', 1, 2]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(px + o, py + o); c.lineTo(nx + o, py + o); c.lineTo(nx + o, ny + o); c.stroke(); } px = nx; py = ny; } }
  for (let i = 0; i < n; i++) { const j = 12 + Math.round(R(1.6 + k * 1.3)), x = (3.5 + R(0.6 + k * 0.55) + (j % 2) / 2) | 0, X = (x + (j % 2) / 2) * B, Y = j * H; c.fillStyle = '#120b09'; c.fillRect(X, Y, B, H); c.fillStyle = 'rgba(150,120,100,.45)'; c.fillRect(X, Y + H - 4, B, 4); c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(X, Y, B, 5); }
}); });
const paneTex = (() => { let t; return () => t ||= tex(256, 256, (c, w) => { c.fillStyle = '#07090b'; const r = rng(4), n = 26, p = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, d = w * (i % 2 ? 0.47 : 0.2 + r() * 0.2); p.push([w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d]); } c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fill(); c.strokeStyle = 'rgba(220,240,248,.9)'; c.lineWidth = 2; c.stroke(); c.lineWidth = 1.3; for (const [x, y] of p) { c.beginPath(); c.moveTo(x, y); c.lineTo(w / 2 + (x - w / 2) * 2.4, w / 2 + (y - w / 2) * 2.4 + R(9)); c.stroke(); } }); })();

const NBR = 230;
/** Loose bricks, blocks and offcuts that fall, bounce, slide and stay where they land. */
class Rubble {
  constructor(s) { this.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.92 }), NBR); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.setColorAt(0, new THREE.Color(1, 1, 1)); s.add(this.m); this.b = Array.from({ length: NBR }, () => ({ on: 0 })); this.i = 0; this.clear(); }
  clear() { for (let i = 0; i < NBR; i++) { this.b[i].on = 0; this.m.setMatrixAt(i, HIDE); } this.m.instanceMatrix.needsUpdate = true; }
  add(x, y, z, size, col, vel, yaw = 0) { const i = this.i = (this.i + 1) % NBR, k = 0.75 + Math.random() * 0.4; Object.assign(this.b[i], { on: 1, p: [x, y, z], s: size, v: vel, r: [0, yaw, 0], w: [R(3) + vel[2] * 1.4, R(3), R(3) - vel[0] * 1.4] }); this.m.setColorAt(i, new THREE.Color(col).multiplyScalar(k)); this.m.instanceColor.needsUpdate = true; }
  update(dt) { let any = false; this.b.forEach((b, i) => { if (b.on !== 1) return; any = true; const { p, v: u, r, w, s } = b; u[1] -= 9.8 * dt; for (let a = 0; a < 3; a++) { p[a] += u[a] * dt; r[a] += w[a] * dt; } const low = s[1] / 2 + 0.02; if (p[1] < low) { p[1] = low; if (u[1] < -1.2) { u[1] *= -0.24; for (let a = 0; a < 3; a++) w[a] *= 0.5; } else u[1] = 0; const f = Math.exp(-dt * 6), t = Math.min(1, dt * 12); u[0] *= f; u[2] *= f; w[1] *= f; for (const a of [0, 2]) { w[a] *= 1 - t; r[a] += (Math.round(r[a] / Math.PI) * Math.PI - r[a]) * t; } if (Math.hypot(u[0], u[2]) < 0.03 && !u[1]) b.on = 2; }
    this.m.setMatrixAt(i, m4.compose(v.set(...p), q1.setFromEuler(eu.set(...r)), new THREE.Vector3(...s))); }); if (any) this.m.instanceMatrix.needsUpdate = true; }
}

/** Keeps track of everything on the street that can be damaged. */
export class Breaker {
  constructor(scene, street) {
    Object.assign(this, street); this.scene = scene; const road = { at: (s, d, o = {}) => { o.x = d; o.z = -s; o.y = 0; o.a = o.pitch = 0; return o; }, land: () => 0 }; this.mess = new Mess(scene, road); this.rub = new Rubble(scene); this.marks = []; this.moving = new Set();
    for (const o of this.obs) if (o.k === 'car' || o.k === 'van') Breaker.soft(o.obj);
    for (const o of this.obs) { o.home = [o.x, o.z]; if (o.obj && o.k !== 'fence') { o.p0 = o.obj.position.clone(); o.q0 = o.obj.quaternion.clone(); o.s0 = o.obj.scale.clone(); } }
  }
  /** Cut a car's big flat panels up small enough to crumple. */
  static soft(obj) { obj.traverse(o => { if (o.isMesh) o.geometry = tess(o.geometry, 0.75); }); }
  reset() {
    this.mess.clear(); this.rub.clear(); this.moving.clear(); for (const m of this.marks) this.scene.remove(m); this.marks = []; this.broke = new Map(); this.alarm = 0; this.piles = [];
    for (const o of this.obs) { o.off = false; o.took = 0; [o.x, o.z] = o.home; o.go = o.fall = null; o.lean = 0; o.kin = null; if (o.p0) { o.obj.position.copy(o.p0); o.obj.quaternion.copy(o.q0); o.obj.scale.copy(o.s0); o.obj.visible = true; mend(o.obj); if (o.leg) mend(o.leg); } }
    mend(this.fences); mend(this.doors); for (const e of this.stones.list) { e.hit = 0; this.stone(e); } this.stones.mesh.instanceMatrix.needsUpdate = true; for (const f of this.plants) { f.list.forEach((e, i) => { e.hit = 0; f.mesh.setMatrixAt(i, f.at(e)); }); f.mesh.instanceMatrix.needsUpdate = true; }
  }
  bits(x, y, z, n, o = {}) { const { vx = 0, vz = 0, ...q } = o; this.mess.shards(-z, x, y, n, { vs: -vz, vd: vx, spread: 2.2, up: 2.4, ...q }); }
  glass(x, y, z, n, o = {}) { this.bits(x, y, z, n, { col: [0xd7ecf2, 0xa9ccd6, 0xf4fbff], size: 0.07, ...o }); A.S.glass(n); }
  dust(x, y, z, n, col = 0xc9b8a4) { this.mess.puff({ x, y, z }, n, { col, size: 0.35, grow: 1.1, life: 1.3, vel: [0, 0.5, 0], spread: 0.9, a: 0.4 }); }
  note(o, w) { this.broke.set(o.name, w); }
  /** Bend the rig's own bodywork where it touched. */
  bash(rig, c, y, reach, depth) { rig.updateMatrixWorld(true); const p = rig.worldToLocal(new THREE.Vector3(c.x, y, c.z)), d = v.set(-c.dx, 0, -c.dz).transformDirection(inv.copy(rig.matrixWorld).invert()); dent(rig, p.toArray(), Math.abs(d.x) > Math.abs(d.z) ? [reach[2], reach[1], reach[0]] : reach, d.toArray(), depth, 0.6); }
  /** The rig (which: 'shark' or 'bertie') has run into o at contact c. Returns what it did, how much it hurt, and whether the way is now clear. */
  hit(o, c, which, rig) {
    const K = o.hp ? { ...KIND[o.k], hp: o.hp } : KIND[o.k], E = c.sp * c.sp, p = clamp(c.sp / 4.6, 0, 1), { x, z, dx, dz } = c; if (c.sp < 0.45) { A.S.thud(); return { did: 'touched', hurt: 0, clear: false, soft: 1 }; }
    const was = o.took; o.took += E; const down = K.hp && o.took >= K.hp, far = K.hp ? clamp(o.took / K.hp, 0, 1) : clamp(o.took / 30, 0, 1), vel = { vx: dx * c.sp * 0.5, vz: dz * c.sp * 0.5 }; let did = K.did[down ? 1 : 0], what = o.name, hurt = K.hurt * E;
    if (o.k !== 'bin' || p > 0.5) { this.bash(rig, c, which === 'bertie' && K.at < 1 ? 0.95 : K.at, K.reach, (0.04 + p * 0.34) * clamp(K.hurt, 0.4, 1.5) * (which === 'bertie' ? 1.1 : 1)); if (p > 0.3 && K.hurt > 0.6) { this.bits(x, K.at, z, 2 + p * 9 | 0, { col: PAINT[which], size: 0.13, ...vel }); if (which === 'shark') this.glass(x, 0.8, z, 4 + p * 8 | 0, vel); } }
    if (K.hurt > 1) A.S.impact(0.25 + p * 0.6); else A.S.crash();
    switch (o.k) {
      case 'letterbox': { if (!down) { this.tilt(o, dx, dz, 0.05 + far * 0.16); this.bits(x, 0.8, z, 6, { col: [o.col], size: 0.07, ...vel }); this.dust(x, 0.7, z, 4); break; }
        o.obj.visible = false; const a = o.a || 0, C = Math.cos(a), S = Math.sin(a); if (o.bricks) for (const { p: [u, y, w], s, col } of o.bricks) { const t = y / 1.03, k = c.sp * (y < 0.1 ? 0.04 : 0.15 + t * 0.7); this.rub.add(o.x + u * C - w * S, y, o.z + u * S + w * C, s, col, [dx * k + R(0.3), 0.2 + t * 0.9 * Math.random(), dz * k + R(0.3)], -a); } else for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { const u = i % 2 ? 0.1 : -0.1, w = i < 2 ? 0.1 : -0.1, t = j / 9, k = c.sp * (j < 1 ? 0.05 : 0.25 + t * 0.75); this.rub.add(o.x + u * C - w * S, 0.06 + j * 0.11, o.z + u * S + w * C, [0.2, 0.1, 0.19], o.col, [dx * k + R(0.35), 0.3 + t * 0.9 * Math.random(), dz * k + R(0.35)], a); }
        if (o.cap) this.rub.add(o.x, 1.06, o.z, [0.5, 0.09, 0.5], o.cap, [dx * c.sp * 1.1, 1, dz * c.sp * 1.1], a); this.bits(x, 0.7, z, 14, { col: [0xf4f1e6, 0xe8e2d0, 0x3b6ea8], size: 0.15, up: 3.5, ...vel }); this.dust(o.x, 0.5, o.z, 16); this.pile(o, dx * 0.7, dz * 0.7, 0.75); break; }
      case 'sign': case 'post': kink(o.k === 'post' ? o.leg : o.obj, 0.3, dx, dz, down ? 1.42 : 0.15 + far * 0.75); if (o.k === 'post' && down) this.fall(o, 0.13, o.sx, o.sz); if (down) { this.pile(o, dx * 1.2, dz * 1.2, 0.5); A.S.scrape(0.6); } break;
      case 'pole': case 'tree': case 'sapling': { this.sway(o, dx, dz, down ? 1.45 : K.lean ? K.lean * far : 0.08 + far * 0.45, p, down); if (o.k !== 'pole') { this.bits(o.x, 2.6 * (o.size || 1), o.z, 10 + p * 24 | 0, { col: GREEN, size: 0.13, up: 1, spread: 1.6 }); this.bits(x, 0.8, z, 7, { col: [0x6b5a48, 0xcaa77c], size: 0.12, ...vel }); if (down) { A.S.scrape(0.4); this.pile(o, dx * 1.6, dz * 1.6, 1.2); } } else this.glass(o.x + dx, 6, o.z + dz, p > 0.6 ? 10 : 0, { up: 0 }); break; }
      case 'bin': { o.go = { vx: dx * (c.sp * 0.9 + 0.5), vz: dz * (c.sp * 0.9 + 0.5) }; this.moving.add(o); this.fall(o, 1.5, dx, dz); this.bits(x + dx, 0.6, z + dz, 16, { col: [0xe8e2d0, 0x3b8a4a, 0xc0392b, 0x2f6fb0, 0xd9c25a, 0x8a5a34], size: 0.17, up: 2.2, vx: dx * 2, vz: dz * 2 }); this.pile(o, dx, dz, 0.6); break; }
      case 'hedge': dent(o.obj, o.obj.worldToLocal(new THREE.Vector3(x, 1, z)).toArray(), [1.3, 1.6, 1.3], v.set(dx, -0.7, dz).transformDirection(inv.copy(o.obj.matrixWorld).invert()).toArray(), 0.25 + p * 0.5, 1.1); this.bits(x, 1, z, 22, { col: GREEN, size: 0.12, ...vel }); if (down) { o.obj.scale.y = 0.45; this.pile(o, 0, 0, 0.8); } break;
      case 'tent': dent(o.obj, o.obj.worldToLocal(new THREE.Vector3(x, 0.8, z)).toArray(), [1.3, 1.6, 1.3], v.set(dx, -0.6, dz).transformDirection(inv.copy(o.obj.matrixWorld).invert()).toArray(), 0.3 + p * 0.5, 1.1); this.bits(x, 0.6, z, 8, { col: [0xe9e4d2, 0xaeb4b8, 0xe07b39], size: 0.1, ...vel }); if (down) { o.obj.scale.y = 0.16; A.S.scrape(0.3); this.pile(o, 0, 0, 0.8); } break;
      case 'fence': { const s = down ? 1.7 : 0.16 + p * 0.55; dent(this.fences, [x, 1.75, z], [down ? 2.3 : 1.7, 1.85, down ? 2.3 : 1.7], [dx, down ? -0.95 : -0.12, dz], s, 1.7); A.S.scrape(0.5); if (down) this.pile(o, dx * 0.6, dz * 0.6, 0.9, 1.2); break; }
      case 'car': case 'van': { this.shove(o, c, p); break; }
      case 'house': { const f = this.face(o, x, z), g = this.feats.find(q => Math.hypot(q.x - f.x, q.z - f.z) < q.w / 2 + 0.25); if (g && g.k === 'garage') { dent(this.doors, [x, 0.95, z], [1.5, 1.25, 1.5], [dx, 0, dz], 0.1 + p * 0.45, 0.75); A.S.scrape(0.5); did = 'buckled'; what = o.name === 'your own house' ? 'your own garage door' : 'a garage door'; hurt *= 0.7; }
        else if (g && g.k === 'window' && (p > 0.25 || which === 'bertie')) { if (!this.marks.some(m => m.on === g)) this.mark(paneTex(), g.x + f.nx * 0.07, 1.45, g.z + f.nz * 0.07, f, g.w, 1.35).on = g; this.glass(g.x, 1.3, g.z, 34, { vx: f.nx * 1.5, vz: f.nz * 1.5 }); this.brick(o, f, x, z, p, E); did = 'smashed'; what = 'a window'; } else this.brick(o, f, x, z, p, E); break; }
    }
    this.note({ name: what }, did); return { did, what, hurt, clear: !!down };
  }
  /** Something else that got hit: a neighbour's moving car, or Bertie sitting on the drive. */
  crunch(obj, c, p, y = 0.8) { obj.updateMatrixWorld(true); const q = obj.worldToLocal(new THREE.Vector3(c.x, y, c.z)), d = v.set(c.dx, 0, c.dz).transformDirection(inv.copy(obj.matrixWorld).invert()); dent(obj, q.toArray(), [0.95, 0.65, 0.95], d.toArray(), 0.05 + p * 0.36, 0.7); }
  shove(o, c, p) { this.crunch(o.obj, c, p, o.k === 'van' ? 1.1 : 0.8); this.glass(c.x, 0.9, c.z, 6 + p * 16 | 0); const away = Math.hypot(o.x - o.home[0], o.z - o.home[1]), k = Math.max(0, 1 - away / 1.1); if (p > 0.25) { o.go = { vx: c.dx * c.sp * 0.5 * k, vz: c.dz * c.sp * 0.5 * k, w: ((c.x - o.x) * c.dz - (c.z - o.z) * c.dx) * -0.16 * p * k }; this.moving.add(o); } if (o.k === 'car' && p > 0.2 && this.alarm <= 0) { this.alarm = 7; this.beepAt = 0.4; } }
  /** Which wall of a house, where on it, and which way it faces. */
  face(o, x, z) { const C = Math.cos(o.a), S = Math.sin(o.a), u = (x - o.x) * C + (z - o.z) * S, w = -(x - o.x) * S + (z - o.z) * C, ex = o.hx - Math.abs(u), ez = o.hz - Math.abs(w), side = ex < ez, nu = side ? Math.sign(u) : 0, nw = side ? 0 : Math.sign(w), U = side ? nu * o.hx : clamp(u, 0.5 - o.hx, o.hx - 0.5), W = side ? clamp(w, 0.5 - o.hz, o.hz - 0.5) : nw * o.hz; return { x: o.x + U * C - W * S, z: o.z + U * S + W * C, nx: nu * C - nw * S, nz: nu * S + nw * C }; }
  mark(map, x, y, z, f, w, h) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); m.position.set(x, y, z); m.rotation.y = Math.atan2(f.nx, f.nz); m.receiveShadow = true; this.scene.add(m); this.marks.push(m); return m; }
  brick(o, f, x, z, p, E) { let m = this.marks.find(q => q.wall && Math.hypot(q.position.x - f.x, q.position.z - f.z) < 0.7); if (!m) { m = this.mark(wallTex[0](), f.x + f.nx * 0.015, 1.0, f.z + f.nz * 0.015, f, 2, 2); m.wall = 0.01; } m.wall += E; const k = m.wall > 11 ? 2 : m.wall > 3 ? 1 : 0; m.material.map = wallTex[k](); const n = [2, 8, 17][k] * (0.5 + p) | 0; for (let i = 0; i < n; i++) this.rub.add(f.x + f.nx * 0.12 + f.nz * R(0.6), 0.5 + Math.random() * 0.9, f.z + f.nz * 0.12 - f.nx * R(0.6), i % 3 ? [0.23, 0.076, 0.11] : [0.11, 0.076, 0.1], o.brick, [f.nx * (0.4 + Math.random()) + R(0.4), 0.4, f.nz * (0.4 + Math.random()) + R(0.4)], R(3)); this.dust(f.x + f.nx * 0.3, 1, f.z + f.nz * 0.3, 8 + p * 16 | 0); }
  // ---- things that lean, sway and fall
  tilt(o, dx, dz, a) { q1.setFromAxisAngle(v.set(dz, 0, -dx).normalize(), a); o.obj.quaternion.copy(q1).multiply(o.q0); o.lean = a; }
  sway(o, dx, dz, to, p, down) { o.kin = { dx, dz, from: o.lean || 0, to, t: 0, amp: (o.k === 'pole' ? 0.02 : 0.06) * p, down }; this.moving.add(o); }
  fall(o, to, dx, dz) { o.kin = { dx, dz, from: 0, to, t: 0, amp: 0, down: 1 }; this.moving.add(o); }
  pile(o, ox, oz, r, bump = 1) { this.piles.push({ x: o.x + ox, z: o.z + oz, hx: Math.max(r, o.hx), hz: Math.max(r, o.hz), a: o.a || 0, bump }); }
  /** Is the rig on top of something it knocked over? */
  over(B) { return this.piles.some(p => B.some(b => overlap(b, p))); }
  stone(e, m = null) { this.stones.mesh.setMatrixAt(e.i, m || m4.compose(v.set(e.x, 0.14, e.z), q1.setFromEuler(eu.set(0, e.yaw, 0)), new THREE.Vector3(0.2, e.h, e.l))); }
  /** Wheels in a garden: flatten what's growing, knock the edging about. Returns how hard the jolt was. */
  garden(W, dx, dz, sp) {
    let jolt = 0; for (const [x, z] of W) { for (const e of this.stones.list) if (!e.hit && Math.hypot(e.x - x, e.z - z) < 0.36 && sp > 0.3) { e.hit = 1; const k = Math.min(0.45, 0.12 + sp * 0.09); this.stone(e, m4.compose(v.set(e.x + dx * k + R(0.08), e.h * 0.2, e.z + dz * k + R(0.08)), q1.setFromEuler(eu.set(R(0.35), e.yaw + R(0.5), R(0.7))), new THREE.Vector3(0.2, e.h * 0.9, e.l * 0.94))); this.stones.mesh.instanceMatrix.needsUpdate = true; this.bits(e.x, 0.3, e.z, 5, { col: [0xd8c296, 0x6b4a34], size: 0.08 }); jolt = Math.max(jolt, e.h > 0.5 ? 1 : 0.45); }
      for (const f of this.plants) f.list.forEach((e, i) => { if (e.hit || Math.hypot(e[0] - x, e[1] - z) > 0.42) return; e.hit = 1; f.mesh.setMatrixAt(i, m4.copy(f.at(e)).multiply(new THREE.Matrix4().makeScale(1.25, 0.16, 1.25))); f.mesh.instanceMatrix.needsUpdate = true; this.bits(e[0], 0.2, e[1], 4, { col: f.cols, size: 0.07 }); this.flat = (this.flat || 0) + 1; }); }
    return jolt;
  }
  update(dt, px) {
    this.mess.update(dt, -1e9, px); this.rub.update(dt);
    for (const o of this.moving) { let busy = false; if (o.go) { const g = o.go, sp = Math.hypot(g.vx, g.vz), k = Math.max(0, 1 - dt * 5.5 / Math.max(sp, 0.01)); o.x += g.vx * dt; o.z += g.vz * dt; o.obj.position.x = o.p0.x + o.x - o.home[0]; o.obj.position.z = o.p0.z + o.z - o.home[1]; if (g.w) { o.obj.rotateY(-g.w * dt * k); o.a += g.w * dt * k; } g.vx *= k; g.vz *= k; if (sp > 0.02) busy = true; else o.go = null; }
      const s = o.kin; if (s) { s.t += dt; let a; if (s.down) { s.w = (s.w || 0.6) + 7 * Math.sin((s.a || 0) + 0.25) * dt; s.a = Math.min(s.to, (s.a ?? s.from) + s.w * dt); a = s.a; if (a >= s.to && !s.done) { s.done = 1; A.S.thud(); this.dust(o.x + s.dx * s.to, 0.2, o.z + s.dz * s.to, 8); } if (s.done) o.kin = null; else busy = true; } else { const k = Math.min(1, s.t * 7); a = lerp(s.from, s.to, k) + Math.sin(s.t * 11) * s.amp * Math.exp(-s.t * 1.9); if (s.t < 3) busy = true; else o.kin = null; }
        const yaw = o.obj.quaternion; if (o.go || o.k === 'bin') { q1.setFromAxisAngle(v.set(s.dz, 0, -s.dx).normalize(), a); yaw.copy(q1).multiply(o.q0); o.obj.position.y = o.p0.y + Math.sin(a) * 0.27; } else this.tilt(o, s.dx, s.dz, a); }
      if (!busy) this.moving.delete(o); }
    if (this.alarm > 0) { this.alarm -= dt; this.beepAt -= dt; if (this.beepAt < 0) { this.beepAt = 0.62; A.S.alarm(); } }
  }
}
export const list = broke => { const w = [...broke].map(([n, d]) => `${d} ${n}`); return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0] || ''; };
