// Mini game: back the Shark onto Bertie's coupling, hitch up, and tow out of the court before the neighbours lose it.
import { layGround } from './ground.js';
import { THREE, clamp, lerp, pick, smooth } from './lib.js';
import * as P from './models/props.js';
import { buildStreet } from './models/street.js';
import { VAN, ground, inside, PAVED } from './street.js';
import { SHARK } from './models/shark.js';
import { rigStep, overlap } from './park.js';
import { Sky } from './world.js';
import * as A from './audio.js';
import { Breaker, contact, list } from './break.js';
import { mend } from './crash.js';
import { Kids, placeBubbles } from './talk.js';
import { el, hud, clearHud, onTap, controls, flash, card, closeCard, vibrate, stripes, input } from './ui.js';

const L = SHARK.wheelbase, AXR = SHARK.axleR, OH = SHARK.ballZ - SHARK.axleR, LT = 3.73, MAXS = 0.6;
const CUP = [VAN.x + Math.sin(VAN.th) * LT, VAN.z - Math.cos(VAN.th) * LT]; // Bertie's coupling, on the ground
const SAY = {
  // the queue, by how long they've been stuck
  wait0: ['No rush, mate.', 'Off somewhere nice?', 'Take your time. Sort of.'], wait1: ['Is this gunna take long?', 'Some of us have work, mate!', 'Any day now!', 'Can ya pull in somewhere?'], wait2: ['I\'ve got ice cream in the boot!', 'It\'s a road, not a car park!', 'MOVE THE VAN!', 'There\'s a driveway RIGHT THERE!'], wait3: ['I\'M CALLING THE COUNCIL!', 'I\'VE HAD A BIRTHDAY SINCE I GOT HERE!', 'RIGHT. I\'M GETTING OUT OF THE CAR.', 'THE ICE CREAM IS SOUP!'],
  ta: ['Ta, mate!', 'Legend. Have a good trip!', 'Cheers for that!', 'Good on ya!'], ta2: ['About time!', 'Finally!', 'Took ya long enough!'],
  mycar: ['MY CAR!', 'That\'s a lease, mate!', 'You\'re paying for that!', 'I had right of way!'],
  k_drive: ['Use my driveway any time, love!'], t_kerry: ['THAT\'S KERRY\'S HOUSE!'], t_home: ['WE ONLY JUST LEFT!'],
  bed: ['Not the petunias!', 'I only just planted those!', 'That was a prize-winning bed!'], lawn: ['Get off me lawn!', 'I just mowed that!'],
  // Kerry, across the road, thinks it's all marvellous
  k_start: ['Morning, love! Don\'t mind me, I\'ll just watch.'], k_nice: ['Ooh, beautiful driving, love.', 'I could watch this all day.', 'What lovely steering.', 'So calm under pressure!', 'Look at that. Poetry.', 'My Bruce could never back a van.', 'You should be on the telly, love.'], k_oops: ['Never mind, love. It\'ll buff out.', 'Even that was graceful.', 'I never liked that one anyway.'], k_mine: ['Don\'t worry about the garden, love. You\'re doing so well.'], k_on: ['First class! Did you see that?'], k_out: ['Bravo! Same time next year?'],
  // Tanya. {x} is something nowhere near you, {d} is the wrong way
  t_start: ['WATCH THE LETTERBOX!'], t_hit: ['YOU\'RE GOING TO HIT {x}!', 'STOP! {x}! {x}!', 'MIND {x}!', 'STOP! STOP! STOP!', 'YOU\'RE GOING TO HIT IT!', 'I CAN\'T LOOK!', 'TOO CLOSE! TOO CLOSE!'], t_way: ['{d}! GO {d}!', 'NO, THE OTHER {d}!', '{d} HAND DOWN!', 'TURN IT {d}!', 'YOUR {d}! NOT MY {d}!'], t_told: ['I TOLD YOU!', 'WHAT DID I SAY?!', 'I SAID STOP!'], t_miss: ['WHY ARE YOU GOING FORWARDS?!', 'YOU\'RE MILES OFF!'], t_on: ['ARE YOU SURE IT\'S ON?', 'DID YOU DO THE CHAINS?!'], t_out: ['DID YOU LOCK THE BACK DOOR?!', 'WAIT FOR ME!'],
};
const JOBS = [['drop', 'Drop her on the ball', [0, 0.7, 0.05]], ['chain', 'Chains and plug', [-0.1, 0.42, -0.35]], ['jockey', 'Jockey wheel up', [-0.3, 0.95, 0.85]]];
// the lane the neighbour's car comes down, from the closed end of the court
const LANE = [[-46, 3.6], [-31, 1.2], [-20, -1.4], [-9.5, -4.0], [-1.5, -5.6], [4.5, -7.1], [9, -9.4], [14, -11.2], [22.5, -12.2], [55, -29.6], [110, -60]];
const laneAt = s => { for (let i = 1; i < LANE.length; i++) { const [a, b] = [LANE[i - 1], LANE[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === LANE.length - 1) return [lerp(a[0], b[0], s / l), lerp(a[1], b[1], s / l), Math.atan2(b[0] - a[0], -(b[1] - a[1]))]; s -= l; } };
// where a sensible neighbour stops when the court is blocked, leaving room to swing a van in and out of the driveways
const HOLD = (() => { let s = 0; while (laneAt(s)[0] < -21) s += 0.25; return s; })();
const fwd = (r, d, e = 0, th = r.th) => [r.x + Math.sin(th) * d + Math.cos(th) * e, r.z - Math.cos(th) * d + Math.sin(th) * e];

// places Tanya can stand if there's nowhere beside the rig
const SPOTS = [[-3.9, -1.5], [-9.9, 0.9], [-8.8, 3.6], [-0.3, 0.6], [1.7, 0.2], [2.6, 2.4], [3.6, -1.3], [6.2, -2.6], [-4.4, -8.6], [-0.4, -8.9], [4.2, -10.2], [-12.4, 1.4], [-15.4, -6.6], [-7.0, -9.6]];

const mid = new THREE.Vector3();
export class Hitch {
  constructor(G) {
    this.G = G; const s = this.scene = new THREE.Scene(); this.sky = new Sky(s, G.renderer, { shadow: 15, far: 230 }); this.sky.set('morning'); this.cam = new THREE.PerspectiveCamera(50, 1, 0.5, 900);
    const street = buildStreet(s); layGround(s); this.brk = new Breaker(s, street); this.obs = this.brk.obs;
    this.blokes = [['Next door', { seated: false, hat: 'bucket', hatCol: 0xe6e0cf, bare: true, belly: 0.06 }, 2.6, 3.1], ['Kerry', P.LADIES.kerry, -2.2, -9.6]].map(([name, o, x, z]) => { const b = P.makeBloke(o); b.name = name; b.mood = ''; b.home = [x, z]; s.add(b); return b; });
    this.tan = P.makeBloke(P.LADIES.tanya); s.add(this.tan); this.blokes[1].scale.setScalar(0.92);
    this.cars = [P.makeCar('wagon', 0x3b5a78), P.makeCar('ute', 0xf0f0ee)]; this.cars[0].name = 'Bloke in the wagon'; this.cars[1].name = 'Tradie in the ute'; for (const c of this.cars) { c.visible = false; Breaker.soft(c); s.add(c); }
    this.ring = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.95, depthTest: false }); for (const [r0, r1] of [[0.26, 0.33], [0.05, 0.09]]) { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 32), m); q.rotation.x = -Math.PI / 2; q.renderOrder = 5; this.ring.add(q); } this.ring.position.set(CUP[0], 0.62, CUP[1]); s.add(this.ring);
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), new THREE.MeshBasicMaterial({ color: 0xff5a1f, depthTest: false })); this.dot.rotation.x = -Math.PI / 2; this.dot.renderOrder = 6; s.add(this.dot);
    const line = c => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90), 3)), new THREE.LineBasicMaterial({ color: c, depthTest: false })); l.frustumCulled = false; l.renderOrder = 4; s.add(l); return l; }; this.guide = line(0xffe14a);
  }
  enter() {
    const G = this.G; this.r = { x: 5.4, z: -7.2, th: 1.28, tt: VAN.th }; this.v = this.st = this.t = 0; this.phase = 0; this.on = 0; this.live = false; this.end = 0; this.pat = 100; this.clean = 100; this.hits = 0; this.beds = 0; this.goes = 0; this.dir = 0; this.cool = 0; this.warn = 0; this.view = 0; this.lastSay = -9; this.pp = null; this.jobs = {}; this.anim = 1; this.fed = this.told = this.lets = this.kd = this.hd = this.rv = 0; this.tier = 0; this.tan.position.set(-3.9, 0, -1.5); this.spot = [-3.9, -1.5]; this.lookAt = 0; this.yellAt = 1.2; this.yellT = this.wrong = 0; this.niceAt = 7; this.tmood = ''; this.rig = 100; this.jar = 0; this.wreck = 0; this.brk.reset(); mend(G.shark); mend(G.bertie); for (const c of this.cars) mend(c); for (const b of this.blokes) b.position.set(b.home[0], 0, b.home[1]);
    this.q = [{ s: 0, at: 8, v: 0 }, { s: -9, at: 17, v: 0 }].map((q, i) => ({ ...q, car: this.cars[i], wait: 0, honk: 5 })); for (const c of this.cars) c.visible = false; for (const b of this.blokes) b.mood = '';
    this.scene.add(G.shark, G.bertie); G.bertie.setCamp(0); G.bertie.setJockey(1); G.shark.brakeMat.emissiveIntensity = 0.7; this.ui(); this.place(0); this.camera(1); A.musicVol(0.25);
    card(`${stripes}<h2>Hitch up</h2><p>Back the Shark onto Bertie's coupling: put the orange dot in the yellow ring. Then hitch up, tow out to the right and leave the court.</p><p>The longer neighbours are stuck behind you, the angrier they get. <b>Pull into a driveway</b> to let them past. Tight on the street sign? Nose into Kerry's driveway, back into yours, then drive out.</p><p class="note">Stay off the gardens. Tanya will give directions. Good luck with that. If Emily and Hannah start up in the back, tap <b>Settle, you two!</b></p>${G.rode ? '<p class="elite"><b>Driver\'s seat.</b> Drag the view or tap <b>Look back</b> to turn your head. Tap a mirror or the camera to make it bigger.</p>' : ''}`, [['Back \'er up', () => { closeCard(); this.live = true; this.t = 0; this.yellAt = 1.2; this.niceAt = 7; this.say('k_start', 1); }, 1]]);
  }
  exit() { this.scene.remove(this.G.shark, this.G.bertie); A.quiet(); clearHud(); }
  ui() {
    clearHud(); this.ctl = controls({ go: 'DRIVE', brake: 'REVERSE' }); const h = hud(), top = el('div', 'topbar', '', h); this.uPat = el('div', 'cond', '<b>Neighbours</b><div class="bar"><i></i></div><b class="rigb">Shark and Bertie</b><div class="bar rigbar"><i></i></div>', top); this.uInfo = el('div', 'chip', '', top); const r = el('div', 'tr', '', top); this.uClean = el('div', 'pts', '100', r); this.uClean.setAttribute('aria-label', 'Tidy driving points');
    onTap(el('button', 'ic viewbtn', 'View', r), () => { this.view = (this.view + 1) % 3; A.S.tap(); }); onTap(el('button', 'ic', 'II', r), () => this.G.pause()); this.bub = el('div', 'bubble', '', h); this.yel = el('div', 'bubble yell', '', h); this.kids = new Kids(this.G, 'hitch', 16); this.dots = []; input.onKey = k => { if (k === 'v') this.view = (this.view + 1) % 3; }; this.up = this.uc = this.ui2 = this.urig = null; if (this.G.rode) this.G.cab.ui('yard');
  }
  /** Behind the wheel, unless you've hopped out to do the hitch. */
  get inSeat() { return this.G.rode && this.phase !== 1 && !this.end; }
  get rear() { return this.phase === 0; }
  say(k, who) { if (who == null && this.t - this.lastSay < 3) return; this.lastSay = this.t; const b = this.talker = who && who.car ? who.car : typeof who === 'number' ? this.blokes[who] : pick(this.blokes); this.bub.innerHTML = `<b>${b.name}</b>${pick(SAY[k])}`; this.bub.classList.add('show'); this.bubT = 3; if (b.pose) { b.mood = b === this.blokes[1] ? (/on|out|nice/.test(k) ? 'clap' : 'admire') : { bed: 'facepalm', lawn: 'facepalm', wait3: 'point' }[k] || ''; this.moodT = 2.6; } }
  /** Tanya: loud, constant, and reliably wrong. */
  yell(k) {
    const r = this.r; let x = '', d = ''; if (k === 't_way') { const w = this.phase === 2 && Math.abs(this.st) > 0.12 ? this.st : this.need(); // once you're towing she just wants the opposite of whatever you're doing
      if (Math.abs(w) < 0.12) k = 't_hit'; else { d = w > 0 ? 'LEFT' : 'RIGHT'; this.wrong++; } }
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
    // she watches where the rig is headed and walks clear well before it gets there
    const B = this.boxes(r), P = T.position; if ((this.lookAt = (this.lookAt || 0) - dt) < 0) { this.lookAt = 0.2; const path = this.sweep(), gap = (x, z, m) => path.every(b => { const c = Math.cos(b.a), s = Math.sin(b.a), ox = x - b.x, oz = z - b.z; return Math.abs(ox * c + oz * s) > b.hx + m || Math.abs(-ox * s + oz * c) > b.hz + m; });
      this.dodge = !gap(P.x, P.z, 0.9); const away = B.reduce((m, b) => Math.min(m, Math.hypot(this.spot[0] - b.x, this.spot[1] - b.z)), 99); if (this.dodge || away > 5.2 || !gap(this.spot[0], this.spot[1], 0.9)) { let bd = 1e9, best = null; for (const [x, z, far] of this.near()) { if (!gap(x, z, 1.0)) continue; let d = Math.hypot(x - P.x, z - P.z) + (far ? 12 : 0); for (let k = 0.2; k < 1; k += 0.1) { const q = { x: lerp(P.x, x, k), z: lerp(P.z, z, k), hx: 0.35, hz: 0.35, a: 0 }; if (B.some(b => overlap(b, q))) d += 4; } if (d < bd) { bd = d; best = [x, z]; } } if (best) this.spot = best; } }
    const dx = this.spot[0] - P.x, dz = this.spot[1] - P.z, l = Math.hypot(dx, dz), mv = Math.min(l, dt * (this.dodge ? 3.6 : l > 3 ? 3.2 : 2.2)); if (l > 0.02) { P.x += dx / l * mv; P.z += dz / l * mv; }
    const things = [...B, ...this.cars.filter(c => c.visible).map(c => ({ x: c.position.x, z: c.position.z, hx: 0.95, hz: 2.35, a: -c.rotation.y }))]; for (const b of things) { const c = Math.cos(b.a), s = Math.sin(b.a), ox = T.position.x - b.x, oz = T.position.z - b.z, u = ox * c + oz * s, v = -ox * s + oz * c, px = b.hx + 0.75 - Math.abs(u), pz = b.hz + 0.75 - Math.abs(v); if (px > 0 && pz > 0) { const [pu, pv] = px < pz ? [px * (u < 0 ? -1 : 1), 0] : [0, pz * (v < 0 ? -1 : 1)]; T.position.x += pu * c - pv * s; T.position.z += pu * s + pv * c; } }
    T.position.y = this.yellT > 0 ? Math.abs(Math.sin(this.t * 11)) * 0.07 : mv > dt ? Math.abs(Math.sin(this.t * 9)) * 0.04 : 0; const walk = mv > dt; T.rotation.y = walk ? Math.atan2(-dx, -dz) : Math.atan2(-(r.x - P.x), -(r.z - P.z)); T.pose(this.end ? 'cheer' : this.phase === 1 && this.yellT <= 0 ? 'admire' : this.yellT > 0 && this.tmood === 'panic' && Math.sin(this.t * 0.9) > 0.5 ? 'panic' : 'signal', this.t);
    if (on && this.t > this.niceAt) { this.niceAt = this.t + 7 + Math.random() * 4; if (this.bubT < 0 && !this.kids.on) this.say('k_nice', 1); }
  }
  /** Spots a couple of metres off the side of the rig, where she's hardest to ignore, then the fallbacks. */
  near() {
    const out = [], B = this.boxes(this.r); for (const [i, b] of B.slice(0, this.phase === 2 ? 2 : 1).entries()) for (const e of [1, -1]) for (const o of [1.7, 2.3, 3]) for (const k of [0.9, 0.4, -0.2, -0.8]) { const u = e * (b.hx + o), w = k * b.hz, x = b.x + Math.cos(b.a) * u - Math.sin(b.a) * w, z = b.z + Math.sin(b.a) * u + Math.cos(b.a) * w, q = { x, z, hx: 0.45, hz: 0.45, a: 0 }; if (!this.obs.some(p => !p.off && overlap(p, q)) && !this.cars.some(c => c.visible && Math.hypot(c.position.x - x, c.position.z - z) < 4)) out.push([x, z, 0]); }
    return [...out, ...SPOTS.map(([x, z]) => [x, z, 1])];
  }
  /** Where the rig is and will be over the next few seconds: both ways while it's stopped, otherwise the way it's going. */
  sweep() {
    const out = [], d = this.v < -0.05 || (input.wantBrake && this.v < 0.3) ? -1 : this.v > 0.05 || input.wantGo ? 1 : 0; for (const k of d ? [d] : [-1, 1]) { const q = { ...this.r }, st = d ? this.st : 0, n = k < 0 ? 15 : 12; for (let i = 0; i <= n; i++) { if (i % 3 === 0) out.push(...this.boxes(q)); if (Math.abs(q.th - q.tt) < 1.05 || !this.on) rigStep(q, k, st, 0.5); if (!this.on) q.tt = VAN.th; } }
    return out;
  }
  bubbles() { const up = (o, h) => o.position.clone().setY(h); placeBubbles(this.G, this.cam, [{ el: this.yel, on: this.yellT > 0, at: up(this.tan, 2.0) }, { el: this.bub, on: this.bubT > 0, at: this.talker && up(this.talker, 2.1) }, this.kids.bubble], this.phase === 0 ? [this.ring.position] : []); }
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
  pull() { A.S.good(); this.G.later(500, () => { if (this.phase !== 1) return; this.phase = 2; this.dir = 0; this.yellAt = this.t + 0.7; this.first = 1; for (const q of this.dots) q.d.remove(); this.dots = []; hud().classList.remove('ended'); flash('<em>Tow her out</em><small>Straight out to the right, or use Kerry\'s driveway to turn.</small>', 'town', 2600); }); }
  lose(n) { this.clean = Math.max(0, this.clean - n); }
  update(dt) {
    this.t += dt; const c0 = this.ctl.tick(dt, 7), c = { ...(this.G.auto ? this.G.auto(this) : c0) }, on = this.live && !this.end && this.phase !== 1, tow = this.phase === 2; const heap = on && Math.abs(this.v) > 0.05 && this.brk.over(this.boxes(this.r).slice(0, this.on ? 2 : 1)), top = heap ? 0.8 : 9, easy = c.go && c.gas !== undefined && this.v > -0.05, want = on ? clamp(c.go ? (tow ? 4.6 : 3) * (c.gas ?? 1) : c.brake ? -1.7 : 0, -top, top) : 0; if (heap && (this.heapAt = (this.heapAt || 0) - dt) < 0) { this.heapAt = 0.45; this.jar = Math.max(this.jar, 0.35); this.hurt(0.4); A.S.scrape(0.2); } this.v += clamp(want - this.v, -dt * 4, dt * (easy ? 0.9 : tow ? 2.6 : 4));
    c.steer = clamp(c.steer + this.kids.update(dt, on), -1, 1); const r = this.r, old = { ...r }, rev = this.v < -0.02 || (c.brake && this.v < 0.3); const ts = c.steer * MAXS; this.st += clamp(ts - this.st, -dt * 2.6, dt * 2.6); if (Math.abs(this.v) > 0.004) { rigStep(r, this.v, this.st, dt); if (!this.on) r.tt = VAN.th; } this.cool -= dt; this.warn -= dt;
    const bend = Math.abs(r.th - r.tt); if (tow && (bend > (this.v < 0 ? 1.2 : 1) || (this.v < 0 && bend > 1 && bend > Math.abs(old.th - old.tt)))) { // in reverse it stops while full lock can still straighten it
      const back = this.v < 0; Object.assign(r, old); if (back) this.v = 0; else r.tt += (r.th - r.tt > 0 ? 1 : -1) * dt; if (this.cool <= 0) { this.cool = 2; this.lose(back ? 5 : 2); flash('Jackknife!', 'bad'); A.S.thud(); } }
    if (on) this.solid(old, dt);
    // coupling
    let gap = null; if (this.phase === 0) { const [bx, bz] = this.ball(), dx = CUP[0] - bx, dz = CUP[1] - bz; gap = Math.hypot(dx, dz); if (on && gap < 0.30 && Math.abs(this.v) < 2) { const bend = Math.abs(r.th - VAN.th); if (bend < 1.08) this.couple(); else if (this.warn <= 0) { this.warn = 3; flash('Too crooked. Straighten up a bit', 'bad'); } }
      const d = this.v > 0.4 ? 1 : this.v < -0.4 ? -1 : 0; if (on && d && d !== this.dir) { if (d > 0 && this.dir) { this.goes++; if (gap < 2.5) this.yell('t_miss'); } this.dir = d; }
      const show = this.phase === 0 && on; this.guide.visible = show && rev; if (this.guide.visible) { const q = { ...r }, a = this.guide.geometry.attributes.position; for (let i = 0; i < 30; i++) { const [x, z] = this.ball(q); a.setXYZ(i, x, 0.6, z); rigStep(q, -1.5, this.st, 0.13); } a.needsUpdate = true; } }
    if (tow) { const g = this.guide.visible = on && rev && !this.G.rode; if (g) { // where Bertie's tail is headed
      const q = { ...r }, a = this.guide.geometry.attributes.position; for (let i = 0; i < 30; i++) { const [hx, hz] = this.ball(q), [x, z] = fwd({ x: hx, z: hz, th: q.tt }, -6.2); a.setXYZ(i, x, 0.3, z); if (Math.abs(q.th - q.tt) < 1.05) rigStep(q, -1.5, this.st, 0.13); } a.needsUpdate = true; }
      const nose = fwd(r, L), tail = fwd({ x: this.ball()[0], z: this.ball()[1], th: r.tt }, -LT); if (!this.kd && inside(PAVED.northDrive, ...nose)) { this.kd = 1; this.yell('t_kerry'); this.say('k_drive', 1); } if (this.kd && !this.hd && inside(PAVED.homeDrive, ...tail)) { this.hd = 1; this.yell('t_home'); } }
    this.rv += clamp((tow && on && rev ? 1 : 0) - this.rv, -dt * 1.2, dt * 1.2);
    if (this.phase === 0) { this.ring.visible = this.dot.visible = true; const k = 1 + Math.sin(this.t * 5) * 0.08; this.ring.scale.set(k, 1, k); }
    if (this.phase >= 1 && this.jobs.jockey && this.anim > 0) { this.anim = Math.max(0, this.anim - dt * 1.4); this.G.bertie.setJockey(this.anim); }
    this.place(dt); this.G.shark.brakeMat.emissiveIntensity = on && !c.go && !c.brake ? 2.6 : 0.7;
    if (on && Math.abs(this.v) > 0.25) this.wheels(dt);
    this.traffic(dt);
    if (tow && !this.end && (r.x > 33 || r.z < -36)) this.close();
    for (const b of this.blokes) { if ((this.moodT || 0) < 0) b.mood = b === this.blokes[1] ? 'admire' : ''; b.pose(b.mood, this.t); b.rotation.y = Math.atan2(-(r.x - b.position.x), -(r.z - b.position.z)); } this.moodT = (this.moodT || 0) - dt; this.bubT = (this.bubT || 0) - dt; if (this.bubT < 0) this.bub.classList.remove('show');
    this.dodgers(dt); this.brk.update(dt, this.G.renderer.domElement.height / (2 * Math.tan(this.cam.fov * Math.PI / 360))); if (this.rig < 45 && Math.random() < dt * (this.rig < 20 ? 14 : 6)) this.steam(1);
    const p = Math.round(this.pat); if (p !== this.up) { this.up = p; this.uPat.querySelector('i').style.width = p + '%'; this.uPat.className = 'cond' + (p < 30 ? ' low' : ''); } const rg = Math.round(this.rig); if (rg !== this.urig) { this.urig = rg; const e = this.uPat.querySelector('.rigbar'); e.firstChild.style.width = rg + '%'; e.classList.toggle('low', rg < 35); } const cl = Math.round(this.clean); if (cl !== this.uc) { this.uc = cl; this.uClean.textContent = cl; } const info = this.phase === 0 ? `${gap.toFixed(1)} m to go` : tow ? this.G.rode ? 'Driver\'s seat' : `Hitch ${Math.round(Math.abs(r.th - r.tt) * 57.3)}°` : 'Hitch up'; if (info !== this.ui2) { this.ui2 = info; this.uInfo.textContent = info; }
    A.drive(Math.abs(this.v) * 1.4, on && (c.go || c.brake) ? 0.6 : 0, false); if (rev && on && Math.floor(this.t * 1.6) !== this.bp) { this.bp = Math.floor(this.t * 1.6); A.S.beep(); }
    this.camera(Math.min(1, dt * 3)); this.kids.shake(this.cam, 0.16); if (this.jar > 0) { this.jar = Math.max(0, this.jar - dt * 2.4); const k = this.jar * this.jar * (this.inSeat ? 0.05 : 0.22); this.cam.position.x += Math.sin(this.t * 71) * k; this.cam.position.y += Math.sin(this.t * 83) * k; } this.tanya(dt); this.bubbles(); this.sky.follow(new THREE.Vector3(r.x * 0.7 + CUP[0] * 0.3 * (tow ? 0 : 1) + (tow ? r.x * 0.3 : 0), 0, r.z), this.cam);
    if (this.phase === 1) { this.G.bertie.updateMatrixWorld(); for (const q of this.dots) { const v = q.p.clone().applyMatrix4(this.G.bertie.matrixWorld).project(this.cam); q.d.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px,${(-v.y * 0.5 + 0.5) * innerHeight}px)`; } }
  }
  hurt(n) { this.rig = Math.max(0, this.rig - n); if (this.rig <= 0 && !this.end) this.dead(); }
  steam(n) { const p = this.G.shark.localToWorld(new THREE.Vector3(0.2, 1.1, -2.0)); this.brk.mess.puff(p, n, { col: 0xd5dadc, size: 0.3, grow: 1.2, life: 1.2, vel: [0, 1.5, 0], spread: 0.3, a: 0.35 }); }
  /** Kerry and next door get out of the way rather than being run over. */
  dodgers(dt) { const B = this.boxes(this.r).slice(0, this.on ? 2 : 1); for (const b of this.blokes) for (const k of B) { const c = Math.cos(k.a), s = Math.sin(k.a), dx = b.position.x - k.x, dz = b.position.z - k.z, u = dx * c + dz * s, w = -dx * s + dz * c, pu = k.hx + 1 - Math.abs(u), pw = k.hz + 1 - Math.abs(w); if (pu < 0 || pw < 0) continue; const [eu, ew] = pu < pw ? [Math.sign(u) || 1, 0] : [0, Math.sign(w) || 1], m = Math.min(Math.min(pu, pw), dt * 5); b.position.x += (eu * c - ew * s) * m; b.position.z += (eu * s + ew * c) * m; } }
  /** Anything solid stops the rig. What it does to the thing, and to the rig, depends on how fast it was hit. */
  solid(old, dt) {
    const r = this.r, B = this.boxes(r), B0 = this.boxes(old), G = this.G, rigs = [G.shark, G.bertie], n = this.on ? 2 : 1, stop = k => { Object.assign(r, old); this.v *= -k; if (Math.abs(this.v) < 0.1) this.v = 0; };
    const bump = (what, c, cost, hurt) => { this.hurt(hurt); this.jar = Math.max(this.jar, clamp(c.sp / 3.5, 0.15, 1)); if (this.rig < 100 && c.sp > 3.2 && hurt > 18) { G.shark.crack.visible = true; A.S.glass(14); } if (this.cool > 0 && c.sp < 1.2) return; this.hits++; this.lose(cost); flash(what, 'bad'); vibrate(c.sp > 2 ? 200 : 100); this.yell('t_told'); if (Math.random() < 0.5) this.say('k_oops', 1); this.cool = 1.6; };
    if (!this.on && (overlap(B[0], B[1]) || overlap(B[0], B[2]))) { const c = contact(B[0], overlap(B[0], B[1]) ? B[1] : B[2], B0[0], dt), p = clamp(c.sp / 4.6, 0, 1); if (c.sp > 0.9) { this.brk.bash(G.shark, c, 0.7, [0.6, 0.4, 0.5], 0.04 + p * 0.25); this.brk.crunch(G.bertie, c, p * 0.8, 0.9); A.S.impact(0.2 + p * 0.5); } else A.S.thud(); bump('That\'s Bertie, not a bollard', c, 12, c.sp > 0.9 ? c.sp * c.sp * 1.5 : 0); stop(0.2); return; }
    for (const Q of this.q) if (Q.car.visible) { const car = Q.car, q = { x: car.position.x, z: car.position.z, hx: 0.95, hz: 2.35, a: -car.rotation.y }; for (let i = 0; i < n; i++) if (overlap(B[i], q)) { const c = contact(B[i], q, B0[i], dt), p = clamp((c.sp + 0.5) / 4.6, 0, 1); if (this.cool <= 0 || c.sp > 1.2) { this.brk.crunch(car, c, p); this.brk.bash(rigs[i], c, 0.8, [0.9, 0.55, 0.7], 0.04 + p * 0.25); this.brk.glass(c.x, 0.9, c.z, 6 + p * 14 | 0); A.S.impact(0.25 + p * 0.5); this.brk.note({ name: 'a neighbour\'s car' }, 'dented'); this.mine = Q; } bump('You hit a neighbour\'s car', c, 18, c.sp * c.sp * 1.6); if (this.mine) { this.say('mycar', this.mine); this.mine = null; } Q.back = 2; if (overlap(B0[i], q)) return; stop(0.15); return; } }
    for (const o of this.obs) { if (o.off || Math.abs(o.x - r.x) > 16 + o.hx + o.hz || Math.abs(o.z - r.z) > 16 + o.hx + o.hz) continue; const i = overlap(B[0], o) ? 0 : n > 1 && overlap(B[1], o) ? 1 : -1; if (i < 0) continue; const c = contact(B[i], o, B0[i], dt), stuck = overlap(B0[i], o); if (stuck && c.sp < 0.45) return;
      const h = this.brk.hit(o, c, i ? 'bertie' : 'shark', rigs[i]), soft = o.k === 'bin'; if (h.clear) o.off = true; bump(`${i ? 'Bertie' : 'The Shark'} ${h.did} ${h.what || o.name}`, c, h.soft ? 4 : soft ? 6 : 14, h.hurt * (i ? 1.2 : 1)); if (h.clear) { this.v *= soft ? 0.7 : 0.25; if (!soft) Object.assign(r, old); } else if (!stuck) stop(0.15); return; }
  }
  /** Too bent to go on. */
  dead() {
    this.end = 2; this.live = false; this.v = 0; hud().classList.add('ended'); this.steam(26); A.S.steam(); A.S.stuck(); this.yell('t_told'); const done = list(this.brk.broke), G = this.G;
    G.later(2200, () => { if (this.end !== 2) return; clearHud(); card(`${stripes}<h2>That's as far as she goes</h2><p>The Shark's cooked and Kalbarri is still 585 km away. The tow truck driver has asked for a photo.</p><p>${done ? `You ${done}.` : ''} <b>Kerry:</b> "Lovely effort, though, love."</p>`, [['Have another go', () => { closeCard(); this.exit(); this.enter(); }, 1], ['Main menu', () => { closeCard(); G.go('menu'); }]]); });
  }
  wheels(dt) {
    const r = this.r, W = []; for (const e of [-0.83, 0.83]) W.push(fwd(r, 0, e), fwd(r, L, e)); if (this.on) { const [hx, hz] = this.ball(); for (const e of [-0.92, 0.92]) W.push(fwd({ x: hx, z: hz, th: r.tt }, -LT, e)); }
    const d = Math.sign(this.v), gx = Math.sin(r.th) * d, gz = -Math.cos(r.th) * d, j = this.brk.garden(W, gx, gz, Math.abs(this.v)); if (j) { this.jar = Math.max(this.jar, 0.3 + j * 0.5); this.v *= j > 0.9 ? 0.1 : 0.55; this.hurt(j * 2.5); A.S.thud(); vibrate(60); } if ((this.rutAt = (this.rutAt || 0) + Math.abs(this.v) * dt) > 0.38) { const len = this.rutAt + 0.01; this.rutAt = 0; for (const [i, [x, z]] of W.entries()) if (ground(x, z)) this.brk.mess.skid(-z, x, i > 3 ? r.tt : r.th, 0.2, len); }
    let bed = 0, lawn = 0; for (const [x, z] of W) { const g = ground(x, z); if (g === 2) bed++; else if (g === 1) lawn++; } if (!bed && !lawn) return; this.lose(dt * (bed * 9 + lawn * 1.6)); if (bed) this.beds += dt; if (this.warn <= 0) { this.warn = 2.6; flash(bed ? 'Not the garden!' : 'Off the lawn!', 'bad', 1000); A.S.thud(); if (W.some(w => w[1] < -6 && w[0] < 7.5 && ground(...w))) this.say('k_mine', 1); else this.say(bed ? 'bed' : 'lawn', 0); }
  }
  /** Cars queue behind whatever is on the court; the bar drops while they're held up. */
  traffic(dt) {
    if (!this.live) return; const B = this.boxes(this.r), blocks = (x, z) => { const q = { x, z, hx: 1.2, hz: 1.2, a: 0 }; return overlap(B[0], q) || (this.on && overlap(B[1], q)); }; let held = 0;
    this.q.forEach((q, i) => {
      if (this.t < q.at) return; const car = q.car; car.visible = true; let clear = 40; for (let d = 1; d < 13; d += 0.8) { const [x, z] = laneAt(Math.max(0, q.s) + d + 2.4); if (blocks(x, z)) { clear = d; break; } }
      if (q.s < HOLD + 1.5 && clear > HOLD - q.s + 4.2) for (let d = 4; d < 32; d += 1) { const [x, z] = laneAt(Math.max(0, q.s) + d); if (x > 7) break; if (blocks(x, z)) { clear = Math.max(2.5, HOLD - q.s + 4.2); break; } }
      const mine = clear < 20; if (i) clear = Math.min(clear, this.q[i - 1].s - q.s - 6.4); q.back = (q.back || 0) - dt; const nx = this.q[i + 1], roomy = !nx || q.s - nx.s > 6.6 || this.t < nx.at, want = (q.back > 0 || clear < 2.4) && q.s > 0 ? (roomy ? -1.6 : 0) : clamp((clear - 4.2) * 0.9, 0, 7);
      if (want < 0 && nx) nx.back = 0.5; q.v += clamp(want - q.v, -dt * 9, dt * 2.5); q.s = Math.max(q.s < 0 ? q.s : 0, q.s + q.v * dt); if (q.v < 0.4 && clear < 20 && (mine || q.s > 0)) { held++; q.wait += dt; }
      const [x, z, th] = laneAt(Math.max(0, q.s)); car.position.set(x, 0, z); let dth = -th - car.rotation.y; dth = Math.atan2(Math.sin(dth), Math.cos(dth)); car.rotation.y += q.s < 1 ? dth : dth * Math.min(1, dt * 3);
      if (!q.past && x > 7 && q.wait > 1.5 && !this.end && this.t > 1) { q.past = 1; this.lets++; const cross = q.wait > 14; this.pat = Math.min(100, this.pat + (cross ? 5 : 12)); this.say(cross ? 'ta2' : 'ta', q); if (!cross) A.S.good(); }
    });
    // once the front car is well gone it turns up again later, as the next neighbour
    if (this.q[0].s > 118) { const q = this.q.shift(), l = this.q[0]; Object.assign(q, { s: -9, v: 0, wait: 0, honk: 5, past: 0, back: 0, at: Math.max(this.t + 9 + Math.random() * 8, l.at + 7) }); q.car.visible = false; mend(q.car); this.q.push(q); if (l.s < 0 && !l.car.visible) l.s = 0; }
    // the longer the longest wait, the faster they lose patience
    const worst = held ? Math.max(...this.q.filter(q => q.car.visible && !q.past).map(q => q.wait), 0) : 0, tier = worst > 24 ? 3 : worst > 13 ? 2 : worst > 5 ? 1 : 0; if (held && !this.end) this.pat = Math.max(0, this.pat - dt * Math.min(1.6, 0.25 + worst * 0.06));
    if (tier !== this.tier) { this.tier = tier; this.uPat.querySelector('b').textContent = ['Neighbours', 'Neighbours: antsy', 'Neighbours: cranky', 'Neighbours: ropeable'][tier]; }
    if (this.pat <= 0 && !this.fed) { this.fed = 1; flash('<em>That\'s it</em><small>The whole court has come out to complain.</small>', 'bad', 2400); A.S.lean(); this.say('wait3', 0); }
    const f = this.q.find(q => q.car.visible && !q.past && q.wait > 2); if (held && f && !this.end) { f.honk -= dt; if (f.honk < 0) { f.honk = [6, 5.5, 4.5, 3.6][tier]; [() => {}, A.S.toot, A.S.horn, A.S.lean][tier](); this.say('wait' + tier, f); if (tier === 1 && this.phase === 2 && !this.told) { this.told = 1; flash('<small>Pull into a driveway and they can get past</small>', 'small', 2200); } } }
  }
  camera(k) {
    if (this.inSeat) { this.G.cab.sit(this.cam, this.st, this.v < -0.05, this.G.dt); this.pp = null; return; } this.G.cab.stand(this.cam, 50, 0.5);
    const r = this.r; let p, l; if (this.phase === 0) { const [bx, bz] = this.ball(), gap = Math.hypot(CUP[0] - bx, CUP[1] - bz), q = clamp((gap - 0.8) / 5, 0, 1), mx = (bx + CUP[0]) / 2, mz = (bz + CUP[1]) / 2, h = lerp(clamp(r.th, -1.2, 1.2), VAN.th, 0.25);
      if (this.view === 0) { const d = lerp(4.2, 7, q), u = lerp(5.6, 10.5, q); const a = lerp(0.3, -0.5, q); p = [mx - Math.sin(h) * (d + 0.8), u + 0.6, mz + Math.cos(h) * (d + 0.8)]; l = [mx + Math.sin(h) * a, 0.4, mz - Math.cos(h) * a]; } else if (this.view === 1) { p = [mx, lerp(7, 15, q), mz + 0.01]; l = [mx, 0, mz]; } else { p = [CUP[0] - 1.7, 2.0, CUP[1] + 1.1]; l = [mx, 0.5, mz]; } }
    else if (this.phase === 1) { p = [CUP[0] - 2.5, 2.3, CUP[1] - 0.5]; l = [CUP[0] + 0.1, 0.55, CUP[1] + 0.2]; }
    else { const [hx, hz] = this.ball(), t = r.tt, h = lerp(t, r.th, 0.45), m = [hx - Math.sin(t) * 1.6, hz + Math.cos(t) * 1.6]; if (this.view === 0) { const R = this.rv * this.rv * (3 - 2 * this.rv), H = smooth(-2.5, 1.5, hz) * (hx < 2 ? 1 : 0), b = lerp(lerp(10.5, 12, R), 2.2, H), a = lerp(3.2, -1.6, R) * (1 - H) + H * 0.6; p = [m[0] - Math.sin(h) * b, lerp(lerp(10.2, 13.5, R), 19, H),  m[1] + Math.cos(h) * b]; l = [m[0] + Math.sin(h) * a, 0, m[1] - Math.cos(h) * a]; } else if (this.view === 1) { p = [m[0] + 1, 25, m[1] - 1.99]; l = [m[0] + 1, 0, m[1] - 2]; } else { p = [m[0] - Math.sin(h - 0.5) * 9, 4.2, m[1] + Math.cos(h - 0.5) * 9]; l = [m[0] + Math.sin(h) * 4, 0.8, m[1] - Math.cos(h) * 4]; } }
    const P1 = new THREE.Vector3(...p), L1 = new THREE.Vector3(...l); if (!this.pp || k === 1) { this.pp = P1.clone(); this.ll = L1.clone(); } this.pp.lerp(P1, k); this.ll.lerp(L1, k); this.cam.position.copy(this.pp); this.cam.lookAt(this.ll); const L = this.G.pad.look; if (this.phase !== 1 && !this.end) { L.ease(this.G.dt, this.v > 0.5, 2.5); L.swing(this.cam, this.ll, mid.copy(this.phase ? this.G.bertie.position : this.G.shark.position).setY(1.2), this.G.dt, { solids: this.obs }); }
  }
  close() {
    this.end = 1; const G = this.G, sc = Math.round(this.clean * 0.6 + this.pat * 0.4); G.trip.hitch = sc / 100; G.trip.bent = !!(G.shark.bent || G.bertie.bent); G.keep('drive'); const el1 = G.honour('hitch', sc >= 60), paid = G.earn(sc * 1.5); A.S.cheer(); this.say('k_out', 1); this.yell('t_out'); this.live = false; hud().classList.add('ended');
    const v = this.fed ? 'You got out, but the neighbours have started a petition.' : sc > 88 ? 'The whole court came out to watch. Nobody had a word to say.' : sc > 65 ? 'Not bad. Next door only shook their head once.' : sc > 40 ? 'You\'ll be hearing about this at the Christmas drinks.' : 'Best stay away until the petunias grow back.';
    G.later(1400, () => { clearHud(); card(`${stripes}<h2>${sc}% neighbourly</h2><div class="stats"><div><b>${Math.round(this.clean)}</b>tidy driving</div><div><b>${Math.round(this.pat)}%</b>patience left</div><div><b>${this.hits}</b>bumps</div><div><b>${this.lets}</b>let past</div></div><p><b>You earned $${paid}.</b> ${v}</p>${this.brk.broke.size ? `<p class="note">On the way out you ${list(this.brk.broke)}.</p>` : ''}<p><b>Tanya:</b> ${this.hits ? '"I told you you\'d hit something."' : '"You nearly hit everything."'} <b>Kerry:</b> "Ten out of ten, love."</p>${el1}`, [[G.solo ? 'Main menu' : 'Drive to Kalbarri', () => { closeCard(); G.go(G.solo ? 'menu' : 'drive'); }, 1], ['Hitch again', () => { closeCard(); this.exit(); this.enter(); }]]); });
  }
}
