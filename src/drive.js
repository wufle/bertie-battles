// The main event: Perth to Kalbarri with Bertie on the back.
import { THREE, clamp, lerp, smooth, pick } from './lib.js';
import * as P from './models/props.js';
import { SHARK } from './models/shark.js';
import { Sky, Road, LEGS, TRIP, legAt, kmAt, KM_TOTAL, SERVOS, SLIP, BAY, sealed } from './world.js';
import { Power, Gauges, Bowser } from './power.js';
import * as A from './audio.js';
import { Kids, placeBubbles } from './talk.js';
import { $, el, hud, clearHud, onTap, controls, flash, card, closeCard, vibrate, stripes, input } from './ui.js';

const LANE = 1.85, W = 1.25, HITCH = -SHARK.ballZ, LT = 3.73; // W: world metres per real metre, so the scenery moves along
const K = kmh => kmh / 3.6 * W;
const UHF = {
  onc: ['Copy southbound, big fella with two trailers comin\' at ya.', 'Heads up northbound, road train round the bend.', 'Keep left there, cobber. She\'s a wide one.'],
  slow: ['Got ya in me mirrors, caravan. You\'re right to go round.', 'Clear ahead, driver. Come round when you like.'], slowvan: ['Slow van ahead. Bloke\'s admirin\' the wildflowers.', 'Grey nomads up front, doing seventy-five and lovin\' it.'],
  roo: ['Roos on the verge, slow \'er down.', 'Skippy and his mates up ahead.'], emu: ['Emus about. No road sense whatsoever.'], cow: ['Cow on the road. She won\'t be movin\'.'], willy: ['Willy-willy crossin\' ahead, hold the wheel.'], cam: ['Revenue raiser ahead. Mind your speed.'],
};

