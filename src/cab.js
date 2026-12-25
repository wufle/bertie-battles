// The driver's seat: a cabin to sit in, wing mirrors that really reflect, and the reversing camera for finding the coupling.
import { THREE, Builder, M, box, rbox, tube, cyl, std, clamp, lerp } from './lib.js';
import { el, hud, onTap } from './ui.js';
import { S as SFX } from './audio.js';

/** How far right of centre the driver's straight-ahead sits, as a share of the screen, so the passenger side shows. */
const SHIFT = 0.1, NAMES = { left: 'Left mirror', right: 'Right mirror', rear: 'Reversing camera' };
const EYE = [0.37, 1.74, -0.1], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
/** Just what the driver can see from the inside. Right-hand drive, of course. */
function interior() {
  const g = new THREE.Group(), b = new Builder(), dash = std(0x23262a, 0.85), pad = std(0x32363b, 0.9), lin = std(0x9a9a94, 0.95), trim = std(0x8e959b, 0.4, 0.5);
  b.add(rbox(1.62, 0.2, 0.62, 0.07, 3), dash, { p: [0, 1.12, -1.08] }).add(rbox(1.6, 0.34, 0.2, 0.05), pad, { p: [0, 0.96, -0.82] }).add(rbox(1.5, 0.018, 0.02, 0.006), trim, { p: [0, 1.09, -0.735] }).add(rbox(0.46, 0.09, 0.26, 0.04, 3), dash, { p: [0.37, 1.235, -0.9] });
  b.add(rbox(1.56, 0.16, 0.3, 0.05, 3), dash, { p: [0, 1.245, -1.26], r: [0.12, 0, 0] });
  b.add(rbox(0.27, 0.085, 0.012, 0.01), std(0x0c1420, 0.2, 0.2, { emissive: 0x17406a, emissiveIntensity: 0.7 }), { p: [0.37, 1.225, -0.765] }); for (const x of [-0.6, -0.42, 0.68]) b.add(rbox(0.13, 0.06, 0.02, 0.01), M.black, { p: [x, 1.14, -0.76] });
  for (const s of [-1, 1]) { b.add(tube([[s * 0.86, 1.24, -1.36], [s * 0.79, 1.68, -0.9], [s * 0.71, 2.0, -0.44]], 0.036, 14, 8), dash).add(tube([[s * 0.71, 2.0, -0.44], [s * 0.73, 2.03, 0.1], [s * 0.73, 2.0, 0.8]], 0.034, 8, 8), lin).add(rbox(0.1, 0.09, 1.7, 0.035), dash, { p: [s * 0.88, 1.235, -0.5] }).add(box(0.05, 0.6, 1.6), pad, { p: [s * 0.9, 0.92, -0.45] }); }
  b.add(rbox(1.4, 0.07, 0.1, 0.03), lin, { p: [0, 2.04, -0.42] }).add(box(1.4, 0.02, 1.5), lin, { p: [0, 2.07, 0.33] }).add(rbox(0.36, 0.13, 0.02, 0.01), lin, { p: [0.37, 2.0, -0.4], r: [0.5, 0, 0] }).add(rbox(0.36, 0.13, 0.02, 0.01), lin, { p: [-0.37, 2.0, -0.4], r: [0.5, 0, 0] });
  b.add(rbox(0.25, 0.075, 0.025, 0.02, 3), M.black, { p: [0, 1.92, -0.62], r: [0, -0.3, 0] }).add(rbox(0.23, 0.058, 0.006, 0.01), M.lens, { p: [0.004, 1.92, -0.606], r: [0, -0.3, 0] }).add(cyl(0.01, 0.01, 0.1, 6), M.black, { p: [0, 1.99, -0.59] });
  // seats: yours on the right, an empty one beside it, so there's something to see when you look round
  for (const x of [-0.37, 0.37]) b.add(rbox(0.5, 0.14, 0.5, 0.06, 3), pad, { p: [x, 0.86, 0.02] }).add(rbox(0.48, 0.56, 0.13, 0.06, 3), pad, { p: [x, 1.17, 0.33], r: [0.18, 0, 0] });
  g.add(b.build({ cast: false })); const w = new THREE.Group(), k = new Builder(); k.add(new THREE.TorusGeometry(0.188, 0.0165, 10, 40), M.black).add(rbox(0.13, 0.095, 0.04, 0.03, 3), pad, { p: [0, -0.005, 0] }).add(rbox(0.3, 0.032, 0.02, 0.01), dash, { p: [0, 0.01, 0] }).add(rbox(0.032, 0.16, 0.02, 0.01), dash, { p: [0, -0.1, 0] }).add(rbox(0.05, 0.012, 0.006, 0.003), M.chrome, { p: [0, 0.002, 0.022] });
  w.add(k.build({ cast: false })); const col = new THREE.Group(); col.position.set(0.37, 1.25, -0.63); col.rotation.x = -0.42; col.add(w); g.add(col); g.wheel = w; return g;
}
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const glass = flip => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { map: { value: null }, sz: { value: new THREE.Vector2(1, 1) }, r: { value: 14 } }, vertexShader: VS, fragmentShader: `uniform sampler2D map;uniform vec2 sz;uniform float r;varying vec2 vUv;void main(){vec2 p=abs(vUv-.5)*sz-(sz*.5-r);if(length(max(p,0.))>r)discard;vec3 c=texture2D(map,vec2(${flip ? '1.-vUv.x' : 'vUv.x'},vUv.y)).rgb;gl_FragColor=vec4(c*.96,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });

/** Which things a scene can ask for: 'road', 'yard' (reversing: bigger mirrors, dipped to the ground) and rear (the reversing camera). */
export class Cab {
  constructor(G) {
    this.G = G; this.room = interior(); this.room.visible = false; this.look = 0; this.n = 0; this.scene = new THREE.Scene(); this.ortho = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    this.on = false; this.yaw = this.tilt = this.hy = this.ht = 0; this.drag(G.renderer.domElement);
    this.panes = ['left', 'right', 'rear'].map((id, i) => { const rt = new THREE.WebGLRenderTarget(i < 2 ? 576 : 512, i < 2 ? 384 : 320, { type: THREE.HalfFloatType, samples: 2 }), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glass(true)); m.material.uniforms.map.value = rt.texture; m.frustumCulled = false; this.scene.add(m); return { id, rt, m, cam: new THREE.PerspectiveCamera(40, 1.5, 0.05, 700), rect: null }; });
  }
  /** Tap a mirror to make it bigger. While it's big, tap it to shrink it or tap the cross to put it away; a tab brings it back. */
  size(p, to) { if (to === 'big') for (const o of this.panes) if (o !== p && o.size === 'big') this.size(o, 'small'); p.size = to; p.el.className = `mirror ${p.id} ${this.kind} ${to}`; p.el.setAttribute('aria-label', NAMES[p.id] + (to === 'off' ? ', hidden. Show it' : to === 'big' ? '. Make it smaller' : '. Make it bigger')); p.rect = null; const all = this.G.panes(); all[this.kind] = { ...all[this.kind], [p.id]: to === 'off' ? 'off' : 'small' }; this.G.panes(all); }
  /** Drag anywhere clear of the controls to turn your head. Eyes go back to the road when you let go; in the yard they stay put. */
  drag(dom) {
    let id = null, x = 0, y = 0; dom.addEventListener('pointerdown', ev => { if (id !== null || !this.on) return; id = ev.pointerId; x = ev.clientX; y = ev.clientY; this.held = true; try { dom.setPointerCapture(id); } catch { /* synthetic */ } });
    dom.addEventListener('pointermove', ev => { if (ev.pointerId !== id) return; const k = 5.5 / Math.min(innerWidth, 900); this.yaw = clamp(this.yaw + (ev.clientX - x) * k, -2.9, 2.6); this.tilt = clamp(this.tilt - (ev.clientY - y) * k * 0.7, -0.45, 0.4); x = ev.clientX; y = ev.clientY; });
    const up = ev => { if (ev.pointerId !== id) return; id = null; this.held = false; if (this.kind === 'road' || Math.abs(this.yaw) < 0.25) this.yaw = this.tilt = 0; }; dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up);
  }
  /** One tap to look out the back, one to face the front. */
  turn() { const away = Math.abs(this.yaw) > 0.25; this.yaw = away ? 0 : -2.72; this.tilt = away ? 0 : -0.06; SFX.tap(); }
  /** Frames for the mirrors. Call after the stage has drawn its own controls. */
  ui(kind) { this.kind = kind; for (const p of this.panes) { p.el = el('div', `mirror ${p.id} ${kind}`, `<span>${NAMES[p.id]}</span><button class="x" aria-label="Hide ${NAMES[p.id].toLowerCase()}">✕</button>`); p.el.setAttribute('role', 'button'); onTap(p.el, () => { SFX.tap(); this.size(p, p.size === 'small' ? 'big' : 'small'); }); onTap(p.el.querySelector('.x'), () => { SFX.tap(); this.size(p, 'off'); }); hud().prepend(p.el); this.size(p, this.G.panes()[kind]?.[p.id] || 'small'); }
    this.look = this.dip = this.yaw = this.tilt = this.hy = this.ht = 0; this.held = false; this.back = null; if (kind === 'yard') { this.back = onTap(el('button', 'lookback', 'Look back', hud()), () => this.turn()); } }
  /** Put the camera behind the wheel. steer: road wheel angle, rev: going backwards. */
  sit(cam, steer, rev, dt) {
    const S = this.G.shark; if (this.room.parent !== S) S.add(this.room); S.updateMatrixWorld(); this.look += (clamp(steer * (rev ? 0 : 0.55), -0.4, 0.4) - this.look) * Math.min(1, dt * 3); this.dip += ((rev ? 1 : 0) - this.dip) * Math.min(1, dt * 3);
    // head: quick, but not instant. Looking round, you lean towards the middle of the cab
    const h = Math.min(1, dt * (this.held ? 18 : 9)); this.hy += (this.yaw - this.hy) * h; this.ht += (this.tilt - this.ht) * h; const far = clamp((Math.abs(this.hy) - 0.9) / 1.4, 0, 1); if (this.back) { const t = Math.abs(this.yaw) > 0.25 ? 'Look ahead' : 'Look back'; if (this.back.textContent !== t) this.back.textContent = t; }
    cam.position.copy(S.localToWorld(v.set(EYE[0] - (this.hy < 0 ? far * 0.3 : -far * 0.42), EYE[1] + far * 0.04, EYE[2]))); cam.quaternion.copy(S.quaternion).multiply(q.setFromEuler(e.set(lerp(-0.13, -0.16, far) + this.ht, -this.look * (1 - far) - this.hy, 0, 'YXZ'))); const fov = clamp(64 / Math.min(1, cam.aspect / 1.5), 64, 88); const W = innerWidth, H = innerHeight, sx = Math.round(-W * SHIFT * (1 - far)); if (cam.view?.offsetX !== sx || cam.view.fullWidth !== W || cam.view.fullHeight !== H || !cam.view.enabled) cam.setViewOffset(W, H, sx, 0, W, H); if (cam.fov !== fov || cam.near !== 0.12) { cam.fov = fov; cam.near = 0.12; cam.updateProjectionMatrix(); } this.room.wheel.rotation.z = -steer * 4.2;
  }
  stand(cam, fov, near) { if (cam.view?.enabled) cam.clearViewOffset(); if (cam.near !== near) { cam.near = near; if (fov) cam.fov = fov; cam.updateProjectionMatrix(); } }
  aim(p) {
    const S = this.G.shark, side = p.id === 'left' ? -1 : 1, yard = this.kind === 'yard';
    if (p.id === 'rear') { p.cam.position.copy(S.localToWorld(v.set(0, 1.12, 2.8))); p.cam.quaternion.copy(S.quaternion).multiply(q.setFromEuler(e.set(-0.98, Math.PI, 0, 'YXZ'))); p.cam.fov = 102; }
    else { p.cam.position.copy(S.localToWorld(v.set(side * 1.3, 1.5, -1.05))); p.cam.quaternion.copy(S.quaternion).multiply(q.setFromEuler(e.set(yard ? lerp(-0.12, -0.2, this.dip) : -0.075, Math.PI + side * (yard ? 0.3 : 0.2), 0, 'YXZ'))); p.cam.fov = yard ? 50 : 33; }
    p.cam.aspect = p.rect.w / p.rect.h; p.cam.updateProjectionMatrix();
  }
  /** Draw the world, then whatever is in the mirrors over the top. */
  render(R, scene, cam, rear) {
    const S = this.G.shark, W = innerWidth, H = innerHeight, live = this.panes.filter(p => (p.id !== 'rear' || rear) && p.el?.isConnected && p.size !== 'off'), key = W + 'x' + H + rear; S.updateMatrixWorld(true);
    for (const p of this.panes) { const on = live.includes(p); p.m.visible = on; if (p.el) p.el.style.display = on || (p.size === 'off' && (p.id !== 'rear' || rear)) ? '' : 'none'; if (on && (!p.rect || p.key !== key)) { p.key = key; const r = p.el.getBoundingClientRect(), k = 3; p.rect = { x: r.left + k, y: r.top + k, w: r.width - 2 * k, h: r.height - 2 * k }; p.m.scale.set(p.rect.w, p.rect.h, 1); p.m.position.set(p.rect.x + p.rect.w / 2, H - p.rect.y - p.rect.h / 2, 0); p.m.material.uniforms.sz.value.set(p.rect.w, p.rect.h); p.fresh = 1; } }
    // one mirror a frame is plenty, and keeps older phones happy
    const auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; this.room.visible = false; const turn = live[this.n++ % live.length]; for (const p of live) if (p === turn || p.fresh) { p.fresh = 0; this.aim(p); R.setRenderTarget(p.rt); R.render(scene, p.cam); } R.setRenderTarget(null); R.shadowMap.autoUpdate = auto;
    this.room.visible = true; R.render(scene, cam); this.room.visible = false; const c = this.ortho; if (c.right !== W || c.top !== H) { c.right = W; c.top = H; c.updateProjectionMatrix(); } R.autoClear = false; R.render(this.scene, c); R.autoClear = true;
  }
}
