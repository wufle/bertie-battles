// The driver's seat: a cabin to sit in, wing mirrors that really reflect, and the reversing camera for finding the coupling.
import { THREE, clamp, lerp } from './lib.js';
import { makeCabin, makeKid, SEATS } from './cabin.js';
import { el, hud, onTap } from './ui.js';
import { S as SFX } from './audio.js';

/** How far right of centre the driver's straight-ahead sits, as a share of the screen, so the passenger side shows. */
const SHIFT = 0.1, NAMES = { left: 'Left mirror', right: 'Right mirror', rear: 'Reversing camera' };
const EYE = [0.37, 1.63, 0.02], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const glass = flip => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { map: { value: null }, sz: { value: new THREE.Vector2(1, 1) }, r: { value: 14 } }, vertexShader: VS, fragmentShader: `uniform sampler2D map;uniform vec2 sz;uniform float r;varying vec2 vUv;void main(){vec2 p=abs(vUv-.5)*sz-(sz*.5-r);if(length(max(p,0.))>r)discard;vec3 c=texture2D(map,vec2(${flip ? '1.-vUv.x' : 'vUv.x'},vUv.y)).rgb;gl_FragColor=vec4(c*.96,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });

/** Which things a scene can ask for: 'road', 'yard' (reversing: bigger mirrors, dipped to the ground) and rear (the reversing camera). */
export class Cab {
  constructor(G) {
    this.G = G; this.room = makeCabin(); this.girls = [makeKid({ hair: 0x7a4a2a, shirt: 0x1c7f8c, bow: 0xf6c544, tail: true }), makeKid({ hair: 0x94602f, shirt: 0x7d4fa3, bow: 0xec6a9c })]; this.girls.forEach((g, i) => { g.position.set(...SEATS[i]); g.scale.setScalar(0.92); this.room.add(g); }); this.time = 0; this.room.visible = false; this.look = 0; this.n = 0; this.scene = new THREE.Scene(); this.ortho = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    this.on = false; this.yaw = this.tilt = this.hy = this.ht = 0; this.drag(G.renderer.domElement);
    this.panes = ['left', 'right', 'rear'].map((id, i) => { const rt = new THREE.WebGLRenderTarget(i < 2 ? 576 : 512, i < 2 ? 384 : 320, { type: THREE.HalfFloatType, samples: 2 }), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glass(true)); m.material.uniforms.map.value = rt.texture; m.frustumCulled = false; this.scene.add(m); return { id, rt, m, cam: new THREE.PerspectiveCamera(40, 1.5, 0.05, 700), rect: null }; });
  }
  /** Tap a mirror to make it bigger. While it's big, tap it to shrink it or tap the cross to put it away; a tab brings it back. */
  size(p, to) { if (to === 'big') for (const o of this.panes) if (o !== p && o.size === 'big') this.size(o, 'small'); p.size = to; p.el.className = `mirror ${p.id} ${this.kind} ${to}`; p.el.setAttribute('aria-label', NAMES[p.id] + (to === 'off' ? ', hidden. Show it' : to === 'big' ? '. Make it smaller' : '. Make it bigger')); p.rect = null; const all = this.G.panes(); all[this.kind] = { ...all[this.kind], [p.id]: to === 'off' ? 'off' : 'small' }; this.G.panes(all); }
  /** Drag anywhere clear of the controls to turn your head. Eyes go back to the road when you let go; in the yard they stay put. */
  drag(dom) {
    let id = null, x = 0, y = 0, far = 0; dom.addEventListener('pointerdown', ev => { if (id !== null || !this.on) return; id = ev.pointerId; x = ev.clientX; y = ev.clientY; far = 0; this.held = true; try { dom.setPointerCapture(id); } catch { /* synthetic */ } });
    dom.addEventListener('pointermove', ev => { if (ev.pointerId !== id) return; far += Math.abs(ev.clientX - x) + Math.abs(ev.clientY - y); const k = 5.5 / Math.min(innerWidth, 900); this.yaw = clamp(this.yaw + (ev.clientX - x) * k, -3.1, 2.6); this.tilt = clamp(this.tilt - (ev.clientY - y) * k * 0.7, -0.45, 0.4); x = ev.clientX; y = ev.clientY; });
    const up = ev => { if (ev.pointerId !== id) return; id = null; this.held = false; if (far < 14 && this.poke(ev)) return; if (this.kind === 'road' || Math.abs(this.yaw) < 0.25) this.yaw = this.tilt = 0; }; dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up);
  }
  /** Tapping either of the girls settles them. */
  poke(ev) { const kids = this.G.cur?.kids; if (!kids?.on) return false; const r = new THREE.Raycaster(); r.near = 0.1; r.setFromCamera(new THREE.Vector2(ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2), this.G.cur.cam); if (!r.intersectObjects(this.girls, true).length) return false; kids.settle(); return true; }
  /** One tap to look out the back, one to face the front. */
  turn() { const away = Math.abs(this.yaw) > 0.25; this.yaw = away ? 0 : -3.02; this.tilt = away ? 0 : -0.06; SFX.tap(); }
  /** Frames for the mirrors. Call after the stage has drawn its own controls. */
  ui(kind) { this.kind = kind; for (const p of this.panes) { p.el = el('div', `mirror ${p.id} ${kind}`, `<span>${NAMES[p.id]}</span><button class="x" aria-label="Hide ${NAMES[p.id].toLowerCase()}">✕</button>`); p.el.setAttribute('role', 'button'); onTap(p.el, () => { SFX.tap(); this.size(p, p.size === 'small' ? 'big' : 'small'); }); onTap(p.el.querySelector('.x'), () => { SFX.tap(); this.size(p, 'off'); }); hud().prepend(p.el); this.size(p, this.G.panes()[kind]?.[p.id] || 'small'); }
    this.look = this.dip = this.yaw = this.tilt = this.hy = this.ht = 0; this.held = false; this.back = null; { this.back = onTap(el('button', `lookback ${kind}`, 'Look back', hud()), () => this.turn()); } }
  /** Put the camera behind the wheel. steer: road wheel angle, rev: going backwards. */
  sit(cam, steer, rev, dt) {
    const S = this.G.shark; if (this.room.parent !== S) S.add(this.room); S.updateMatrixWorld(); this.look += (clamp(steer * (rev ? 0 : 0.55), -0.4, 0.4) - this.look) * Math.min(1, dt * 3); this.dip += ((rev ? 1 : 0) - this.dip) * Math.min(1, dt * 3);
    const kids = this.G.cur?.kids, loud = kids?.k || 0; this.time += dt; this.girls.forEach((g, i) => g.tick(this.time, loud, !!kids?.on && kids.who === i && kids.t < kids.till, i ? 1 : -1));
    if (this.kind === 'road' && this.wasOn && !kids?.on && !this.held) this.yaw = this.tilt = 0; this.wasOn = !!kids?.on; // sorted, eyes front
    // head: quick, but not instant. Looking round, you lean towards the middle of the cab
    const h = Math.min(1, dt * (this.held ? 18 : 9)); this.hy += (this.yaw - this.hy) * h; this.ht += (this.tilt - this.ht) * h; const far = clamp((Math.abs(this.hy) - 0.9) / 1.4, 0, 1); const away = Math.abs(this.hy) > 0.5; if (away !== this.away) document.body.classList.toggle('turned', this.away = away); if (this.back) { const t = Math.abs(this.yaw) > 0.25 ? 'Look ahead' : 'Look back'; if (this.back.textContent !== t) this.back.textContent = t; }
    cam.position.copy(S.localToWorld(v.set(EYE[0] - (this.hy < 0 ? far * 0.3 : -far * 0.42), EYE[1] + far * 0.09, EYE[2] - far * 0.1))); cam.quaternion.copy(S.quaternion).multiply(q.setFromEuler(e.set(lerp(-0.13, -0.16, far) + this.ht, -this.look * (1 - far) - this.hy, 0, 'YXZ'))); const fov = clamp(64 / Math.min(1, cam.aspect / 1.5), 64, 88); const W = innerWidth, H = innerHeight, sx = Math.round(W * (0.03 * far - SHIFT * (1 - far))); if (cam.view?.offsetX !== sx || cam.view.fullWidth !== W || cam.view.fullHeight !== H || !cam.view.enabled) cam.setViewOffset(W, H, sx, 0, W, H); if (cam.fov !== fov || cam.near !== 0.12) { cam.fov = fov; cam.near = 0.12; cam.updateProjectionMatrix(); } this.room.wheel.rotation.z = -steer * 4.2; this.room.rest.visible = far < 0.2; this.room.dash(rev ? 'R' : 'D', this.G.cur?.power);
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