export class Drive {
  constructor(G) {
    this.G = G; this.scene = new THREE.Scene(); this.sky = new Sky(this.scene, G.renderer, { shadow: 13 }); this.road = new Road(this.scene); this.cam = new THREE.PerspectiveCamera(56, 1, 0.3, 1200); this.view = 0; this.pool = {}; this.o = {}; this.o2 = {};
    const n = 90, g = new THREE.BufferGeometry(); this.dustP = new Float32Array(n * 3).fill(-999); this.dustV = Array.from({ length: n }, () => ({ t: 0, v: [0, 0, 0] })); g.setAttribute('position', new THREE.BufferAttribute(this.dustP, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc98a5c, size: 1.7, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.5, depthWrite: false })); this.dust.frustumCulled = false; this.scene.add(this.dust); this.dustI = 0;
  }
  enter({ from = 0 } = {}) {
    const G = this.G; this.S = from; this.d = -LANE; this.v = from ? K(60) : 0; this.psi = 0; this.ty = this.road.at(from).a; this.sw = 0; this.swv = 0; this.cond = 100; this.pts = from ? this.savePts || 0 : 0; this.t = 0; this.ents = []; this.nextE = from + 190; this.inv = 0; this.shake = 0; this.leg = -1; this.quietUntil = 0; this.stats = from && this.stats ? this.stats : { hits: 0, waves: 0, pies: 0, near: 0, fines: 0, time: 0 }; this.done = false; this.over = false; this.spinT = 0; this.boost = 0;
    this.power = new Power(from ? this.saveP : null); if (!from) { this.bill = 0; this.rescues = 0; this.saveP = null; } this.used = from ? this.used : new Set(); this.pump = null; this.rejoin = 0;
    this.pack = G.trip.pack ?? 0.6; this.crit = 98 + this.pack * 24 + (G.has('sway') ? 14 : 0); this.cp = from;
    this.scene.add(G.shark, G.bertie); G.bertie.setCamp(0); G.shark.rotation.set(0, 0, 0);
    this.ui(); this.road.warm = false; this.road.update(this.S); this.place(0); this.camera(1); A.musicVol(0.32);
    if (!from) { card(`${stripes}<h2>Perth to Kalbarri</h2><p>Keep left. The Shark cruises on its own. <b>GO</b> to overtake, <b>BRAKE</b> for wildlife. <b>HORN</b> shifts roos. <b>WAVE</b> at oncoming drivers, you're not an animal.</p><p>One tank won't make it. Steer left into a <b>servo</b> to fill up. Tap the gauges for <b>EV mode</b>: no petrol while the battery lasts, but overtaking needs battery too. Braking tops it up.</p><p class="note">${this.pack > 0.75 ? 'Bertie is packed beautifully and will sit steady past ' : this.pack > 0.45 ? 'Bertie is packed all right. The wobbles start around ' : 'Bertie is packed like a dog\'s breakfast. The wobbles start around '}${Math.round(this.crit)} km/h.</p>`, [['Hit the road', () => { closeCard(); this.live = true; A.S.horn(); }, 1]]); this.live = false; } else this.live = true;
  }
  exit() { A.hornUp(); hud().classList.remove('atservo'); for (const e of this.ents) this.scene.remove(e.obj); this.ents = []; A.quiet(); clearHud(); }
  ui() {
    clearHud(); this.ctl = controls({}); const h = hud(), top = el('div', 'topbar', '', h);
    this.uCond = el('div', 'cond', '<b>Bertie</b><div class="bar"><i></i></div>', top); this.uTrip = el('div', 'trip', '<div class="line"><i></i>' + LEGS.map(l => `<u style="left:${l.s0 / TRIP * 100}%"></u>`).join('') + SERVOS.map(q => `<s style="left:${q.s / TRIP * 100}%"></s>`).join('') + '</div><span></span>', top);
    const right = el('div', 'tr', '', top); this.uPts = el('div', 'pts', '0', right); onTap(el('button', 'ic', 'View', right), () => { this.view = (this.view + 1) % 3; A.S.tap(); }); onTap(el('button', 'ic', 'II', right), () => this.G.pause());
    this.uSpd = el('div', 'spd', '<b>0</b><span>km/h</span>', h); this.uRadio = el('div', 'radio', '', h); this.gauges = new Gauges(() => this.live && this.power.toggle()); this.kids = new Kids(this.G, 'drive', 16);
    const horn = el('button', 'act horn', 'HORN', h), wave = el('button', 'act wave', 'WAVE', h); horn.addEventListener('pointerdown', e => { e.preventDefault(); try { horn.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.horn(); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) horn.addEventListener(k, A.hornUp); horn.addEventListener('contextmenu', e => e.preventDefault()); wave.addEventListener('pointerdown', e => { e.preventDefault(); this.wave(); });
    input.onKey = k => { if (k === 'h') { this.horn(); setTimeout(A.hornUp, 350); } if (k === 'e' && this.live) this.power.toggle(); if (k === ' ') this.wave(); if (k === 'v') this.view = (this.view + 1) % 3; };
  }
  radio(k) { this.uRadio.textContent = 'UHF 40: ' + pick(UHF[k]); this.uRadio.classList.add('show'); A.S.radio(); clearTimeout(this.rt); this.rt = setTimeout(() => this.uRadio.classList.remove('show'), 4200); }
  score(n, why) { this.pts = Math.max(0, this.pts + n); if (why) { const p = el('div', 'pop ' + (n < 0 ? 'bad' : ''), `${n > 0 ? '+' : ''}${n} ${why}`, hud()); p.style.marginTop = document.querySelectorAll('.pop').length * 28 - 28 + 'px'; setTimeout(() => p.remove(), 1500); } }
  horn() { if (!this.live) return; A.hornDown(); for (const e of this.ents) if (e.type === 'roo' && e.wait && e.s - this.S < 85 && e.s > this.S) { e.wait = false; e.scared = true; e.vd = Math.sign(e.d) * 6; if (!this.hornPt) { this.score(20, 'shooed a roo'); } } }
  wave() {
    if (!this.live || this.waveCd > 0) return; this.waveCd = 0.6; const e = this.ents.find(q => q.onc && !q.waved && q.s - this.S < 120 && q.s > this.S - 4);
    if (e) { e.waved = true; this.stats.waves++; const n = 25 + Math.min(100, this.stats.waves * 5); this.score(n, pick(['waved back', 'two-finger wave returned', 'g\'day acknowledged', 'nod received'])); A.S.good(); if (e.kind === 'truck') A.S.truck(); } else flash('Waved at nobody', 'small', 700);
  }

  // ---------------------------------------------------------------- hazards
  add(type, obj, s, d, o = {}) { const e = { type, obj, s, d, vs: 0, vd: 0, yaw: 0, hl: 0.6, hw: 0.5, t: Math.random() * 3, ...o }; this.scene.add(obj); this.ents.push(e); return e; }
  get(kind, make) { const p = this.pool[kind] ||= []; const f = p.find(m => !m.parent); if (f) return f; const m = make(); p.push(m); return m; }
  vehicle(kind, s, onc, kmh) {
    const C = [0xf0f0ee, 0x9c2f2a, 0x3b5a78, 0xc9b27c, 0x55605a, 0xd9d4c6]; let obj;
    if (kind === 'truck') obj = this.get('truck' + (Math.random() > 0.5), () => P.makeRoadTrain(pick([0xb3221c, 0x1d4f8f, 0x2c6b45]))); else if (kind === 'tourer') obj = this.get('tourer', P.makeTourer); else { const t = pick(['wagon', 'sedan', 'ute']), c = pick(C); obj = this.get(t + c, () => P.makeCar(t, c)); }
    return this.add('car', obj, s, onc ? LANE : -LANE, { kind, onc, vs: K(kmh) * (onc ? -1 : 1), yaw: onc ? Math.PI : 0, hl: obj.dims.l / 2, hw: obj.dims.w / 2, solid: kind === 'truck' ? 60 : 38 });
  }
  roos(s, n = 1) { const side = Math.random() > 0.5 ? 1 : -1; for (let i = 0; i < n; i++) this.add('roo', this.get('roo', () => P.makeRoo()), s + i * 5, side * (7 + Math.random() * 3), { wait: true, trig: (1.5 + Math.random() * 0.9) * (this.G.has('lightbar') ? 1.55 : 1), spd: 4.5 + Math.random() * 2.2, hl: 0.8, hw: 0.45, solid: 16, yaw: -side * Math.PI / 2, turny: Math.random() < 0.25 }); }
  spawn() {
    const s = this.S + 430, L = LEGS[legAt(Math.min(s, TRIP - 1))], li = legAt(s), prog = this.S / TRIP, q = [];
    const w = { onc: 5, oncTruck: 2 + prog * 2, slowvan: 1.6, slowtruck: 1 + prog, roo: li === 0 ? 0 : 2.5 + (li >= 7 ? 5 : 0), emu: li === 3 ? 4 : li > 1 ? 0.8 : 0, cow: li === 6 ? 4 : 0, bob: li ? 1.3 : 0, hole: 1.8, scrap: 1.2, willy: li === 4 ? 4 : li > 1 ? 0.8 : 0, galah: li ? 1.1 : 0.4, cam: li === 0 || li === 5 ? 2 : 0.6, pie: this.cond < 45 ? 4 : 2.2, coffee: 1 };
    for (const k in w) q.push([k, w[k]]); let r = Math.random() * q.reduce((a, b) => a + b[1], 0), k = q[0][0]; for (const [n, x] of q) if ((r -= x) <= 0) { k = n; break; } if (k === this.lastK && k !== 'onc') k = 'onc'; this.lastK = k;
    const busy = this.ents.some(e => e.type === 'car' && !e.onc && e.s > this.S), calm = this.t < this.quietUntil;
    if ((k === 'slowvan' || k === 'slowtruck') && (busy || s > TRIP - 500)) k = 'pie'; if ((k === 'onc' || k === 'oncTruck') && calm) k = 'hole';
    if (k !== 'onc' && k !== 'oncTruck' && SERVOS.some(v => s > v.s - SLIP - 40 && s < v.s + 70)) k = 'onc';
    const lane = Math.random() < 0.72 ? -LANE : LANE, jit = (Math.random() - 0.5) * 1.6;
    if (k === 'onc') this.vehicle(pick(['c', 'c', 'c', 'tourer']), s, true, 92 + Math.random() * 16); else if (k === 'oncTruck') { this.vehicle('truck', s, true, 90); this.radio('onc'); }
    else if (k === 'slowvan') { this.vehicle('tourer', s - 150, false, 68); this.radio('slowvan'); } else if (k === 'slowtruck') { const e = this.vehicle('truck', s - 130, false, 66); e.call = true; }
    else if (k === 'roo') { this.roos(s, li >= 7 ? pick([1, 2, 3]) : pick([1, 1, 2])); if (Math.random() < 0.6) this.radio('roo'); } else if (k === 'emu') { const n = pick([2, 3]); for (let i = 0; i < n; i++) this.add('emu', this.get('emu', P.makeEmu), s + i * 4, -8 - i, { vs: 7 + i, vd: 1.6 + i * 0.3, hl: 0.7, hw: 0.45, solid: 16 }); this.radio('emu'); }
    else if (k === 'cow') { this.add('cow', this.get('cow', P.makeCow), s, pick([-LANE, -LANE, 0.4]), { yaw: pick([1.5, -1.4, 0.4]), hl: 1, hw: 1.0, solid: 26 }); this.radio('cow'); } else if (k === 'bob') this.add('bob', this.get('bob', P.makeBobtail), s, -4.5, { vd: 0.42, yaw: Math.PI / 2, hl: 0.5, hw: 0.6, solid: 0 });
    else if (k === 'hole') for (let i = 0; i < pick([1, 2]); i++) this.add('hole', this.get('hole', P.makePothole), s + i * 14, lane + jit * (i ? -0.6 : 0.6), { hl: 0.6, hw: 0.75, solid: 0 }); else if (k === 'scrap') this.add('scrap', this.get('scrap', P.makeTyreScrap), s, lane + jit * 0.5, { hl: 0.6, hw: 0.8, solid: 0 });
    else if (k === 'willy') { const g = Math.random() > 0.5 ? 1 : -1; this.add('willy', this.get('willy', P.makeWilly), s - 60, g * 22, { vd: -g * 3.4, hl: 2, hw: 2, solid: 0 }); this.radio('willy'); } else if (k === 'galah') for (let i = 0; i < 9; i++) this.add('galah', this.get('galah', P.makeGalah), s + Math.random() * 8, -LANE + (Math.random() - 0.5) * 5, { hl: 0.3, hw: 0.3, solid: 0, y: 0.15, wait: true, yaw: Math.random() * 6 });
    else if (k === 'cam') { this.add('cam', this.get('cam', P.makeSpeedCam), s, -6.1, { solid: 0, hw: 0.1, hl: 0.1 }); this.radio('cam'); } else if (k === 'pie') this.add('pie', this.get('pie', P.makePie), s, lane, { hl: 0.7, hw: 0.8, solid: 0, y: 0.9, pick: 1 }); else if (k === 'coffee') this.add('coffee', this.get('coffee', P.makeCoffee), s, lane, { hl: 0.7, hw: 0.8, solid: 0, y: 0.9, pick: 1 });
    this.nextE = this.S + lerp(135, 72, prog) * (0.75 + Math.random() * 0.6);
  }
  hurt(n, msg, sound = 'crash') { n *= 0.72 * (this.G.has('stoneguard') ? 0.8 : 1); this.cond = clamp(this.cond - n, 0, 100); if (n > 4) { this.stats.hits++; vibrate(n > 20 ? 220 : 90); } this.shake = Math.max(this.shake, Math.min(1, n / 25)); A.S[sound](); if (msg) flash(msg, 'bad'); }
  hit(e, part) {
    if (this.G.onHit && !e.done) this.G.onHit(e, part);
    const G = this.G; if (e.pick) { e.gone = true; if (e.type === 'pie') { this.cond = Math.min(100, this.cond + 14); this.stats.pies++; this.score(30, 'servo pie'); A.S.pie(); flash('Meat pie. Bertie approves.', 'good', 1100); } else { this.boost = 7; this.score(20, 'iced coffee'); A.S.pie(); flash('Iced coffee! Steady hands', 'good', 1100); } return; }
    if (e.done) return;
    switch (e.type) {
      case 'hole': e.done = true; if (Math.abs(this.v) > 6) { this.hurt(this.G.has('tyres') ? 2.5 : 5, pick(['Pothole! There goes the cutlery drawer', 'Clunk']), 'thud'); this.swv += (Math.random() - 0.5) * 0.9; } break;
      case 'scrap': e.done = true; this.hurt(6, 'Truck tyre. Classic.', 'thud'); this.swv += 0.6; break;
      case 'bob': e.done = true; e.fling = 1; this.score(-60, 'poor bobtail'); A.S.boing(); break;
      case 'galah': e.done = true; if (e.wait) this.hurt(1, 'Galahs, all of you', 'galah'); break;
      case 'willy': this.swv += (Math.random() - 0.5) * 3 * this.G.dt * 10; this.d += (Math.random() - 0.45) * 0.09; this.shake = Math.max(this.shake, 0.25); break;
      case 'cam': break;
      default: if (this.inv > 0 || e.done) return; {
        const rel = Math.abs(this.v - e.vs); if (e.type === 'car') { this.hurt(clamp(rel / K(110) * e.solid * (part ? 0.6 : 1), 8, 70), e.onc ? (e.kind === 'truck' ? 'You kissed a road train' : 'Head-on. Keep LEFT!') : 'Up the clacker!'); this.v = e.onc ? K(12) : Math.min(this.v, Math.max(K(20), e.vs * 0.8)); e.done = e.onc; if (e.onc) { e.yawV = 2.4; this.swv += 2; this.d = Math.min(this.d, -LANE); this.psi = 0; } else { this.S -= part ? 0 : 1.2; if (!part) this.v = Math.min(this.v, e.vs * 0.6); } this.inv = 2.4; }
        else { e.done = true; e.fling = 1; this.hurt(e.solid * (this.G.has('bullbar') ? 0.5 : 1), { roo: pick(['Boing! He\'s fine. You\'re not.', 'Skippy says no', 'Roo-ted']), emu: 'You lost the Emu War. Again.', cow: 'Moo-ving violation' }[e.type], 'boing'); A.S.thud(); this.v *= e.type === 'cow' ? 0.25 : 0.55; this.inv = 0.9; } }
    }
  }
  entities(dt) {
    const S = this.S, o = this.o, car = { s: S, d: this.d, hl: 2.65, hw: 0.95 }, st = S - 2.83 - LT, tr = { s: st, d: this.trailD, hl: 2.45, hw: 1.04 };
    for (const e of this.ents) {
      e.t += dt; const gap = e.s - S; e.s += e.vs * dt; e.d += e.vd * dt; let y = e.y || 0, moving = true;
      if (e.type === 'roo') { moving = !e.wait; if (e.wait && gap < Math.max(22, this.v * e.trig) && gap > 0) { e.wait = false; e.vd = -Math.sign(e.d) * e.spd; } if (e.turny && !e.wait && !e.scared && Math.abs(e.d) < 1) { e.turny = false; e.vd *= -1; } if (!e.wait) e.yaw = Math.sign(e.vd) * Math.PI / 2; }
      if (e.type === 'emu') { e.yaw = Math.atan2(e.vd, e.vs); if (e.d > -1 && !e.flip && gap < 30) { e.flip = 1; e.vd = Math.random() > 0.4 ? 3 : -2.4; } }
      if (e.type === 'galah') { if (e.wait && gap < this.v * 1.5 + 8) { if (!this.gal || this.t - this.gal > 2) { A.S.galah(); this.gal = this.t; } if (Math.random() < dt * 9) { e.wait = false; e.vd = (Math.random() - 0.3) * 9; e.vs = 6 + Math.random() * 9; e.vy = 4 + Math.random() * 3; } } if (!e.wait) { e.y += e.vy * dt; e.yaw = Math.atan2(e.vd, e.vs); } moving = !e.wait; }
      if (e.type === 'cam' && !e.done && gap < 4) { e.done = true; const k = this.v / W * 3.6; if (k > 114) { this.stats.fines++; this.score(-100, 'speeding fine'); A.S.camera(); $('#flashbulb').className = 'go'; setTimeout(() => { $('#flashbulb').className = ''; }, 250); } }
      if (e.type === 'car') {
        if (e.call && gap < 75) { e.call = false; this.radio('slow'); this.quietUntil = this.t + 9; } if (e.yawV) { e.yaw += e.yawV * dt; e.vs *= 1 - dt * 1.5; e.d += dt * 3; e.yawV *= 1 - dt; }
        if (e.onc && !e.passed && gap < -4) { e.passed = true; if (e.kind === 'truck') { const push = 1 + (1 - this.pack); this.swv -= 0.55 * push; this.psi -= 0.02 * push; this.shake = Math.max(this.shake, 0.35); A.S.whoosh(); } else A.S.whoosh(); }
        if (!e.onc && !e.passed && gap < -(e.hl + 9)) { e.passed = true; this.score(e.kind === 'truck' ? 120 : 60, e.kind === 'truck' ? 'passed a road train' : 'overtook'); A.S.good(); }
        if (!e.onc && !e.done) for (const q of this.ents) if (q !== e && q.type === 'car' && !q.onc && q.s > e.s && q.s - e.s < 40) e.vs = Math.min(e.vs, q.vs); }
      if (e.fling) { e.fy = (e.fy || 0) + (e.fv = (e.fv ?? 9) - 22 * dt) * dt; if (e.fy < 0) { e.fy = 0; e.fv *= -0.4; } y += e.fy; e.d += dt * 7 * (e.d < this.d ? -1 : 1); e.s += this.v * dt * 0.7; e.spin = (e.spin || 0) + dt * 8 * (e.fy > 0.1); }
      const f = this.road.at(e.s, e.d, o); let gy = f.y; if (Math.abs(e.d) > 5) gy = this.road.land(e.s, e.d);
      e.obj.position.set(f.x, gy + y, f.z); e.obj.rotation.set(e.type === 'car' ? f.pitch * (e.onc ? -1 : 1) : 0, -(f.a + e.yaw), e.fling ? e.spin : 0, 'YXZ');
      if (e.pick) { e.obj.rotation.y = e.t * 2.4; e.obj.position.y += Math.sin(e.t * 3) * 0.15; } if (e.obj.tick) e.obj.tick(e.type === 'roo' ? (e.wait ? e.t : e.t * 1.7) : e.type === 'emu' ? e.t * 2.2 : e.type === 'galah' ? (e.wait ? 0 : e.t * 5) : e.t, moving);
      if (!e.gone && !e.fling) { let part = -1; for (const [i, b] of [car, tr].entries()) if (Math.abs(e.s - b.s) < e.hl + b.hl && Math.abs(e.d - b.d) < (e.type === 'cow' ? 1.0 : e.hw) + b.hw && (e.y || 0) < 3 && !(e.pick && i)) { part = i; break; }
        if (part >= 0) this.hit(e, part); else if (e.solid && !e.near && !e.done && gap < 2.6 && gap > -3 && !e.wait && Math.abs(e.d - this.d) < e.hw + 1.75 && !(e.type === 'car')) { e.near = true; this.stats.near++; this.score(40, 'near miss'); } }
      if (e.s < S - 45 || e.gone || e.s > S + 640 || (e.y > 40)) { this.scene.remove(e.obj); e.dead = true; }
    }
    this.ents = this.ents.filter(e => !e.dead);
  }

  // ---------------------------------------------------------------- the rig
  physics(dt, c) {
    const kmh = this.v / W * 3.6, rough = Math.abs(this.d) > 3.9 && !sealed(this.S, this.d), P = this.power, bay = this.bay; let want = this.live ? 96 : 0; if (this.live && this.S > TRIP - 60) want = 40;
    // the Shark's cruise control holds back behind slower traffic, unless you plant it
    for (const e of this.ents) if (e.type === 'car' && !e.onc && !e.done) { const gap = e.s - e.hl - this.S - 2.65; if (gap > -2 && gap < 34 && Math.abs(e.d - this.d) < 2.1) want = Math.min(want, e.vs / K(1) + (gap - 14) * 1.6); } let acc = 0;
    if (c.brake) acc = -K(62); else if (c.go && this.live) acc = kmh < 134 ? K(lerp(26, 5, kmh / 134)) * (this.G.has('snorkel') ? 1.25 : 1) * P.shove : 0; else acc = clamp((K(want) - this.v) * 0.9, -K(want < 90 ? 34 : 12), K(19)); if (rough && !this.G.has('tyres')) acc -= this.v * 0.38; if (this.cond < 25) acc -= Math.max(0, kmh - 85) * 0.08;
    if (P.dead && acc > 0) acc = -K(9);
    if (bay) acc = Math.min(acc, clamp((Math.sqrt(2 * 13 * Math.max(0, bay.s - 0.3 - this.S)) - this.v) / Math.max(dt, 0.008), -30, 8)); // roll up to the pumps by itself
    this.v = clamp(this.v + acc * dt, 0, K(136)); this.braking = c.brake || (!!bay && acc < -2); const s0 = this.S;
    const grip = clamp(this.v / 14, 0, 1), f = this.road.at(this.S, 0, this.o); this.psi += (c.steer * lerp(0.24, 0.135, clamp(kmh / 120, 0, 1)) * grip - this.psi) * Math.min(1, dt * 4.2);
    this.d += (Math.sin(this.psi) * this.v - f.k * this.v * this.v * 0.075) * dt; this.S += Math.cos(this.psi) * this.v * dt;
    if (bay) { this.psi *= 1 - Math.min(1, dt * 5); this.d += clamp(BAY - this.d, -3.5, 3.5) * Math.min(1, dt * 2.6) * grip; } else if (this.rejoin > 0) { this.rejoin -= dt; if (this.d < -LANE - 0.4) this.d += Math.min(3, -LANE - this.d) * dt * grip * 1.1; }
    if (this.live) P.use(dt, Math.max(0, kmAt(this.S) - kmAt(s0)), kmh / 96, { go: c.go, brake: c.brake || !!bay, slope: f.pitch, windy: LEGS[legAt(Math.min(this.S, TRIP - 1))].windy });
    if (Math.abs(this.d) > 8.2) { this.d = Math.sign(this.d) * 8.2; this.psi *= 0.5; if (this.inv <= 0 && this.v > K(30)) { this.hurt(9, 'That\'s the bush, mate', 'thud'); this.v *= 0.6; this.inv = 1; } }
    if (rough && this.v > 4) { this.swv += (Math.random() - 0.5) * dt * 7; this.shake = Math.max(this.shake, 0.12); this.puff(2); }
    // caravan sway: damped spring whose damping fades, then reverses, past the critical speed
    const crit = this.crit + (this.boost > 0 ? 16 : 0), z = 0.95 * (1 - kmh / crit) + (c.brake ? 0.35 : 0), ds = (c.steer - (this.ps || 0)) / Math.max(dt, 0.008); this.ps = c.steer; const windy = LEGS[legAt(Math.min(this.S, TRIP - 1))].windy ? 1 : 0.25;
    this.swv += (-14 * this.sw - 2 * clamp(z, -0.45, 1.2) * 3.7 * this.swv - ds * 0.10 * grip + (Math.sin(this.t * 0.9) * Math.sin(this.t * 2.3)) * windy * 0.5 * grip) * dt; this.sw = clamp(this.sw + this.swv * dt, -0.5, 0.5); if (this.v < 8) { this.sw *= 1 - dt * 2; }
    const amp = Math.hypot(this.sw, this.swv / 3.74); this.amp = amp; if (amp > 0.15 && this.live) { this.shake = Math.max(this.shake, amp * 0.7); this.wob = (this.wob || 0) + dt; if (this.wob > 0.6) { this.wob = 0; this.hurt(amp > 0.3 ? 5 : 2, 'Bertie\'s got the wobbles! Ease off', 'thud'); } } else this.wob = 0; if (amp > 0.42 && this.v > K(60)) this.v -= dt * K(50);
    const yaw = f.a + this.psi; this.ty += this.v / LT * Math.sin(yaw - this.ty) * dt; this.boost -= dt; this.inv -= dt;
  }
  /** The servo whose slip lane we've turned into, if any. */
  get bay() { const v = this.next; return this.live && v && this.S > v.s - SLIP + 12 && this.S < v.s + 2 && this.d < -4.3 && !this.used.has(v) ? v : null; }
  get next() { return SERVOS.find(v => v.s > this.S - 4); }
  servos() {
    if (this.pump) return; const v = this.bay; if (v && this.v < 0.9 && this.S > v.s - 6) { this.live = false; this.v = 0; this.used.add(v); A.hornUp(); this.kids.next = this.kids.t + 1e3; hud().classList.add('atservo'); this.pump = new Bowser(this, v, bill => { hud().classList.remove('atservo'); this.bill += bill; this.pump = null; this.live = true; this.rejoin = 5; this.inv = 3; this.nextE = Math.max(this.nextE, this.S + 60); this.kids.next = this.kids.t + 28; A.S.tap(); }); return; }
    if (this.live && this.power.dead && this.v < 0.8) { this.live = false; this.rescues++; for (const e of this.ents) this.scene.remove(e.obj); this.ents = []; A.S.sad();
      card(`${stripes}<h2>Out of juice</h2><p>${pick(['The RAC bloke pulls up, looks at the servo sign behind you, and says nothing.', 'No petrol, no battery, and Emily needs to wee.', 'A grey nomad lends you two jerry cans and forty minutes of advice.'])}</p><p class="note">25 litres, $60, and 100 points off for the story he'll tell at the pub.</p>`, [['Pour it in', () => { closeCard(); this.bill += 60; this.score(-100, 'ran dry'); this.power.fuel = 25; this.power.batt = 30; this.live = true; this.nextE = this.S + 120; }, 1]]); }
  }
  place(dt) {
    const G = this.G, f = this.road.at(this.S, this.d, this.o), yaw = f.a + this.psi, bump = Math.sin(this.S * 1.7) * 0.006 * Math.min(1, this.v / 20) + (Math.abs(this.d) > 3.9 && !sealed(this.S, this.d) ? Math.sin(this.S * 3.1) * 0.03 : 0);
    const y = Math.abs(this.d) > 5 && !sealed(this.S, this.d) ? lerp(f.y, this.road.land(this.S, this.d), smooth(5, 6.5, Math.abs(this.d))) : f.y; this.lean = lerp(this.lean || 0, clamp((this.v * (this.psi - (this.pp || 0)) / Math.max(dt, 0.01)) * 0.008, -0.05, 0.05), 0.1); this.pp = this.psi;
    G.shark.position.set(f.x, y + bump, f.z); G.shark.rotation.set(f.pitch + (this.braking ? -0.012 : 0), -yaw, this.lean, 'YXZ'); G.shark.roll(this.v * dt / W, input.steer * 0.3);
    G.shark.brakeMat.emissiveIntensity = this.braking ? 2.6 : 0.7;
    const hx = f.x - Math.sin(yaw) * -HITCH * 1, sinY = Math.sin(yaw), cosY = Math.cos(yaw), hit = 2.83, ty = this.ty + this.sw; const X = f.x - sinY * hit, Z = f.z + cosY * hit, t = this.road.at(this.S - hit - LT, 0, this.o2); this.trailD = this.d - hit * Math.sin(this.psi) - LT * Math.sin(ty - t.a);
    G.bertie.position.set(X, this.road.at(this.S - hit, this.d, this.o2).y + bump * 0.5, Z); G.bertie.rotation.set(this.road.at(this.S - hit - 2, 0, this.o2).pitch, -ty, -this.sw * 0.22 + Math.sin(this.S * 1.3) * 0.004, 'YXZ'); G.bertie.roll(this.v * dt / W);
  }
  camera(k) {
    const f = this.o, S = this.S, b = this.road.at(S, 0, f), V = this.view; let p, l; const sh = this.shake * 0.25, r = () => (Math.random() - 0.5) * sh;
    if (V === 1) { const q = this.road.at(S + 0.6, this.d + 0.0, f), yaw = q.a + this.psi; p = new THREE.Vector3(q.x + Math.sin(yaw) * 0.1, q.y + 2.05, q.z - Math.cos(yaw) * 0.1); l = new THREE.Vector3(q.x + Math.sin(yaw) * 30, q.y + 1.2 + Math.sin(q.pitch) * 30, q.z - Math.cos(yaw) * 30); k = 1; }
    else if (this.pump || (this.bay && this.bay.s - S < 26)) { let q = this.road.at(S + 9.5, 5.2, f); p = new THREE.Vector3(q.x, q.y + 3.1, q.z); q = this.road.at(S - 2.4, this.d + 0.5, f); l = new THREE.Vector3(q.x, q.y + (this.pump ? -2.3 : 1.0), q.z); k *= 0.6; } // round the side, so the canopy isn't in the way
    else { const back = V === 0 ? 15.2 : 12, side = V === 0 ? 3.0 : 5.4, up = V === 0 ? 5.7 : 3.4; let q = this.road.at(S - back, this.d * 0.8 + side, f); p = new THREE.Vector3(q.x, q.y + up, q.z); q = this.road.at(S + (V === 0 ? 13 : 5), this.d * 0.8 + (V === 0 ? 0.4 : 0), f); l = new THREE.Vector3(q.x, q.y + 0.6, q.z); }
    this.cp3 ||= p.clone(); this.cl3 ||= l.clone(); if (k === 1) { this.cp3.copy(p); this.cl3.copy(l); } else { this.cp3.lerp(p, k); this.cl3.lerp(l, k); if (this.cp3.distanceTo(p) > 25) this.cp3.copy(p); }
    this.cam.position.copy(this.cp3); this.cam.position.x += r(); this.cam.position.y += r(); this.cam.lookAt(this.cl3); const fov = (V === 1 ? 62 : 54) + clamp(this.v / K(130), 0, 1) * 10; if (Math.abs(fov - this.cam.fov) > 0.05) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
  puff(n) { for (let i = 0; i < n; i++) { const j = this.dustI = (this.dustI + 1) % this.dustV.length, q = this.dustV[j], g = Math.random() > 0.5 ? this.G.shark : this.G.bertie; q.t = 1; const e = Math.random() > 0.5 ? 1 : -1, w = new THREE.Vector3(e * 0.9, 0.3, g === this.G.shark ? 1.8 : 4).applyEuler(g.rotation).add(g.position); this.dustP.set([w.x, w.y, w.z], j * 3); q.v = [(Math.random() - 0.5) * 3, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 3]; } }
  update(dt) {
    this.t += dt; if (this.live) this.stats.time += dt; const auto = this.G.auto; let c = this.ctl.tick(dt); if (auto) c = auto(this); c = this.live ? { ...c } : { steer: 0, go: false, brake: true }; c.steer = clamp(c.steer + this.kids.update(dt, this.live, this.amp > 0.12 || this.spinT > 0) * 0.6, -1, 1); this.waveCd = (this.waveCd || 0) - dt;
    this.physics(dt, c); this.servos(); if (this.pump) this.pump.update(dt); this.gauges.show(this.power); if (this.live && this.S > this.nextE && this.S < TRIP - 330) this.spawn(); this.place(dt); this.entities(dt); this.road.update(this.S); this.road.tick(this.t); this.shake *= 1 - Math.min(1, dt * 4);
    for (let i = 0; i < this.dustV.length; i++) { const q = this.dustV[i]; if (q.t > 0) { q.t -= dt * 0.9; for (let a = 0; a < 3; a++) this.dustP[i * 3 + a] += q.v[a] * dt; if (q.t <= 0) this.dustP[i * 3 + 1] = -999; } } this.dust.geometry.attributes.position.needsUpdate = true;
    this.camera(Math.min(1, dt * 7)); this.kids.shake(this.cam, this.view === 1 ? 0.07 : 0.16); placeBubbles(this.G, this.cam, [this.kids.bubble]); this.sky.follow(this.G.shark.position.clone().lerp(this.G.bertie.position, 0.6), this.cam);
    const li = legAt(Math.min(this.S, TRIP - 1)), L = LEGS[li], N = LEGS[Math.min(li + 1, LEGS.length - 1)], part = clamp((this.S - L.s0) / L.len, 0, 1); if (Math.floor(this.t * 5) !== this.todT) { this.todT = Math.floor(this.t * 5); this.sky.set(L.tod, N.tod, smooth(0.35, 1, part)); }
    if (li !== this.leg && this.live) { this.leg = li; if (li) { this.cp = L.s0; this.savePts = this.pts; this.saveP = this.power.save(); A.S.good(); } flash(`<em>${L.name}</em><small>${L.blurb}</small>`, 'town', 3000); }
    A.drive(this.v / W, c.go ? 1 : 0.3, Math.abs(this.d) > 3.9 && !sealed(this.S, this.d), !this.power.electric);
    const kmh = Math.round(this.v / W * 3.6); if (kmh !== this.uk) { this.uk = kmh; this.uSpd.firstChild.textContent = kmh; this.uSpd.className = 'spd' + (kmh > this.crit + (this.boost > 0 ? 16 : 0) ? ' hot' : kmh > 113 ? ' warm' : ''); }
    const cd = Math.round(this.cond); if (cd !== this.uc) { this.uc = cd; const b = this.uCond.querySelector('i'); b.style.width = cd + '%'; this.uCond.className = 'cond' + (cd < 30 ? ' low' : ''); } if (this.pts !== this.up) { this.up = this.pts; this.uPts.textContent = this.pts; }
    const km = Math.max(0, Math.round(KM_TOTAL - kmAt(this.S))); const nx = this.next, gap = nx ? nx.s - this.S : 1e9, kmS = nx ? Math.round(kmAt(nx.s) - kmAt(this.S)) : 0, say = this.pump || !this.live ? '' : gap < 330 && gap > 0 ? (gap < 125 ? 'Servo. Steer left now!' : `Servo on the left, ${Math.round(gap / 10) * 10} m`) : this.power.fuel < 22 ? (nx ? `Petrol for ${Math.round(this.power.range)} km. Servo in ${kmS} km` : `Petrol for ${Math.round(this.power.range)} km, ${km} to go`) : ''; if (km + say !== this.ukm) { this.ukm = km + say; this.uTrip.classList.toggle('alert', !!say); this.uTrip.querySelector('i').style.width = clamp(this.S / TRIP, 0, 1) * 100 + '%'; this.uTrip.querySelector('span').textContent = say || `${km} km to Kalbarri`; }
    if (this.cond <= 0 && !this.over) { this.over = true; this.live = false; A.S.sad(); const from = this.cp; setTimeout(() => card(`${stripes}<h2>Bertie's had it</h2><p>${pick(['The RAC bloke shook his head, then took a photo.', 'You are now a tourist attraction near ' + LEGS[legAt(from)].name + '.', 'There are teaspoons across three shires.'])}</p>`, [['Patch her up and go again', () => { closeCard(); this.exit(); this.enter({ from: Math.max(from, 1) }); }, 1], ['Main menu', () => { closeCard(); this.G.go('menu'); }]]), 900); }
    if (this.S >= TRIP && !this.done) { this.done = true; this.live = false; this.finish(); }
  }
  finish() {
    const s = this.stats, G = this.G; G.trip.cond = this.cond; G.trip.pts = this.pts; G.trip.stats = s; const paid = G.earn(Math.max(20, this.pts * 0.6 + this.cond * 2 - this.bill)); A.S.cheer(); const m = Math.floor(s.time / 60), ss = String(Math.floor(s.time % 60)).padStart(2, '0');
    setTimeout(() => card(`${stripes}<h2>Kalbarri!</h2><div class="stats"><div><b>${Math.round(this.cond)}%</b>Bertie intact</div><div><b>${this.pts}</b>road points</div><div><b>${s.waves}</b>waves returned</div><div><b>${s.near}</b>near misses</div><div><b>${s.pies}</b>pies</div><div><b>${m}:${ss}</b>drive time</div></div><p>${s.fines ? `${s.fines} speeding fine${s.fines > 1 ? 's' : ''} in the mail. ` : ''}${this.bill >= 1 ? `The servos got $${Math.round(this.bill)} of it. ` : ''}<b>You earned $${paid}.</b> Now the hard bit. The blokes at the caravan park have seen you coming and pulled up chairs.</p>`, [['Face the blokes', () => { closeCard(); G.go('park'); }, 1]]), 1200);
  }
}
Drive.SERVOS = SERVOS;
