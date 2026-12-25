// Mini game: back the Shark onto Bertie's coupling, hitch up, and tow out of the court before the neighbours lose it.
import { THREE, clamp, lerp, pick } from './lib.js';
import * as P from './models/props.js';
import { buildStreet } from './models/street.js';
import { VAN, ground, onRoad, PAVED } from './street.js';
import { SHARK } from './models/shark.js';
import { rigStep, overlap } from './park.js';
import { Sky } from './world.js';
import * as A from './audio.js';
import { el, hud, clearHud, onTap, controls, flash, card, closeCard, vibrate, stripes, input } from './ui.js';

const L = SHARK.wheelbase, AXR = SHARK.axleR, OH = SHARK.ballZ - SHARK.axleR, LT = 3.73, MAXS = 0.6;
const CUP = [VAN.x + Math.sin(VAN.th) * LT, VAN.z - Math.cos(VAN.th) * LT]; // Bertie's coupling, on the ground
const SAY = {
  wait: ['Some of us have work, mate!', 'Any day now!', 'Is this gunna take long?', 'I\'ve got ice cream in the boot!', 'Oi! It\'s a road, not a car park!'],
  bed: ['Not the petunias!', 'I only just planted those!', 'That was a prize-winning bed!'], lawn: ['Get off me lawn!', 'I just mowed that!'],
  // Kerry, across the road, thinks it's all marvellous
  k_start: ['Morning, love! Don\'t mind me, I\'ll just watch.'], k_nice: ['Ooh, beautiful driving, love.', 'I could watch this all day.', 'What lovely steering.', 'So calm under pressure!', 'Look at that. Poetry.', 'My Bruce could never back a van.', 'You should be on the telly, love.'], k_oops: ['Never mind, love. It\'ll buff out.', 'Even that was graceful.', 'I never liked that one anyway.'], k_mine: ['Don\'t worry about the garden, love. You\'re doing so well.'], k_on: ['First class! Did you see that?'], k_out: ['Bravo! Same time next year?'],
  // Tanya. {x} is something nowhere near you, {d} is the wrong way
  t_start: ['WATCH THE LETTERBOX!'], t_hit: ['YOU\'RE GOING TO HIT {x}!', 'STOP! {x}! {x}!', 'MIND {x}!', 'STOP! STOP! STOP!', 'YOU\'RE GOING TO HIT IT!', 'I CAN\'T LOOK!', 'TOO CLOSE! TOO CLOSE!'], t_way: ['{d}! GO {d}!', 'NO, THE OTHER {d}!', '{d} HAND DOWN!', 'TURN IT {d}!', 'YOUR {d}! NOT MY {d}!'], t_told: ['I TOLD YOU!', 'WHAT DID I SAY?!', 'I SAID STOP!'], t_miss: ['WHY ARE YOU GOING FORWARDS?!', 'YOU\'RE MILES OFF!'], t_on: ['ARE YOU SURE IT\'S ON?', 'DID YOU DO THE CHAINS?!'], t_out: ['DID YOU LOCK THE BACK DOOR?!', 'WAIT FOR ME!'],
};
const JOBS = [['drop', 'Drop her on the ball', [0, 0.7, 0.05]], ['chain', 'Chains and plug', [-0.1, 0.42, -0.35]], ['jockey', 'Jockey wheel up', [-0.3, 0.95, 0.85]]];
// the lane the neighbour's car comes down, from the closed end of the court
const LANE = [[-46, 3.6], [-31, 1.2], [-20, -1.2], [-9.5, -3.4], [-1.5, -5.0], [4.5, -6.9], [9, -9.4], [14, -11.2], [22.5, -12.2], [55, -29.6], [110, -60]];
const laneAt = s => { for (let i = 1; i < LANE.length; i++) { const [a, b] = [LANE[i - 1], LANE[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === LANE.length - 1) return [lerp(a[0], b[0], s / l), lerp(a[1], b[1], s / l), Math.atan2(b[0] - a[0], -(b[1] - a[1]))]; s -= l; } };
const fwd = (r, d, e = 0, th = r.th) => [r.x + Math.sin(th) * d + Math.cos(th) * e, r.z - Math.cos(th) * d + Math.sin(th) * e];

export class Hitch {
  constructor(G) {
    this.G = G; const s = this.scene = new THREE.Scene(); this.sky = new Sky(s, G.renderer, { shadow: 15, far: 230 }); this.sky.set('morning'); this.cam = new THREE.PerspectiveCamera(50, 1, 0.2, 900);
    const { obs, bin } = buildStreet(s); this.obs = obs; this.bin = bin;
    this.blokes = [['Next door', { seated: false, hat: 'bucket', hatCol: 0xe6e0cf, shirt: 0x4b8aa0, belly: 0.26 }, -13.2, 3.6], ['Kerry', P.LADIES.kerry, -2.2, -9.6]].map(([name, o, x, z]) => { const b = P.makeBloke(o); b.name = name; b.mood = ''; b.position.set(x, 0, z); s.add(b); return b; });
    this.tan = P.makeBloke(P.LADIES.tanya); s.add(this.tan); this.blokes[1].scale.setScalar(0.92);
    this.cars = [P.makeCar('wagon', 0x3b5a78), P.makeCar('ute', 0xf0f0ee)]; for (const c of this.cars) { c.visible = false; s.add(c); }
    this.ring = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.95, depthTest: false }); for (const [r0, r1] of [[0.26, 0.33], [0.05, 0.09]]) { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 32), m); q.rotation.x = -Math.PI / 2; q.renderOrder = 5; this.ring.add(q); } this.ring.position.set(CUP[0], 0.62, CUP[1]); s.add(this.ring);
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), new THREE.MeshBasicMaterial({ color: 0xff5a1f, depthTest: false })); this.dot.rotation.x = -Math.PI / 2; this.dot.renderOrder = 6; s.add(this.dot);
    const line = c => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90), 3)), new THREE.LineBasicMaterial({ color: c, depthTest: false })); l.frustumCulled = false; l.renderOrder = 4; s.add(l); return l; }; this.guide = line(0xffe14a);
  }
  enter() {
    const G = this.G; this.r = { x: 5.4, z: -7.2, th: 1.28, tt: VAN.th }; this.v = this.st = this.t = 0; this.phase = 0; this.on = 0; this.live = false; this.end = 0; this.pat = 100; this.clean = 100; this.hits = 0; this.beds = 0; this.goes = 0; this.dir = 0; this.cool = 0; this.warn = 0; this.view = 0; this.lastSay = -9; this.pp = null; this.jobs = {}; this.anim = 1; this.fell = 0; this.bin.rotation.x = 0; this.wait = this.fed = 0; this.tan.position.set(-3.9, 0, -1.5); this.yellAt = 1.2; this.yellT = this.wrong = 0; this.niceAt = 7; this.tmood = ''; for (const o of this.obs) o.off = false;
    this.q = [{ s: 0, at: 5, v: 0 }, { s: -9, at: 13, v: 0 }]; for (const c of this.cars) c.visible = false; for (const b of this.blokes) b.mood = '';
    this.scene.add(G.shark, G.bertie); G.bertie.setCamp(0); G.bertie.setJockey(1); G.shark.brakeMat.emissiveIntensity = 0.7; this.ui(); this.place(0); this.camera(1); A.musicVol(0.25);
    card(`${stripes}<h2>Hitch up</h2><p>Back the Shark onto Bertie's coupling: put the orange dot in the yellow ring. Then hitch up, tow out to the right and leave the court.</p><p class="note">You're blocking the road the whole time, so don't muck about. Stay off the gardens. Tanya will give directions. Good luck with that.</p>`, [['Back \'er up', () => { closeCard(); this.live = true; this.say('k_start', 1); }, 1]]);
  }
  exit() { this.scene.remove(this.G.shark, this.G.bertie); A.quiet(); clearHud(); }
  ui() {
    clearHud(); this.ctl = controls({ go: 'DRIVE', brake: 'REVERSE' }); const h = hud(), top = el('div', 'topbar', '', h); this.uPat = el('div', 'cond', '<b>Neighbours</b><div class="bar"><i></i></div>', top); this.uInfo = el('div', 'chip', '', top); const r = el('div', 'tr', '', top); this.uClean = el('div', 'pts', '100', r); this.uClean.setAttribute('aria-label', 'Tidy driving points');
    onTap(el('button', 'ic', 'View', r), () => { this.view = (this.view + 1) % 3; A.S.tap(); }); onTap(el('button', 'ic', 'II', r), () => this.G.pause()); this.bub = el('div', 'bubble', '', h); this.yel = el('div', 'bubble yell', '', h); this.dots = []; input.onKey = k => { if (k === 'v') this.view = (this.view + 1) % 3; }; this.up = this.uc = this.ui2 = null;
  }
  say(k, who) { if (who == null && this.t - this.lastSay < 3) return; this.lastSay = this.t; const b = this.talker = who === 'car' ? this.cars[0] : typeof who === 'number' ? this.blokes[who] : pick(this.blokes); this.bub.innerHTML = `<b>${who === 'car' ? 'Bloke in the wagon' : b.name}</b>${pick(SAY[k])}`; this.bub.classList.add('show'); this.bubT = 3; if (b.pose) { b.mood = b === this.blokes[1] ? (/on|out|nice/.test(k) ? 'clap' : 'admire') : { bed: 'facepalm', lawn: 'facepalm', wait: 'point' }[k] || ''; this.moodT = 2.6; } }
  /** Tanya: loud, constant, and reliably wrong. */
  yell(k) {
    const r = this.r; let x = '', d = ''; if (k === 't_way') { const w = this.need(); if (Math.abs(w) < 0.12) k = 't_hit'; else { d = w > 0 ? 'LEFT' : 'RIGHT'; this.wrong++; } }
    let line = pick(SAY[k].filter(q => q !== this.lastYell)); this.lastYell = line; if (line.includes('{x}')) { // name something that is close enough to see but that nothing is about to touch
      const B = this.boxes(r), safe = this.obs.filter(o => { const g = Math.hypot(o.x - r.x, o.z - r.z); if (o.off || g > 17) return false; const p = { ...o, hx: o.hx + 1.2, hz: o.hz + 1.2 }; return !overlap(B[0], p) && !(this.on && overlap(B[1], p)); }), o = pick(safe); if (o) x = o.name.replace(/^an? /, 'the ').toUpperCase(); else line = 'STOP! STOP! STOP!'; }
    this.yel.innerHTML = `<b>Tanya</b>${line.replaceAll('{x}', x).replaceAll('{d}', d)}`; this.yel.classList.remove('show'); void this.yel.offsetWidth; this.yel.classList.add('show'); this.yellT = 2.1; this.yellAt = this.t + 3 + Math.random() * 1.6; this.tmood = d ? 'point' : 'panic'; A.S.scream();
  }
  /** Which way the wheel really should go: + right, - left. */
  need() {
    const r = this.r; if (this.phase === 2) { const g = r.x < 6.5 ? [8.5, -8.6] : r.x < 13 ? [16, -11.6] : [45, -24], a = Math.atan2(g[0] - r.x, -(g[1] - r.z)) - r.th; return Math.atan2(Math.sin(a), Math.cos(a)); }
    let best = 0, bd = 1e9; for (let s = -1; s <= 1.01; s += 0.1) { const q = { ...r }; for (let i = 0; i < 60; i++) { rigStep(q, -1.7, s * MAXS, 0.09); const [x, z] = this.ball(q), d = Math.hypot(x - CUP[0], z - CUP[1]) + Math.abs(s) * 0.02; if (d < bd) { bd = d; best = s; } } } return best;
  }
  tanya(dt) {
    const T = this.tan, r = this.r, on = this.live && !this.end; if (on && this.t > this.yellAt) { const moving = Math.abs(this.v) > 0.15; this.yell(this.phase === 1 ? 't_on' : this.first || (moving && Math.random() < 0.55) ? 't_way' : 't_hit'); if (!moving) this.yellAt += 1.5; if (this.phase !== 1) this.first = 0; }
    this.yellT -= dt; if (this.yellT < 0) { this.yel.classList.remove('show'); this.tmood = 'point'; }
    // she trots along the kerb after the van, and always gets out of the way
    const B = this.boxes(r), kerb = x => x < 2.1 ? -0.1 - (x + 7.4) * 0.21 : -2.1 - (x - 2.1) * 0.49; let tx = -3.9, tz = -1.5; if (this.phase === 2) { tx = clamp(B[1].x - 3.6, -3.9, 6); tz = kerb(tx) + 0.8; } let dx = tx - T.position.x, dz = tz - T.position.z, l = Math.hypot(dx, dz), mv = Math.min(l, dt * 2.6); if (l > 0.02) { T.position.x += dx / l * mv; T.position.z += dz / l * mv; }
    const things = [...B, ...this.cars.filter(c => c.visible).map(c => ({ x: c.position.x, z: c.position.z, hx: 0.95, hz: 2.35, a: -c.rotation.y }))]; for (const b of things) { const c = Math.cos(b.a), s = Math.sin(b.a), ox = T.position.x - b.x, oz = T.position.z - b.z, u = ox * c + oz * s, v = -ox * s + oz * c, px = b.hx + 0.75 - Math.abs(u), pz = b.hz + 0.75 - Math.abs(v); if (px > 0 && pz > 0) { const [pu, pv] = px < pz ? [px * (u < 0 ? -1 : 1), 0] : [0, pz * (v < 0 ? -1 : 1)]; T.position.x += pu * c - pv * s; T.position.z += pu * s + pv * c; } }
    T.position.y = this.yellT > 0 ? Math.abs(Math.sin(this.t * 11)) * 0.07 : mv > dt ? Math.abs(Math.sin(this.t * 9)) * 0.04 : 0; T.rotation.y = Math.atan2(-(r.x - T.position.x), -(r.z - T.position.z)); T.pose(this.end ? 'cheer' : this.yellT > 0 ? this.tmood : this.phase === 1 ? 'admire' : 'point', this.t);
    if (on && this.t > this.niceAt) { this.niceAt = this.t + 7 + Math.random() * 4; if (this.bubT < 0) this.say('k_nice', 1); }
    const v = T.position.clone(); v.y = 2.0; v.project(this.cam); const W = innerWidth, H = innerHeight, x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H, off = v.z > 1 || x < 0 || x > W || y < 40 || y > H; this.yel.classList.toggle('off', off); this.yel.style.left = clamp(off ? W * 0.2 : x, 130, W - 130) + 'px'; this.yel.style.top = clamp(off ? H * 0.52 : y, 118, H * 0.66) + 'px'; const a = this.yel.style, b = this.bub.style; if (this.yellT > 0 && this.bubT > 0 && Math.abs(parseFloat(a.left) - parseFloat(b.left)) < 280 && Math.abs(parseFloat(a.top) - parseFloat(b.top)) < 66) { if (parseFloat(a.top) - 66 >= 104) b.top = parseFloat(a.top) - 66 + 'px'; else a.top = parseFloat(b.top) + 66 + 'px'; }
  }
  bubble() { if (!this.talker) return; const v = this.talker.position.clone(); v.y = 2.1; v.project(this.cam); const W = innerWidth, H = innerHeight; let x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H; const off = v.z > 1 || x < 0 || x > W || y < 0 || y > H; if (off) { x = W / 2; y = H * 0.3; } this.bub.classList.toggle('off', off); this.bub.style.left = clamp(x, 150, W - 150) + 'px'; this.bub.style.top = clamp(y, 118, H - 150) + 'px'; }
  ball(r = this.r) { return fwd(r, -OH); }
  boxes(r) { const f = (x, z, th, back, hl, hw) => ({ x: x - Math.sin(th) * back, z: z + Math.cos(th) * back, hx: hw, hz: hl, a: th }), [hx, hz] = this.on ? this.ball(r) : CUP, t = this.on ? r.tt : VAN.th; return [f(r.x, r.z, r.th, -(L / 2 - 0.12), 2.70, 0.96), f(hx, hz, t, 1.28 + 2.45, 2.45, 1.05), f(hx, hz, t, 0.98, 0.22, 0.36)]; }
  place(dt) {
    const G = this.G, r = this.r; const [sx, sz] = fwd(r, AXR); G.shark.position.set(sx, 0, sz); G.shark.rotation.set(0, -r.th, 0, 'YXZ'); G.shark.roll(this.v * dt, this.st); const [hx, hz] = this.on ? this.ball() : CUP; G.bertie.position.set(hx, 0, hz); G.bertie.rotation.set(0, this.on ? -r.tt : -VAN.th, 0, 'YXZ'); if (this.phase === 2) G.bertie.roll(this.v * dt);
    const [bx, bz] = this.ball(); this.dot.position.set(bx, 0.62, bz);
  }
  couple() {
    const r = this.r, [bx, bz] = this.ball(); r.x += CUP[0] - bx; r.z += CUP[1] - bz; r.tt = VAN.th; this.v = 0; this.on = 1; this.phase = 1; this.ring.visible = this.dot.visible = this.guide.visible = false; A.S.ratchet(); A.S.good(); vibrate(60); hud().classList.add('ended'); flash('<small>Bang on. Hitch her up: tap each job.</small>', 'town walk', 2200); this.say('k_on', 1); this.yellAt = this.t + 1.4;
    this.dots = JOBS.map(([id, label, p]) => { const d = onTap(el('button', 'dot', `<i></i><span>${label}</span>`, hud()), () => { if (this.jobs[id]) return; this.jobs[id] = 1; d.classList.add('done'); A.S.ratchet(); vibrate(25); if (Object.keys(this.jobs).length === JOBS.length) this.pull(); }); return { d, p: new THREE.Vector3(...p) }; });
  }
  pull() { A.S.good(); setTimeout(() => { if (this.phase !== 1) return; this.phase = 2; this.dir = 0; this.yellAt = this.t + 0.7; this.first = 1; for (const q of this.dots) q.d.remove(); this.dots = []; hud().classList.remove('ended'); flash('<em>Tow her out</em><small>Swing wide to the right, then follow the road.</small>', 'town', 2400); }, 500); }
  lose(n) { this.clean = Math.max(0, this.clean - n); }
  update(dt) {
    this.t += dt; const c0 = this.ctl.tick(dt, 7), c = this.G.auto ? this.G.auto(this) : c0, on = this.live && !this.end && this.phase !== 1, tow = this.phase === 2; const want = on ? (c.go ? (tow ? 4.6 : 3) : c.brake ? -1.7 : 0) : 0; this.v += clamp(want - this.v, -dt * 4, dt * (tow ? 2.6 : 4));
    const r = this.r, old = { ...r }, rev = this.v < -0.02 || (c.brake && this.v < 0.3); const ts = c.steer * MAXS; this.st += clamp(ts - this.st, -dt * 2.6, dt * 2.6); if (Math.abs(this.v) > 0.004) { rigStep(r, this.v, this.st, dt); if (!this.on) r.tt = VAN.th; } this.cool -= dt; this.warn -= dt;
    const bend = Math.abs(r.th - r.tt); if (tow && (bend > 1.2 || (this.v < 0 && bend > 1 && bend > Math.abs(old.th - old.tt)))) { // in reverse it stops while full lock can still straighten it
      const back = this.v < 0; Object.assign(r, old); if (back) this.v = 0; else r.tt += (r.th - r.tt > 0 ? 1 : -1) * dt; if (this.cool <= 0) { this.cool = 2; this.lose(back ? 5 : 2); flash('Jackknife!', 'bad'); A.S.thud(); } }
    if (on) this.solid(old);
    // coupling
    let gap = null; if (this.phase === 0) { const [bx, bz] = this.ball(), dx = CUP[0] - bx, dz = CUP[1] - bz; gap = Math.hypot(dx, dz); if (on && gap < 0.30 && Math.abs(this.v) < 2) { const bend = Math.abs(r.th - VAN.th); if (bend < 1.08) this.couple(); else if (this.warn <= 0) { this.warn = 3; flash('Too crooked. Straighten up a bit', 'bad'); } }
      const d = this.v > 0.4 ? 1 : this.v < -0.4 ? -1 : 0; if (on && d && d !== this.dir) { if (d > 0 && this.dir) { this.goes++; if (gap < 2.5) this.yell('t_miss'); } this.dir = d; }
      const show = this.phase === 0 && on; this.guide.visible = show && rev; if (this.guide.visible) { const q = { ...r }, a = this.guide.geometry.attributes.position; for (let i = 0; i < 30; i++) { const [x, z] = this.ball(q); a.setXYZ(i, x, 0.6, z); rigStep(q, -1.5, this.st, 0.13); } a.needsUpdate = true; } }
    if (this.phase === 0) { this.ring.visible = this.dot.visible = true; const k = 1 + Math.sin(this.t * 5) * 0.08; this.ring.scale.set(k, 1, k); }
    if (this.phase >= 1 && this.jobs.jockey && this.anim > 0) { this.anim = Math.max(0, this.anim - dt * 1.4); this.G.bertie.setJockey(this.anim); }
    this.place(dt); this.G.shark.brakeMat.emissiveIntensity = on && !c.go && !c.brake ? 2.6 : 0.7;
    if (on && Math.abs(this.v) > 0.25) this.wheels(dt);
    this.traffic(dt);
    if (tow && !this.end && (r.x > 33 || r.z < -36)) this.close();
    for (const b of this.blokes) { if ((this.moodT || 0) < 0) b.mood = b === this.blokes[1] ? 'admire' : ''; b.pose(b.mood, this.t); b.rotation.y = Math.atan2(-(r.x - b.position.x), -(r.z - b.position.z)); } this.moodT = (this.moodT || 0) - dt; this.bubT = (this.bubT || 0) - dt; if (this.bubT < 0) this.bub.classList.remove('show'); if (this.fell && this.bin.rotation.x < 1.5) this.bin.rotation.x = Math.min(1.5, this.bin.rotation.x + dt * 5);
    const p = Math.round(this.pat); if (p !== this.up) { this.up = p; this.uPat.querySelector('i').style.width = p + '%'; this.uPat.className = 'cond' + (p < 30 ? ' low' : ''); } const cl = Math.round(this.clean); if (cl !== this.uc) { this.uc = cl; this.uClean.textContent = cl; } const info = this.phase === 0 ? `${gap.toFixed(1)} m to go` : tow ? `Hitch ${Math.round(Math.abs(r.th - r.tt) * 57.3)}°` : 'Hitch up'; if (info !== this.ui2) { this.ui2 = info; this.uInfo.textContent = info; }
    A.drive(Math.abs(this.v) * 1.4, on && (c.go || c.brake) ? 0.6 : 0, false); if (rev && on && Math.floor(this.t * 1.6) !== this.bp) { this.bp = Math.floor(this.t * 1.6); A.S.beep(); }
    this.camera(Math.min(1, dt * 3)); this.bubble(); this.tanya(dt); this.sky.follow(new THREE.Vector3(r.x * 0.7 + CUP[0] * 0.3 * (tow ? 0 : 1) + (tow ? r.x * 0.3 : 0), 0, r.z), this.cam);
    if (this.phase === 1) { this.G.bertie.updateMatrixWorld(); for (const q of this.dots) { const v = q.p.clone().applyMatrix4(this.G.bertie.matrixWorld).project(this.cam); q.d.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px,${(-v.y * 0.5 + 0.5) * innerHeight}px)`; } }
  }
  solid(old) {
    const r = this.r, B = this.boxes(r), stop = () => { Object.assign(r, old); this.v *= -0.25; if (Math.abs(this.v) < 0.1) this.v = 0; }, bump = (what, n, soft) => { if (this.cool <= 0) { this.hits++; this.lose(n); flash(what, 'bad'); A.S[soft ? 'thud' : 'crash'](); vibrate(120); this.yell('t_told'); if (Math.random() < 0.5) this.say('k_oops', 1); this.cool = 1.6; } };
    if (!this.on && (overlap(B[0], B[1]) || overlap(B[0], B[2]))) { bump('That\'s Bertie, not a bollard', 12); stop(); return; }
    for (const [i, car] of this.cars.entries()) if (car.visible) { const q = { x: car.position.x, z: car.position.z, hx: 0.95, hz: 2.35, a: -car.rotation.y }; if (overlap(B[0], q) || (this.on && overlap(B[1], q))) { bump('You hit a neighbour\'s car', 18); this.q[i].back = 2; const b0 = this.boxes(old); if (overlap(b0[0], q) || (this.on && overlap(b0[1], q))) return; stop(); return; } }
    for (const o of this.obs) { if (o.off || Math.abs(o.x - r.x) > 16 + o.hx + o.hz || Math.abs(o.z - r.z) > 16 + o.hx + o.hz) continue; const w = overlap(B[0], o) ? 'The Shark' : this.on && overlap(B[1], o) ? 'Bertie' : ''; if (!w) continue; const soft = /bin/.test(o.name); bump(`${w} met ${o.name}`, soft ? 6 : 14, soft); if (soft) { o.off = true; if (/wheelie/.test(o.name)) this.fell = 1; } else { const b0 = this.boxes(old); if (overlap(b0[0], o) || (this.on && overlap(b0[1], o))) return; stop(); } return; }
  }
  wheels(dt) {
    const r = this.r, W = []; for (const e of [-0.83, 0.83]) W.push(fwd(r, 0, e), fwd(r, L, e)); if (this.on) { const [hx, hz] = this.ball(); for (const e of [-0.92, 0.92]) W.push(fwd({ x: hx, z: hz, th: r.tt }, -LT, e)); }
    let bed = 0, lawn = 0; for (const [x, z] of W) { const g = ground(x, z); if (g === 2) bed++; else if (g === 1) lawn++; } if (!bed && !lawn) return; this.lose(dt * (bed * 9 + lawn * 1.6)); if (bed) this.beds += dt; if (this.warn <= 0) { this.warn = 2.6; flash(bed ? 'Not the garden!' : 'Off the lawn!', 'bad', 1000); A.S.thud(); if (W.some(w => w[1] < -6 && w[0] < 7.5 && ground(...w))) this.say('k_mine', 1); else this.say(bed ? 'bed' : 'lawn', 0); }
  }
  /** Cars queue behind whatever is on the court; the bar drops while they're held up. */
  traffic(dt) {
    if (!this.live) return; const B = this.boxes(this.r), blocks = (x, z) => { const q = { x, z, hx: 1.2, hz: 1.2, a: 0 }; return overlap(B[0], q) || (this.on && overlap(B[1], q)); }; let held = 0;
    this.q.forEach((q, i) => { if (this.t < q.at) return; const car = this.cars[i]; car.visible = true; let clear = 40; for (let d = 1; d < 13; d += 0.8) { const [x, z] = laneAt(Math.max(0, q.s) + d + 2.4); if (blocks(x, z)) { clear = d; break; } } if (i) clear = Math.min(clear, this.q[i - 1].s - q.s - 6.4); q.back = (q.back || 0) - dt; const roomy = i || q.s - this.q[1].s > 6.6 || this.t < this.q[1].at, want = (q.back > 0 || clear < 2.4) && q.s > 0 ? (roomy ? -1.6 : 0) : clamp((clear - 4.2) * 0.9, 0, 7); if (want < 0 && !i) this.q[1].back = 0.5; q.v += clamp(want - q.v, -dt * 9, dt * 2.5); q.s = Math.max(q.s < 0 ? q.s : 0, q.s + q.v * dt); if (q.v < 0.4 && clear < 20) held++; const [x, z, th] = laneAt(Math.max(0, q.s)); car.position.set(x, 0, z); let dth = -th - car.rotation.y; dth = Math.atan2(Math.sin(dth), Math.cos(dth)); car.rotation.y += q.s < 1 ? dth : dth * Math.min(1, dt * 3); });
    const road = B.slice(0, this.on ? 2 : 1).some(b => [-1, -0.3, 0.4, 1].some(k => onRoad(b.x + Math.sin(b.a) * b.hz * k, b.z - Math.cos(b.a) * b.hz * k))); if (road && !this.end) this.pat = Math.max(0, this.pat - dt * (0.5 + held * 0.45)); if (this.pat <= 0 && !this.fed) { this.fed = 1; flash('<em>That\'s it</em><small>The whole court has come out to complain.</small>', 'bad', 2400); A.S.horn(); this.say('wait', 0); }
    if (held && !this.end) { this.wait += dt; if (this.wait > 6) { this.wait = 0; A.S.horn(); this.say('wait', 'car'); } }
  }
  camera(k) {
    const r = this.r; let p, l; if (this.phase === 0) { const [bx, bz] = this.ball(), gap = Math.hypot(CUP[0] - bx, CUP[1] - bz), q = clamp((gap - 0.8) / 5, 0, 1), mx = (bx + CUP[0]) / 2, mz = (bz + CUP[1]) / 2, h = lerp(clamp(r.th, -1.2, 1.2), VAN.th, 0.25);
      if (this.view === 0) { const d = lerp(4.2, 7, q), u = lerp(5.6, 10.5, q); const a = lerp(0.3, -0.5, q); p = [mx - Math.sin(h) * (d + 0.8), u + 0.6, mz + Math.cos(h) * (d + 0.8)]; l = [mx + Math.sin(h) * a, 0.4, mz - Math.cos(h) * a]; } else if (this.view === 1) { p = [mx, lerp(7, 15, q), mz + 0.01]; l = [mx, 0, mz]; } else { p = [CUP[0] - 1.7, 2.0, CUP[1] + 1.1]; l = [mx, 0.5, mz]; } }
    else if (this.phase === 1) { p = [CUP[0] - 2.5, 2.3, CUP[1] - 0.5]; l = [CUP[0] + 0.1, 0.55, CUP[1] + 0.2]; }
    else { const [hx, hz] = this.ball(), t = r.tt, h = lerp(t, r.th, 0.45), m = [hx - Math.sin(t) * 1.6, hz + Math.cos(t) * 1.6]; if (this.view === 0) { p = [m[0] - Math.sin(h) * 10.5, 10.2, m[1] + Math.cos(h) * 10.5]; l = [m[0] + Math.sin(h) * 3.2, 0, m[1] - Math.cos(h) * 3.2]; } else if (this.view === 1) { p = [m[0] + 1, 25, m[1] - 1.99]; l = [m[0] + 1, 0, m[1] - 2]; } else { p = [m[0] - Math.sin(h - 0.5) * 9, 4.2, m[1] + Math.cos(h - 0.5) * 9]; l = [m[0] + Math.sin(h) * 4, 0.8, m[1] - Math.cos(h) * 4]; } }
    const P1 = new THREE.Vector3(...p), L1 = new THREE.Vector3(...l); if (!this.pp || k === 1) { this.pp = P1.clone(); this.ll = L1.clone(); } this.pp.lerp(P1, k); this.ll.lerp(L1, k); this.cam.position.copy(this.pp); this.cam.lookAt(this.ll);
  }
  close() {
    this.end = 1; const G = this.G, sc = Math.round(this.clean * 0.6 + this.pat * 0.4); G.trip.hitch = sc / 100; const paid = G.earn(sc * 1.5); A.S.cheer(); this.say('k_out', 1); this.yell('t_out'); this.live = false; hud().classList.add('ended');
    const v = this.fed ? 'You got out, but the neighbours have started a petition.' : sc > 88 ? 'The whole court came out to watch. Nobody had a word to say.' : sc > 65 ? 'Not bad. Next door only shook their head once.' : sc > 40 ? 'You\'ll be hearing about this at the Christmas drinks.' : 'Best stay away until the petunias grow back.';
    setTimeout(() => { if (!this.end) return; clearHud(); card(`${stripes}<h2>${sc}% neighbourly</h2><div class="stats"><div><b>${Math.round(this.clean)}</b>tidy driving</div><div><b>${Math.round(this.pat)}%</b>patience left</div><div><b>${this.hits}</b>bumps</div></div><p><b>You earned $${paid}.</b> ${v}</p><p><b>Tanya:</b> ${this.hits ? '"I told you you\'d hit something."' : '"You nearly hit everything."'} <b>Kerry:</b> "Ten out of ten, love."</p>`, [[G.solo ? 'Main menu' : 'Drive to Kalbarri', () => { closeCard(); G.go(G.solo ? 'menu' : 'drive'); }, 1], ['Hitch again', () => { closeCard(); this.exit(); this.enter(); }]]); }, 1400);
  }
}
