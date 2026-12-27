// Keeps the picture smooth by itself: slower devices get fewer pixels, then simpler light, then a steady 30 frames a second. No setting for it.
import { THREE, clamp, tex } from './lib.js';
import { plain } from './world.js';

/** From best to cheapest. px: most pixels to draw. plain: no sun shadows, simple ground and bushes. half: a steady 30 a second. thin: fewer far-off bushes. */
export const LEVELS = [{ px: 2.4e6 }, { px: 1.15e6 }, { px: 1.15e6, plain: true }, { px: 0.8e6, plain: true }, { px: 1.15e6, plain: true, half: true }, { px: 0.55e6, plain: true, half: true, thin: true }];
const SETTLE = 40, LOOK = 60, same = { south: 'drive' };

export class Quality {
  constructor(G, store) {
    this.G = G; this.store = store; this.level = 0; this.last = {}; this.wait = SETTLE; this.n = this.slow = 0;
    // remembered between launches, but each launch tries one step nicer in case it was only a hot day
    for (const [k, v] of Object.entries(store.get('smooth', {}))) this.last[k] = clamp(v - 1, 0, LEVELS.length - 1);
    const soft = tex(64, 128, (c, w, h) => { const im = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = Math.min(1, (1 - Math.abs(x / (w - 1) * 2 - 1)) * 2.4) * Math.min(1, (1 - Math.abs(y / (h - 1) * 2 - 1)) * 5); im.data[(y * w + x) * 4 + 3] = 255 * a * a * (3 - 2 * a); } c.putImageData(im, 0, 0); });
    const mat = new THREE.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.blobs = [['shark', 2.5, 6.0, 0], ['bertie', 2.6, 5.6, 3.7]].map(([id, w, l, z]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(0, 0.045, z), mat); m.rotation.order = 'YXZ'; return { id, m }; });
  }
  get now() { return LEVELS[this.level]; }
  get dpr() { return this.ratio(this.now); }
  ratio(l) { return Math.min(devicePixelRatio || 1, 2, Math.sqrt(l.px / Math.max(1, innerWidth * innerHeight))); }
  /** A stage has just opened: start from what it needed last time, or near what the others needed. */
  open(name) { this.key = same[name] || name; const v = Object.values(this.last); this.set(this.last[this.key] ?? (v.length ? Math.max(0, Math.max(...v) - 1) : 0)); }
  set(level) {
    this.level = level; this.wait = SETTLE; this.n = this.slow = 0; const q = this.now, s = this.G.cur; if (!s) return;
    s.scene.traverse(o => { if (!o.isDirectionalLight) return; o.userData.sun ??= o.castShadow; o.castShadow = o.userData.sun && !q.plain; }); if (s.road) s.road.simple(!!q.plain, !!q.thin); else this.simple(s.scene, !!q.plain); this.G.resize();
  }
  /** Swap a yard's rough materials for ones with plain light, or back. The Shark and Bertie keep theirs. */
  simple(scene, on) {
    if (!!scene.userData.plain === on) return; scene.userData.plain = on; const all = this.swaps ||= new Map(), amb = this.amb ||= { value: 0 }, rig = [this.G.shark, this.G.bertie];
    const go = o => { if (rig.includes(o)) return; if (o.isMesh) { if (!on) { if (o.userData.fine) { if (o.material === all.get(o.userData.fine)) o.material = o.userData.fine; o.userData.fine = null; } } else { const m = o.material; if (m.type === 'MeshStandardMaterial' && m.roughness >= 0.85 && m.metalness < 0.1 && !m.normalMap && !m.bumpMap) { if (!all.has(m)) all.set(m, plain(m, amb)); o.userData.fine = m; o.material = all.get(m); } } } for (const c of o.children) go(c); }; go(scene);
  }
  /** Is it too soon to draw again? On a device that can't keep up, an even 30 a second looks far smoother than a ragged 40. */
  skip(raw) { return !!this.now.half && raw < 0.029; }
  /** Judge each second or so of play. raw: seconds since the last frame. */
  tick(raw) {
    if (this.wait > 0) { this.wait--; return; } const half = !!this.now.half; this.n++; if (raw > (half ? 0.042 : 0.024)) this.slow++; if (this.n < LOOK) return;
    const bad = this.slow > LOOK * 0.4; this.n = this.slow = 0; if (!bad) return; let to = this.level + 1;
    while (to < LEVELS.length && !LEVELS[to].half && !!LEVELS[to].plain === !!this.now.plain && this.ratio(LEVELS[to]) > this.dpr - 0.04) to++; // nothing to gain on a small screen
    if (to >= LEVELS.length) return; this.set(to); this.last[this.key] = to; this.store.set('smooth', this.last);
  }
  /** Soft patches under the rig stand in for the sun's shadow when that's off. */
  ground() {
    const s = this.G.cur?.scene, on = !!this.now.plain; if (s && this.amb) this.amb.value = s.environmentIntensity; const T = s?.userData.tufts; if (T) { const e = this.G.cur.cam.position, d = on ? 55 : 85; for (const t of T) t.visible = Math.hypot(t.boundingSphere.center.x - e.x, t.boundingSphere.center.z - e.z) - t.boundingSphere.radius < d; } for (const { id, m } of this.blobs) { const o = this.G[id], up = on && s && o.parent === s && Math.abs(o.rotation.z) < 0.3; m.visible = !!up; if (!up) continue; if (m.parent !== s) s.add(m); m.position.copy(o.position); m.rotation.set(o.rotation.x, o.rotation.y, 0); }
  }
}
