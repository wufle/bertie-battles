// The main event: Perth to Kalbarri with Bertie on the back, and later the run back down to Dongara.
import { prefs } from './prefs.js';
import { THREE, clamp, lerp, smooth, pick } from './lib.js';
import * as P from './models/props.js';
import { SHARK } from './models/shark.js';
import { Sky, Road, LEGS, TRIP, legAt, kmAt, KM_TOTAL, SERVOS, SLIP, BAY, sealed, SPOTS, ROUTE, useRoute, ready } from './world.js';
import { Power, Gauges, Bowser } from './power.js';
import * as A from './audio.js';
import { Kids, placeBubbles } from './talk.js';
import { dent, mend, tip, Mess, toss, ragdoll, edge, cracks } from './crash.js';
import { $, el, hud, clearHud, onTap, controls, flash, card, closeCard, vibrate, stripes, input } from './ui.js';

const LANE = 1.85, W = 1.25, HITCH = -SHARK.ballZ, LT = 3.73; // W: world metres per real metre, so the scenery moves along
const K = kmh => kmh / 3.6 * W;
const UHF = {
  onc: ['Copy southbound, big fella with two trailers comin\' at ya.', 'Heads up northbound, road train round the bend.', 'Keep left there, cobber. She\'s a wide one.'],
  slow: ['Got ya in me mirrors, caravan. You\'re right to go round.', 'Clear ahead, driver. Come round when you like.'], slowvan: ['Slow van ahead. Bloke\'s admirin\' the wildflowers.', 'Grey nomads up front, doing seventy-five and lovin\' it.'],
  roo: ['Roos on the verge, slow \'er down.', 'Skippy and his mates up ahead.'], emu: ['Emus about. No road sense whatsoever.'], cow: ['Cow on the road. She won\'t be movin\'.'], willy: ['Willy-willy crossin\' ahead, hold the wheel.'], hoon: ['Hoon comin\' up behind ya. Check your mirrors.', 'Someone\'s in a hurry back there. Let \'em go.'], cam: ['Revenue raiser ahead. Mind your speed.'],
};

/** Follow something on the move. The answer doesn't depend on how the time is cut up, so late frames don't make the picture lurch. from: where it was last time. */
const chase = (at, to, from, rate, dt) => { if (!from || from.distanceToSquared(to) > 16) from = to; const e = Math.exp(-rate * dt), h = 1 / (rate * Math.max(dt, 1e-4)); for (const a of ['x', 'y', 'z']) { const lag = (to[a] - from[a]) * h; at[a] = to[a] - lag + (at[a] - from[a] + lag) * e; } };
const mid = new THREE.Vector3();
export class Drive {
  /** way: 'north' for Kalbarri, 'south' for Dongara. */
  constructor(G, way = 'north') {
    this.way = way; this.south = way === 'south'; useRoute(way); this.G = G; this.scene = new THREE.Scene(); this.sky = new Sky(this.scene, G.renderer, { shadow: 13 }); this.road = new Road(this.scene); this.cam = new THREE.PerspectiveCamera(56, 1, 0.3, 1200); this.view = 0; this.pool = {}; this.o = {}; this.o2 = {};
    const n = 90, g = new THREE.BufferGeometry(); this.dustP = new Float32Array(n * 3).fill(-999); this.dustV = Array.from({ length: n }, () => ({ t: 0, v: [0, 0, 0] })); g.setAttribute('position', new THREE.BufferAttribute(this.dustP, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc98a5c, size: 1.7, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.5, depthWrite: false })); this.dust.frustumCulled = false; this.scene.add(this.dust); this.dustI = 0; this.mess = new Mess(this.scene, this.road);
  }
  enter({ from = 0 } = {}) {
    useRoute(this.way); const G = this.G; this.S = from; this.d = -LANE; this.v = from ? K(60) : 0; this.psi = 0; this.ty = this.road.at(from).a; this.sw = 0; this.swv = 0; this.cond = 100; this.pts = from ? this.savePts || 0 : 0; this.t = 0; this.ents = []; this.nextE = from + 190; this.seen = new Set(); this.spot = ''; this.spotT = 0; this.inv = 0; this.shake = 0; this.leg = -1; this.quietUntil = 0; this.stats = from && this.stats ? this.stats : { hits: 0, waves: 0, pies: 0, near: 0, fines: 0, time: 0 }; this.done = false; this.over = false; this.spinT = 0; this.wk = null; this.slow = 0; this.jolt = 0; this.hop = 0; this.torn = 0; this.why = ''; this.kmh0 = 0; this.hoonAt = 25; this.mess.clear(); if (from || !G.trip.bent) { mend(G.shark); mend(G.bertie); } G.trip.bent = false; this.boost = 0;
    this.power = new Power(from ? this.saveP : null); if (!from) { this.bill = 0; this.rescues = 0; this.saveP = null; if (this.south) { this.power.fuel = 30; this.power.batt = 80; } } this.used = from ? this.used : new Set(); this.pump = null; this.rejoin = 0;
    this.pack = G.trip.pack ?? 0.6; this.crit = 98 + this.pack * 24 + (G.has('sway') ? 14 : 0); this.cp = from;
    this.scene.add(G.shark, G.bertie); G.bertie.setCamp(0); G.shark.rotation.set(0, 0, 0);
    this.ui(); this.road.warm = false; this.road.update(this.S); this.place(0); this.camera(1); A.musicVol(0.32); this.stock(); if (from) while (this.todo.length) this.unpack(); // nobody's reading a card, so do it all behind the curtain
    if (!from && this.south) { card(`${stripes}<h2>Kalbarri to Dongara</h2><p>220 km back down the coast, with the ocean on your right this time. Kev, Dazza, Nugget and Col left at sparrow's, so they'll have the chairs out before you get there.</p><p>You've got half a tank, so pull into the <b>servo at Geraldton</b>. Watch the <b>crosswind</b> at Greenough.</p>`, [['Hit the road', () => { closeCard(); this.live = true; A.S.horn(); }, 1], ['Skip to the park', () => { closeCard(); G.go('dongara'); }]]); this.live = false; }
    else if (!from) { card(`${stripes}<h2>Perth to Kalbarri</h2><p>Keep left. The Shark cruises on its own. <b>GO</b> to overtake, <b>BRAKE</b> for wildlife. <b>HORN</b> shifts roos. <b>WAVE</b> at oncoming drivers, you're not an animal.</p><p>One tank won't make it. Steer left into a <b>servo</b> to fill up. Tap the gauges for <b>EV mode</b>: no petrol while the battery lasts, but overtaking needs battery too. Braking tops it up.</p>${G.rode ? '<p class="elite"><b>Driver\'s seat.</b> Bertie is ten metres long back there. Check the left mirror before you pull in, and the right one before you pull out.</p>' : ''}<p class="note">${this.pack > 0.75 ? 'Bertie is packed beautifully and will sit steady past ' : this.pack > 0.45 ? 'Bertie is packed all right. The wobbles start around ' : 'Bertie is packed like a dog\'s breakfast. The wobbles start around '}${Math.round(this.crit)} km/h.</p>`, [['Hit the road', () => { closeCard(); this.live = true; A.S.horn(); }, 1]]); this.live = false; } else this.live = true;
  }
  exit() { this.wk = null; this.slow = 0; $('#wipe').classList.remove('on'); A.hornUp(); hud().classList.remove('atservo'); for (const e of this.ents) this.scene.remove(e.obj); this.ents = []; A.quiet(); clearHud(); }
  ui() {
    clearHud(); this.ctl = controls({}); const h = hud(), top = el('div', 'topbar', '', h);
    this.uCond = el('div', 'cond', '<b>Bertie</b><div class="bar"><i></i></div>', top); this.uTrip = el('div', 'trip', '<div class="line"><i></i>' + LEGS.map(l => `<u style="left:${l.s0 / TRIP * 100}%"></u>`).join('') + SERVOS.map(q => `<s style="left:${q.s / TRIP * 100}%"></s>`).join('') + '</div><span></span>', top);
    const right = el('div', 'tr', '', top); this.uPts = el('div', 'pts', '0', right); onTap(el('button', 'ic viewbtn', 'View', right), () => { this.view = (this.view + 1) % 3; A.S.tap(); }); onTap(el('button', 'ic', 'II', right), () => this.G.pause());
    this.uCrack = el('canvas', 'crack'); h.prepend(this.uCrack); this.uBag = el('div', 'airbag', '', h);
    this.uSpd = el('div', 'spd', '<b>0</b><span>km/h</span>', h); this.uRadio = el('div', 'radio', '', h); this.gauges = new Gauges(() => this.live && this.power.toggle()); this.kids = new Kids(this.G, 'drive', 32);
    const horn = el('button', 'act horn', 'HORN', h), wave = el('button', 'act wave', 'WAVE', h); horn.addEventListener('pointerdown', e => { e.preventDefault(); try { horn.setPointerCapture(e.pointerId); } catch { /* synthetic */ } this.horn(); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) horn.addEventListener(k, A.hornUp); horn.addEventListener('contextmenu', e => e.preventDefault()); wave.addEventListener('pointerdown', e => { e.preventDefault(); this.wave(); });
    input.onKey = k => { if (k === 'h') { this.horn(); setTimeout(A.hornUp, 350); } if (k === 'e' && this.live) this.power.toggle(); if (k === ' ') this.wave(); if (k === 'v' && !this.G.rode) this.view = (this.view + 1) % 3; }; if (this.G.rode) { this.view = 1; this.G.cab.ui('road'); } else if (this.wasSeat) this.view = 0; this.wasSeat = this.G.rode;
  }
  /** A caption for the landmark you're passing. */
  /** The name of the landmark you're passing, shown in the trip bar and nowhere else. */
  sights() { const l = SPOTS.find(q => q.name && !this.seen.has(q) && this.S > q.s - (Math.abs(q.d) > 60 ? 120 : 80) && this.S < q.s); if (l) { this.seen.add(l); this.spot = l.name; this.spotT = this.t + 3.5; } else if (this.t > this.spotT) this.spot = ''; }
  radio(k) { let t = pick(UHF[k]); if (this.south) t = t.replace(/(south|north)bound/g, (m, w) => (w === 'south' ? 'north' : 'south') + 'bound'); this.uRadio.textContent = 'UHF 40: ' + t; this.uRadio.className = 'radio show'; A.S.radio(); clearTimeout(this.rt); this.rt = setTimeout(() => this.uRadio.classList.remove('show'), 4200); }
  score(n, why) { this.pts = Math.max(0, this.pts + n); if (why) { const p = el('div', 'pop ' + (n < 0 ? 'bad' : ''), `${n > 0 ? '+' : ''}${n} ${why}`, hud()); p.style.marginTop = document.querySelectorAll('.pop').length * 28 - 28 + 'px'; setTimeout(() => p.remove(), 1500); } }
  horn() { if (!this.live) return; A.hornDown(); for (const e of this.ents) if (e.type === 'roo' && e.wait && e.s - this.S < 85 && e.s > this.S) { e.wait = false; e.scared = true; e.vd = Math.sign(e.d) * 6; if (!this.hornPt) { this.score(20, 'shooed a roo'); } } }
  wave() {
    if (!this.live || this.waveCd > 0) return; this.waveCd = 0.6; const e = this.ents.find(q => q.onc && !q.waved && q.s - this.S < 120 && q.s > this.S - 4);
    if (e) { e.waved = true; this.stats.waves++; const n = 25 + Math.min(100, this.stats.waves * 5); this.score(n, pick(['waved back', 'two-finger wave returned', 'g\'day acknowledged', 'nod received'])); A.S.good(); if (e.kind === 'truck') A.S.truck(); } else flash('Waved at nobody', 'small', 700);
  }

  // ---------------------------------------------------------------- hazards
  add(type, obj, s, d, o = {}) { const e = { type, obj, s, d, vs: 0, vd: 0, yaw: 0, hl: 0.6, hw: 0.5, t: Math.random() * 3, ...o }; this.scene.add(obj); this.ents.push(e); return e; }
  get(kind, make) { const p = this.pool[kind] ||= []; const f = p.find(m => !m.parent); if (f) return f; const m = make(); p.push(m); return m; }
  /** Everything that takes a while to make, ready to be made while the first card is being read, so nothing has to be built on the move. */
  stock() {
    const T = [0xb3221c, 0x1d4f8f, 0x2c6b45], C = [['wagon', 0xf0f0ee], ['ute', 0x9c2f2a], ['sedan', 0x3b5a78], ['wagon', 0xc9b27c], ['ute', 0x55605a], ['sedan', 0xd9d4c6], ['ute', 0xf0f0ee], ['wagon', 0x3b5a78]], L = [];
    const want = (key, make, n = 1) => { for (let i = (this.pool[key] || []).length; i < n; i++) L.push(() => { const m = make(); (this.pool[key] ||= []).push(m); return m; }); };
    want('trucktrue', () => P.makeRoadTrain(pick(T))); want('truckfalse', () => P.makeRoadTrain(pick(T))); for (const [t, c] of C) want('car' + t + c, () => P.makeCar(t, c)); want('tourer', P.makeTourer); want('bob', P.makeBobtail); want('roo', () => P.makeRoo(), 3); want('emu', P.makeEmu, 3); want('cow', P.makeCow);
    for (const k of new Set(LEGS.flatMap(l => l.veg.map(v => v[0])))) L.push(() => { P.bush[k](); }); for (const l of SPOTS) if (!l.base.built?.[ROUTE.to]) L.push(() => ready(l)); this.todo = L; this.shown = null;
  }
  /** Make the next one, and draw it once a long way off so the graphics chip has it too. */
  unpack() { if (this.shown) { if (this.shown.parent === this.scene) this.scene.remove(this.shown); this.shown = null; } const f = this.todo.shift(); if (!f) return; const m = f(); if (!m || m.parent) return; const p = this.road.at(this.S + 440, 0, this.o); m.position.set(p.x, p.y, p.z); this.scene.add(m); this.shown = m; }
  vehicle(kind, s, onc, kmh) {
    const C = [0xf0f0ee, 0x9c2f2a, 0x3b5a78, 0xc9b27c, 0x55605a, 0xd9d4c6]; let obj;
    if (kind === 'truck') obj = this.get('truck' + (Math.random() > 0.5), () => P.makeRoadTrain(pick([0xb3221c, 0x1d4f8f, 0x2c6b45]))); else if (kind === 'tourer') obj = this.get('tourer', P.makeTourer); else { const t = pick(['wagon', 'sedan', 'ute']), c = pick(C), L = Object.keys(this.pool).filter(k => k.startsWith('car')).flatMap(k => this.pool[k]), free = L.filter(m => !m.parent); obj = L.length >= 8 && free.length ? pick(free) : this.get('car' + t + c, () => P.makeCar(t, c)); }
    mend(obj);
    return this.add('car', obj, s, onc ? LANE : -LANE, { kind, onc, vs: K(kmh) * (onc ? -1 : 1), yaw: onc ? Math.PI : 0, hl: obj.dims.l / 2, hw: obj.dims.w / 2, solid: kind === 'truck' ? 60 : 38 });
  }
  /** Someone in a hurry comes up from behind. Only in the driver's seat, where the mirrors are how you'd know. */
  hoon() { const e = this.vehicle('c', this.S - 86, false, 146); Object.assign(e, { d: LANE, hoon: 1, passed: true }); this.quietUntil = this.t + 8; this.radio('hoon'); return e; }
  roos(s, n = 1) { const side = Math.random() > 0.5 ? 1 : -1; for (let i = 0; i < n; i++) this.add('roo', this.get('roo', () => P.makeRoo()), s + i * 5, side * (7 + Math.random() * 3), { wait: true, trig: (1.5 + Math.random() * 0.9) * (this.G.has('lightbar') ? 1.55 : 1), spd: 4.5 + Math.random() * 2.2, hl: 0.8, hw: 0.45, solid: 16, yaw: -side * Math.PI / 2, turny: Math.random() < 0.25 }); }
  spawn() {
    const s = this.S + 430, L = LEGS[legAt(Math.min(s, TRIP - 1))], L0 = L.id, prog = lerp(ROUTE.hard, 1, this.S / TRIP), q = [];
    const w = { onc: 5, oncTruck: 2 + prog * 2, slowvan: 1.6, slowtruck: 1 + prog, roo: L0 === 0 ? 0 : 2.5 + (L0 >= 7 ? 5 : 0), emu: L0 === 3 ? 4 : L0 > 1 ? 0.8 : 0, cow: L0 === 6 ? 4 : 0, bob: L0 ? 1.3 : 0, hole: 1.8, scrap: 1.2, willy: L0 === 4 ? 4 : L0 > 1 ? 0.8 : 0, galah: L0 ? 1.1 : 0.4, cam: L0 === 0 || L0 === 5 ? 2 : 0.6, pie: this.cond < 45 ? 4 : 2.2, coffee: 1 };
    for (const k in w) q.push([k, w[k]]); let r = Math.random() * q.reduce((a, b) => a + b[1], 0), k = q[0][0]; for (const [n, x] of q) if ((r -= x) <= 0) { k = n; break; } if (k === this.lastK && k !== 'onc') k = 'onc'; this.lastK = k;
    const busy = this.ents.some(e => e.type === 'car' && !e.onc && e.s > this.S), calm = this.t < this.quietUntil;
    if ((k === 'slowvan' || k === 'slowtruck') && (busy || s > TRIP - 500)) k = 'pie'; if ((k === 'onc' || k === 'oncTruck') && calm) k = 'hole';
    if (k !== 'onc' && k !== 'oncTruck' && SERVOS.some(v => s > v.s - SLIP - 40 && s < v.s + 70)) k = 'onc';
    const lane = Math.random() < 0.72 ? -LANE : LANE, jit = (Math.random() - 0.5) * 1.6;
    if (k === 'onc') this.vehicle(pick(['c', 'c', 'c', 'tourer']), s, true, 92 + Math.random() * 16); else if (k === 'oncTruck') { this.vehicle('truck', s, true, 90); this.radio('onc'); }
    else if (k === 'slowvan') { this.vehicle('tourer', s - 150, false, 68); this.radio('slowvan'); } else if (k === 'slowtruck') { const e = this.vehicle('truck', s - 130, false, 66); e.call = true; }
    else if (k === 'roo') { this.roos(s, L0 >= 7 ? pick([1, 2, 3]) : pick([1, 1, 2])); if (Math.random() < 0.6) this.radio('roo'); } else if (k === 'emu') { const n = pick([2, 3]); for (let i = 0; i < n; i++) this.add('emu', this.get('emu', P.makeEmu), s + i * 4, -8 - i, { vs: 7 + i, vd: 1.6 + i * 0.3, hl: 0.7, hw: 0.45, solid: 16 }); this.radio('emu'); }
    else if (k === 'cow') { this.add('cow', this.get('cow', P.makeCow), s, pick([-LANE, -LANE, 0.4]), { yaw: pick([1.5, -1.4, 0.4]), hl: 1, hw: 1.0, solid: 26 }); this.radio('cow'); } else if (k === 'bob') this.add('bob', this.get('bob', P.makeBobtail), s, -4.5, { vd: 0.42, yaw: Math.PI / 2, hl: 0.5, hw: 0.6, solid: 0 });
    else if (k === 'hole') for (let i = 0; i < pick([1, 2]); i++) this.add('hole', this.get('hole', P.makePothole), s + i * 14, lane + jit * (i ? -0.6 : 0.6), { hl: 0.6, hw: 0.75, solid: 0 }); else if (k === 'scrap') this.add('scrap', this.get('scrap', P.makeTyreScrap), s, lane + jit * 0.5, { hl: 0.6, hw: 0.8, solid: 0 });
    else if (k === 'willy') { const g = Math.random() > 0.5 ? 1 : -1; this.add('willy', this.get('willy', P.makeWilly), s - 60, g * 22, { vd: -g * 3.4, hl: 2, hw: 2, solid: 0 }); this.radio('willy'); } else if (k === 'galah') for (let i = 0; i < 9; i++) this.add('galah', this.get('galah', P.makeGalah), s + Math.random() * 8, -LANE + (Math.random() - 0.5) * 5, { hl: 0.3, hw: 0.3, solid: 0, y: 0.15, wait: true, yaw: Math.random() * 6 });
    else if (k === 'cam') { this.add('cam', this.get('cam', P.makeSpeedCam), s, -6.1, { solid: 0, hw: 0.1, hl: 0.1 }); this.radio('cam'); } else if (k === 'pie') this.add('pie', this.get('pie', P.makePie), s, lane, { hl: 0.7, hw: 0.8, solid: 0, y: 0.9, pick: 1 }); else if (k === 'coffee') this.add('coffee', this.get('coffee', P.makeCoffee), s, lane, { hl: 0.7, hw: 0.8, solid: 0, y: 0.9, pick: 1 });
    if (this.G.rode && this.t > (this.hoonAt ??= 25) && !busy && !this.next?.near && !this.ents.some(e => e.type === 'car' && e.onc && e.s > this.S - 20)) { this.hoonAt = this.t + 28 + Math.random() * 22; this.hoon(); }
    this.nextE = this.S + lerp(135, 72, prog) * (0.75 + Math.random() * 0.6);
  }
  hurt(n, msg, sound = 'crash') { n *= 0.72 * (this.G.has('stoneguard') ? 0.8 : 1); this.cond = clamp(this.cond - n, 0, 100); if (n > 4) { this.stats.hits++; vibrate(n > 20 ? 220 : 90); } this.shake = Math.max(this.shake, Math.min(1, n / 25)); if (sound) A.S[sound](); if (msg) flash(msg, 'bad'); }
  hit(e, part) {
    if (this.G.onHit && !e.done) this.G.onHit(e, part);
    const G = this.G; if (e.pick) { e.gone = true; if (e.type === 'pie') { this.cond = Math.min(100, this.cond + 14); this.stats.pies++; this.score(30, 'servo pie'); A.S.pie(); flash('Meat pie. Bertie approves.', 'good', 1100); } else { this.boost = 7; this.score(20, 'iced coffee'); A.S.pie(); flash('Iced coffee! Steady hands', 'good', 1100); } return; }
    if (e.done) return;
    switch (e.type) {
      case 'hole': e.done = true; if (Math.abs(this.v) > 6) { this.hurt(this.G.has('tyres') ? 2.5 : 5, pick(['Pothole! There goes the cutlery drawer', 'Clunk']), 'thud'); this.swv += (Math.random() - 0.5) * 0.9; } break;
      case 'scrap': e.done = true; this.hurt(6, 'Truck tyre. Classic.', 'thud'); this.swv += 0.6; break;
      case 'bob': e.done = true; e.flat = 1; this.mess.stain(e.s, e.d, 0.9, 1.3, Math.random()); this.score(-60, 'flattened a bobtail'); A.S.meat(0.4); this.hop = 0.25; break;
      case 'galah': e.done = true; if (e.wait || Math.random() < 0.3) { e.gone = true; this.mess.puff(this.nose(e.d - this.d, 0.7), 16, { col: 0xf08aa0, size: 0.12, grow: 0, life: 2.4, vel: [0, 3, 0], spread: 3.5, g: 1.2, drag: 2, a: 1 }); this.hurt(1, 'Feathers everywhere', 'galah'); A.S.meat(0.35); } break;
      case 'willy': this.swv += (Math.random() - 0.5) * 3 * this.G.dt * 10; this.d += (Math.random() - 0.45) * 0.09; this.shake = Math.max(this.shake, 0.25); break;
      case 'cam': break;
      default: if (this.inv > 0 || this.wk) return; if (e.type === 'car') this.smash(e, part); else this.strike(e, part);
    }
  }

  // ---------------------------------------------------------------- crashes
  get inSeat() { return this.G.rode && !this.pump && !this.done && !this.wk; }
  /** World point on the Shark's nose, x metres right of centre and y up. */
  nose(x = 0, y = 0.8, z = -2.6) { return this.G.shark.localToWorld(new THREE.Vector3(clamp(x, -1, 1), y, z)); }
  /** Hitting an animal: the heavier it is and the faster you're going, the worse for everybody. */
  strike(e, part) {
    const G = this.G, M = this.mess, kmh = this.v / W * 3.6, x = clamp(e.d - this.d, -0.9, 0.9), bar = G.has('bullbar'), k = clamp(kmh / 95, 0.15, 1.3), big = e.type === 'cow', at = part ? G.bertie.localToWorld(new THREE.Vector3(Math.sign(x) * 1, 0.8, 3)) : this.nose(x, big ? 1.1 : 0.85);
    if (kmh < 14) { this.v = 0; if (kmh > 3) { A.S.thud(); flash('Easy. Let it past', 'small', 900); } this.inv = 0.8; return; } // you'd all but stopped, so that's not your fault
    e.done = true; this.score(big ? -80 : -40, { roo: 'hit a roo', emu: 'hit an emu', cow: 'hit a cow' }[e.type]);
    // it leaves at about the speed you arrived, off to whichever side it was on
    const side = Math.abs(x) > 0.15 ? Math.sign(x) : Math.random() > 0.5 ? 1 : -1, under = e.type === 'roo' && !part && Math.random() < 0.28; toss(e, this.v * (big ? 0.72 : under ? 0.45 : 0.9 + Math.random() * 0.25), under ? x * 0.5 : side * (big ? 2.2 : 3.5 + Math.random() * 4) * Math.min(1, k), under ? 0.4 : (big ? 2.4 : 4.6 + Math.random() * 3) * k); if (part) { e.rag.vs *= 0.5; e.rag.vd = side * 5; }
    if (prefs.gore) M.puff(at, big ? 34 : 24, { col: 0x5c0b09, size: 0.26, grow: 1.1, life: 0.7, vel: [0, 2.2, 0], spread: 3.4, g: 6, drag: 1.5, a: 0.75 }); M.puff(at, 12, { col: e.type === 'emu' ? 0x54402f : big ? 0x8a4528 : 0x9b6a45, size: 0.13, grow: 0, life: 1.7, vel: [0, 3, 0], spread: 3.6, g: 1.5, drag: 1.7, a: 0.95 });
    M.stain(e.s + 0.4, e.d, 1.5 + Math.random(), 2.4 + k * 2, 0); e.smear = 5; A.S.meat(big ? 1 : 0.85); if (k > 0.5) A.S.impact(big ? 0.8 : 0.35);
    if (!part) { G.shark.gore.visible = !!prefs.gore; const depth = (big ? 0.62 : 0.17) * k * (bar ? 0.4 : 1); dent(G.shark, [x, big ? 1.05 : 0.85, -2.7], big ? [1.3, 0.9, 1.7] : [0.65, 0.5, 0.8], [0, big ? 0.1 : -0.1, 1], depth); if (k > 0.45 && !bar) { M.glass(this.S + 2.6, this.d + x, 0.9, 10, { vs: this.v * 0.8 }); M.shards(this.S + 2.6, this.d + x, 0.8, 5, { vs: this.v * 0.8 }); A.S.glass(8); }
      if ((big && k > 0.4) || (e.type === 'emu' && k > 0.8 && !bar)) this.crackUp(); }
    else dent(G.bertie, [side * 1.04, 0.9, 3], [0.5, 0.6, 0.8], [-side, 0, 0], 0.16 * k);
    if (under) { this.hop = 1; setTimeout(() => { if (this.G.cur === this) this.hop = 1; }, 150); }
    this.hurt(e.solid * clamp(k, 0.35, 1.15) * (bar ? 0.5 : 1), { roo: pick(['You hit a roo', 'Never saw it coming', 'Roo through the grille']), emu: 'You hit an emu', cow: 'You hit a cow' }[e.type], ''); vibrate(big ? [220, 60, 120] : 110); this.slow = big ? 0.5 : 0.16; this.inv = 0.9; this.psi += side * -0.03 * k; this.swv += (Math.random() - 0.5) * (big ? 3 : 1.1) * k;
    if (big && kmh > 62) this.lose({ vs: this.v * 0.72, vd: -side * 2.5, w: -side * (bar ? 0.7 : 1.5), side: -side }); else this.v *= big ? 0.4 : 0.84;
  }
  /** You stopped in front of a road train. It didn't. */
  rammed(e) {
    const M = this.mess, B = this.G.bertie, rel = (e.vs - this.v) / W * 3.6, p = clamp(rel / 70, 0.1, 1), at = B.localToWorld(new THREE.Vector3(0, 0.9, 6.2)), push = this.v + (e.vs - this.v) * 0.85; this.why = 'rear'; this.inv = 1.4; this.score(-100, 'stopped in front of a road train');
    dent(B, [0, 1, 6.2], [1.3, 1.2, 1.2 + p], [0, 0, -1], 0.15 + p * 0.8, 1.2); M.shards(this.S - 9, this.d, 0.9, 10 + p * 30 | 0, { col: [0xf0eee6, 0xec6a1c, 0xa9bd45], vs: push, up: 4 }); M.glass(this.S - 9, this.d, 1.4, 8 + p * 20 | 0, { vs: push }); M.puff(at, 14, { col: 0xb98d66, size: 0.8, grow: 2, life: 1.4, spread: 3, a: 0.4 });
    A.S.impact(0.4 + p * 0.6); A.S.glass(10); vibrate([220, 50, 140]); this.slow = 0.2 + p * 0.3; this.hurt(12 + p * 70, 'The road train couldn\'t stop', ''); this.S += 1; e.vs = push * 0.7; e.s -= 1.5; const s = Math.random() > 0.5 ? 1 : -1; if (rel > 25) this.lose({ vs: push, vd: s * 2.2 * p, w: s * (0.4 + p), side: s, tw: -s * 1.6 * p }); else { this.v = push; this.swv += s * p * 2; }
  }
  crackUp() { if (this.G.shark.crack.visible) return; this.G.shark.crack.visible = true; A.S.glass(18); const c = this.uCrack; c.width = innerWidth; c.height = innerHeight; cracks(c.getContext('2d'), c.width, c.height, c.width * 0.6, c.height * 0.42, 4); }
  /** Hitting another vehicle. Works out whether it's a scrape, a shunt or the end of the trip. */
  smash(e, part) {
    const G = this.G, M = this.mess, truck = e.kind === 'truck', rel = Math.abs(this.v - e.vs), relK = rel / W * 3.6, hw = part ? 1.04 : 0.95, mine = part ? this.trailD : this.d, side = Math.sign(e.d - mine) || 1, lap = (e.hw + hw - Math.abs(e.d - mine)) / (2 * Math.min(e.hw, hw)), long = e.hl + (part ? 2.45 : 2.65) - Math.abs(e.s - (part ? this.S - 2.83 - LT : this.S));
    const flank = e.onc ? lap < 0.36 || !!part : long > 1.3 + rel * this.G.dt * 1.6, rig = part ? G.bertie : G.shark, z = part ? 3.4 : 0, C = [0x2a2d31, 0x3f5b80, truck ? 0xd4d8dc : 0xe6e6e2]; if (part && truck && !e.onc && e.s < this.S - 9 && e.vs > this.v) { this.rammed(e); return; } this.score(-100, e.onc ? 'crossed the line' : 'hit another car');
    if (flank) { // side to side: sparks, torn panels, and a shove
      const p = clamp(relK / 180, 0.2, 1), d = mine + side * hw, s = part ? this.S - 6 : this.S; for (let i = 0; i < 4; i++) M.sparks(rig.localToWorld(new THREE.Vector3(side * hw, 0.7 + i * 0.15, z - 1.5 + i)), 9, [0, 2, 0]); M.shards(s, d, 0.8, 14, { col: part ? [0xf0eee6, 0xec6a1c, 0xa9bd45] : C, vs: this.v * 0.7, vd: -side * 2 }); M.glass(s, d, 1.2, 12, { vs: this.v * 0.7 });
      for (const q of [-1.4, 0.1, 1.5]) dent(rig, [side * hw, 0.95, z + q], [0.5, 0.75, 1.3], [-side, 0, 0.25], (part ? 0.5 : 0.24) * (0.5 + p)); dent(e.obj, [(e.onc ? 1 : -1) * side * e.hw, 1, truck ? -16 : -1], [0.5, 0.8, 2.2], [(e.onc ? -1 : 1) * side, 0, 0], 0.25 * p);
      A.S.scrape(0.35 + p * 0.4); A.S.impact(0.35 + p * 0.4); A.S.glass(8); this.hurt(e.onc ? (truck ? 34 : 24) * (0.5 + p * 0.6) : 14, e.onc ? (truck ? 'The road train opened him up' : 'Side-swiped') : 'Panel to panel', ''); vibrate(160); this.slow = e.onc ? 0.35 : 0.1; this.inv = 1.4; this.d -= side * 0.35; if (e.onc) e.done = true; else { e.d += side * 0.5; this.v *= 0.9; }
      const kick = side * (part ? 3.4 : 1.6) * p; this.swv += kick; this.jolt = side * -0.05; if (e.onc && !truck) e.wr = { w: side * 1.5 * p, vs: e.vs * 0.8, vd: side * 2.5, roll: 0, rv: 0 };
      if (e.onc && relK > 120) this.lose({ vs: this.v * 0.8, vd: -side * 3.2, w: side * (part ? 0.5 : 1.1), tw: side * (part ? 1.6 : -0.8), side: -side }); else if (e.onc) this.v *= 0.75; return; }
    if (!e.onc && relK < 18) { this.hurt(4, 'Bumper kiss', 'thud'); dent(G.shark, [0, 0.7, -2.72], [1.1, 0.4, 0.4], [0, 0, 1], 0.08); this.v = Math.max(0, e.vs * 0.8); this.S -= 0.5; this.inv = 1.2; return; }
    // nose first
    const p = clamp(relK / 190, 0.12, 1), m = truck ? 60 : e.kind === 'tourer' ? 4.4 : 1.6, me = 3.9, both = (me * this.v + m * e.vs) / (me + m), off = clamp(mine - e.d, -1, 1), front = e.onc ? 1 : -1, y = truck ? 1.15 : 0.9, kmh = this.v / W * 3.6; this.kmh0 = kmh;
    dent(G.shark, [-off * 0.45, 0.85, -2.75], [1.5, 1.15, 1.1 + p * 1.5], [off * 0.12, truck ? -0.12 : 0.05, 1], 0.28 + p * 0.95, 1.25); if (p > 0.45) dent(G.shark, [-off * 0.4, 1.7, -0.9], [1.1, 0.6, 1.2], [0, -0.7, 0.6], 0.3 * p);
    if (!truck) { const L = e.kind === 'tourer' ? (e.onc ? -7.05 : 5.4) : -e.hl * front; dent(e.obj, [off * 0.45 * front, 0.85, L], [1.4, e.onc ? 1.1 : 1.6, 1 + p * 1.6], [0, 0.05, front], 0.25 + p * 0.95, 1.25); } else dent(e.obj, [off * 0.4, 1.0, e.onc ? -18 : 18], [1.2, 0.9, 0.9], [0, 0, front], 0.4 * p);
    const at = this.nose(0, y), sx = this.S + 2.5; M.shards(sx, this.d, y, 20 + p * 40 | 0, { col: C, size: 0.24, vs: both * 0.7, up: 5 + p * 4, spread: 5 + p * 6 }); M.glass(sx, this.d, 1.3, 20 + p * 40 | 0, { vs: both * 0.7, spread: 4 + p * 6 }); M.sparks(at, 26, [0, 3, 0]); M.puff(at, 26, { col: 0x9aa0a4, size: 0.7, grow: 2.2, life: 1.5, spread: 3.5, a: 0.55 }); M.puff(at, 14, { col: 0xb98d66, size: 0.9, grow: 2.4, life: 1.8, spread: 4, a: 0.4 }); M.stain(sx, this.d, 0.01, 0.01);
    A.S.impact(0.4 + p * 0.6); A.S.glass(12 + p * 16 | 0); this.crackUp(); vibrate([260, 50, 160]); this.slow = 0.35 + p * 0.5; if (p > 0.35) { this.uBag.classList.remove('go'); void this.uBag.offsetWidth; this.uBag.classList.add('go'); }
    const dead = e.onc && relK > (truck ? 70 : 125); this.hurt(dead ? 400 : clamp(p * (truck ? 95 : 75), 10, 85), e.onc ? (truck ? 'Head-on with a road train' : 'Head-on') : truck ? 'Straight up the back of a road train' : 'Rear-ended them', ''); this.why = e.onc ? (truck ? 'truck' : 'car') : 'rear';
    e.done = true; const s1 = Math.sign(off) || -1; e.wr = truck ? { w: 0, vs: both, vd: 0, roll: 0, rv: 0, mu: 0.55 } : { w: -s1 * (1 + p * 3) * (e.onc ? 1 : 0.4), vs: e.onc ? both - 3 * p : Math.max(e.vs, both + 3), vd: -s1 * (2 + p * 4), roll: 0, rv: e.onc && p > 0.7 && Math.random() < 0.5 ? s1 * 3.4 : 0, smoke: 1 };
    if (truck && e.onc) this.lose({ vs: -K(30) * p, vd: -K(26) * p, w: 2.6 * p, side: -1, tw: -1.5, from: -1 }); else this.lose({ vs: Math.min(both, this.v * 0.8), vd: s1 * (1.5 + p * 2.5), w: s1 * (0.5 + p * 1.8), side: s1, tw: -s1 * 1.2 * p, from: e.onc ? -1 : 1 });
  }
  /** The driver is now a passenger. o: road speeds vs, vd; spin w; van's extra swing tw; which way it all falls. */
  lose(o) { const a = this.cond <= 0; this.live = false; this.wk = { t: 0, rt: 0, w: 0, tw: 0, vd: 0, vs: this.v, pitch: 1, roll: 0, rv: 0, side: 1, from: 1, still: 0, dead: a, kick: a ? 0.12 : 1e9, ...o }; this.psi = clamp(this.psi, -1.4, 1.4); A.hornUp(); A.S.screech(1.1); this.torn = Math.max(this.torn, 1); if (a && this.why !== 'roll') setTimeout(() => this.wk && A.S.stuck(), 1500); if (this.view !== 1) this.cut = true; if (!this.why) this.why = 'roll';
    for (const e of this.ents) { if (e.type === 'car' && !e.wr && e.s > this.S + 12) e.stop = 1; } }
  wreck(dt) {
    const k = this.wk, M = this.mess; k.t += dt; k.rt += this.G.dt; const f = this.road.at(this.S, this.d, this.o), sp = Math.hypot(k.vs, k.vd), dir = Math.atan2(k.vd, k.vs), slip = Math.abs(Math.sin(this.psi - dir)), dirt = Math.abs(this.d) > 3.9, mu = (dirt ? 0.5 : lerp(0.42, 0.78, slip)) * 9.8 * W, q = Math.max(0, 1 - mu * dt / Math.max(sp, 0.01));
    k.vs *= q; k.vd *= q; this.S += k.vs * dt; this.d += k.vd * dt; this.psi += k.w * dt; k.w *= Math.exp(-dt * (sp < 5 ? 5 : 0.9)); if (Math.abs(this.d) > 9.5) { this.d = Math.sign(this.d) * 9.5; k.vd *= -0.1; } this.v = Math.abs(k.vs); this.braking = true;
    // the van keeps going the way it was, swings, and if it's bad enough goes over and lets go of the ball
    if (!k.b) { const vA = f.a + dir, want = sp / LT * Math.sin(vA - this.ty); k.tw += (want * 1.5 - k.tw) * Math.min(1, dt * 2.2); this.ty += k.tw * dt; const h = this.ty - f.a - this.psi; if (Math.abs(h) > 1.25) { this.ty = f.a + this.psi + Math.sign(h) * 1.25; k.w += Math.sign(h) * 2 * dt; k.tw *= 0.5; } this.sw *= 1 - dt * 3; this.swv = 0; }
    if (k.t > k.kick) { k.kick = 1e9; k.rv = -k.side * 3.3; }
    if (k.roll || k.rv) { const hit = tip(k, dt); if (Math.abs(k.roll) > 0.62 && !k.b) { const hx = this.d - 2.83 * Math.sin(this.psi); k.b = { s: this.S - 2.83 * Math.cos(this.psi), d: hx, vs: k.vs * 0.95, vd: k.vd + k.side * 1.2, a: this.ty + this.sw - f.a, w: k.tw * 0.7 }; this.sw = 0; A.S.scrape(0.9); } if (hit > 0.8) this.land(hit); }
    if (k.b) { const b = k.b, s = Math.hypot(b.vs, b.vd), g = Math.max(0, 1 - 0.55 * 9.8 * W * dt / Math.max(s, 0.01)); b.vs *= g; b.vd *= g; b.s += b.vs * dt; b.d = clamp(b.d + b.vd * dt, -10.5, 10.5); b.w *= Math.exp(-dt * 1.6); b.a += b.w * dt; if (s > 3 && Math.abs(k.roll) > 1.4 && Math.random() < 0.6) { const w = this.G.bertie.localToWorld(new THREE.Vector3(-Math.sign(k.roll) * 1, 0.6 + Math.random(), 1.5 + Math.random() * 4)); if (Math.abs(b.d) < 4) M.sparks(w, 2, [0, 1.5, 0]); else M.puff(w, 2, { col: 0xb9774d, size: 1, grow: 2, a: 0.4 }); } }
    if (sp > 2.5) { this.skidT = (this.skidT || 0) + sp * dt; if (this.skidT > 0.42) { const l = this.skidT * 1.25; this.skidT = 0; const c = Math.cos(this.psi), s = Math.sin(this.psi); for (const [x, z] of [[-0.83, 1.8], [0.83, 1.8], [-0.83, -1.4], [0.83, -1.4]]) M.skid(this.S + z * c - x * s, this.d + z * s + x * c, dir, 0.24, l); } if (Math.random() < 0.5) M.puff(this.nose(Math.random() * 2 - 1, 0.15, 1.4), 1, { col: dirt ? 0xb9774d : 0xb8b8b8, size: 0.8, grow: 2.2, life: 1.5, vel: [0, 0.8, 0], a: 0.35 }); }
    const cooked = this.why !== 'roll'; if (cooked && Math.random() < dt * 22) M.puff(this.nose(0, 1.1, -1.9), 1, { col: k.dead ? 0x55595c : 0xe4e8ea, size: 0.45, grow: 1.3, life: 2.2, vel: [0.3, 1.8, 0], spread: 0.35, drag: 0.4, a: 0.45 });
    k.still = sp < 0.6 && (!k.b || Math.hypot(k.b.vs, k.b.vd) < 0.6) && Math.abs(k.rv) < 0.1 ? k.still + this.G.dt : 0; if (cooked && k.t > 0.7 && !k.hiss) { k.hiss = 1; A.S.steam(); }
    if (k.dead) { if (k.still > 1.1 || k.rt > 9) { if (!this.over) this.wrecked(); } return; }
    if ((k.still > 0.7 || k.rt > 7) && !k.go) { k.go = 1; k.at = k.rt; $('#wipe').classList.add('on'); } if (k.go && k.rt - k.at > 0.45) this.recover();
  }
  /** Bertie meets the road, side on. */
  land(hit) { const s = -Math.sign(this.wk.roll), G = this.G, M = this.mess; A.S.impact(0.85); A.S.glass(16); this.shake = 1; vibrate(200); for (const z of [2, 4, 5.8]) dent(G.bertie, [s * 1.05, 1.5, z], [0.6, 1.2, 1.4], [-s, 0, 0], 0.18 + hit * 0.04); const b = this.wk.b || { s: this.S - 6, d: this.d, vs: 0, vd: 0 }; for (const z of [2, 5]) { M.shards(b.s - z, b.d + s * 1.2, 0.4, 13, { col: [0xf0eee6, 0xf6c544, 0xec6a1c, 0xa9bd45, 0x4a3d38, 0x2a6fb0], size: 0.3, vs: b.vs, vd: b.vd, up: 5 }); M.glass(b.s - z, b.d + s * 1.2, 0.4, 12, { vs: b.vs }); M.puff(G.bertie.localToWorld(new THREE.Vector3(s, 0.5, z)), 12, { col: 0xc08a62, size: 1.1, grow: 2.6, life: 1.7, spread: 3, a: 0.5 }); } }
  /** Shaken, not finished: dragged back onto the left side of the road and off again. */
  recover() {
    for (const e of this.ents) this.scene.remove(e.obj); this.ents = []; this.wk = null; this.S = clamp(this.S, 1, TRIP - 40); this.d = -LANE; this.psi = this.sw = this.swv = 0; this.v = 0; this.ty = this.road.at(this.S).a; this.live = true; this.inv = 3; this.nextE = this.S + 90; this.quietUntil = this.t + 6; this.cp3 = this.cl3 = null; this.why = ''; this.score(-50, 'towed out'); $('#wipe').classList.remove('on'); this.kids.next = this.kids.t + 28; flash('Everyone OK? Everyone\'s OK.<small>Back on the left, nice and easy.</small>', 'town', 2400);
  }
  /** End of the road for this leg. */
  wrecked() {
    this.over = true; this.live = false; A.S.sad(); const from = this.cp, town = LEGS[legAt(from)].name, w = this.why;
    const T = w === 'truck' ? ['That was a road train', 'A hundred tonnes against four. All of you climbed out, somehow. Bertie and the Shark are going home on a tilt tray.'] : w === 'car' ? ['Head-on', 'Airbags, broken glass and a very long silence. Everyone walked away. Bertie and the Shark did not.'] : w === 'roll' ? ['Bertie\'s on his side', 'He swung, he tipped, and he took the ball with him. Everyone\'s fine. There are teaspoons across three shires.'] : ['Bertie\'s had it', pick(['The RAC bloke shook his head, then took a photo.', `You are now a tourist attraction near ${town}.`, 'There are teaspoons across three shires.'])];
    this.G.later(700, () => card(`${stripes}<h2>${T[0]}</h2><p>${T[1]}</p>`, [[`Fix them up, go from ${town}`, () => { closeCard(); this.exit(); this.enter({ from: Math.max(from, 1) }); }, 1], ['Main menu', () => { closeCard(); this.G.go('menu'); }]], 'low'));
  }
  /** Another vehicle that's been hit: slides, spins, sometimes ends up on its side. */
  spinOut(e, dt) {
    const w = e.wr, sp = Math.hypot(w.vs, w.vd), q = Math.max(0, 1 - (w.mu || 0.6) * 9.8 * W * dt / Math.max(sp, 0.01)); w.vs *= q; w.vd *= q; w.w *= Math.exp(-dt * (sp < 4 ? 5 : 0.8)); e.yaw += w.w * dt; e.vs = w.vs; e.vd = w.vd; if (Math.abs(e.d) > 11) { e.vd = w.vd = 0; e.d = Math.sign(e.d) * 11; }
    if (w.roll || w.rv) { const hit = tip(w, dt, 0.85); if (hit > 1) { A.S.impact(0.6); A.S.glass(8); this.mess.glass(e.s, e.d, 0.5, 14, { vs: w.vs }); this.shake = Math.max(this.shake, 0.4); } }
    if (w.smoke && Math.random() < dt * 16) this.mess.puff(e.obj.localToWorld(new THREE.Vector3(0, 1.1, -e.hl + 0.6)), 1, { col: 0xb9bec1, size: 0.5, grow: 1.4, life: 2.2, vel: [0.3, 1.6, 0], spread: 0.3, drag: 0.4, a: 0.4 }); if (sp > 4 && Math.random() < 0.5) this.mess.skid(e.s, e.d + Math.random() - 0.5, Math.atan2(w.vd, w.vs));
    // two bodies can't share the same bit of road
    const k = this.wk; if (!k) return; const ds = e.s - this.S, over = e.hl + 1.9 - Math.abs(ds), side = Math.abs(e.d - this.d), room = e.hw + 1.1 - side; if (over > 0 && room > 0) { const s = Math.sign(ds) || 1; if (e.kind === 'truck') { if (over < 3.5) this.S -= s * over; this.d -= (Math.sign(e.d - this.d) || 1) * Math.min(room, dt * 7); if (Math.sign(k.vs - e.vs) === s) k.vs = lerp(k.vs, e.vs, 0.5); } else { const m = Math.min(over, dt * 9 + 0.02) / 2; this.S -= s * m; e.s += s * m; } }
  }
  entities(dt) {
    const S = this.S, o = this.o, car = { s: S, d: this.d, hl: 2.65, hw: 0.95 }, st = S - 2.83 - LT, tr = { s: st, d: this.trailD, hl: 2.45, hw: 1.04 };
    for (const e of this.ents) {
      e.t += dt; const gap = e.s - S;
      if (e.rag) { const hit = ragdoll(e, dt, this.road, o, (s, d) => this.road.land(s, d)); if (hit > 2.5) { A.S.meat(Math.min(0.6, hit / 12)); if (e.smear) { e.smear--; this.mess.stain(e.s, e.d, 1.1, 1.8, Math.random() * 6); } } if (e.obj.tick && !e.limp) { e.limp = 1; e.obj.tick(e.type === 'emu' ? 0.18 : 0, false); } if (e.s < S - 45) { this.scene.remove(e.obj); e.dead = true; } continue; }
      if (e.wr) this.spinOut(e, dt); else if (e.stop) e.vs -= clamp(e.vs, -11 * dt, 11 * dt);
      e.s += e.vs * dt; e.d += e.vd * dt; let y = e.y || 0, moving = true;
      if (e.type === 'roo') { moving = !e.wait; if (e.wait && gap < Math.max(22, this.v * e.trig) && gap > 0) { e.wait = false; e.vd = -Math.sign(e.d) * e.spd; } if (e.turny && !e.wait && !e.scared && Math.abs(e.d) < 1) { e.turny = false; e.vd *= -1; } if (!e.wait) e.yaw = Math.sign(e.vd) * Math.PI / 2; }
      if (e.type === 'cow' && !e.done) { if (gap > 0 && gap < 26 && this.v < K(25)) e.off ||= e.d > 0 ? 1 : -1; if (e.off) { e.vd = Math.abs(e.d) < 7 ? e.off * 1.5 : 0; e.yaw = e.off * Math.PI / 2; } moving = !!e.vd; } // pull up and it'll wander off
      if (e.type === 'emu') { e.yaw = Math.atan2(e.vd, e.vs); if (e.d > -1 && !e.flip && gap < 30) { e.flip = 1; e.vd = Math.random() > 0.4 ? 3 : -2.4; } }
      if (e.type === 'galah') { if (e.wait && gap < this.v * 1.5 + 8) { if (!this.gal || this.t - this.gal > 2) { A.S.galah(); this.gal = this.t; } if (Math.random() < dt * 9) { e.wait = false; e.vd = (Math.random() - 0.3) * 9; e.vs = 6 + Math.random() * 9; e.vy = 4 + Math.random() * 3; } } if (!e.wait) { e.y += e.vy * dt; e.yaw = Math.atan2(e.vd, e.vs); } moving = !e.wait; }
      if (e.type === 'cam' && !e.done && gap < 4) { e.done = true; const k = this.v / W * 3.6; if (k > 114) { this.stats.fines++; this.score(-100, 'speeding fine'); A.S.camera(); $('#flashbulb').className = 'go'; setTimeout(() => { $('#flashbulb').className = ''; }, 250); } }
      if (e.type === 'car') {
        if (e.hoon && !e.wr) { const hog = this.d > -0.35; if (gap < -6 && hog && gap > -26) { e.vs = Math.min(e.vs, this.v + (gap < -13 ? 1 : -4)); if ((e.beep = (e.beep || 0) - dt) < 0) { e.beep = 2.2; A.S.horn(); } } else e.vs += clamp(K(146) - e.vs, -20 * dt, 9 * dt); if (gap > 17) e.d += (-LANE - e.d) * Math.min(1, dt * 1.2); }
        if (!e.onc && !e.hoon && !e.wr && !e.stop && !e.done) { const room = -gap - e.hl - 9.3; e.v0 ??= e.vs; if (gap < 0 && Math.abs(e.d - this.d) < 2.3 && room < (e.kind === 'truck' ? 95 : 30)) { const want = Math.max(0, this.v + (room - 5) * 1.3), heavy = e.kind === 'truck'; // cars keep their distance; a loaded road train does what it can, which isn't much
            if (!heavy) e.vs = Math.min(e.v0, want); else if (e.vs > this.v + 0.5 && room < 6 + (e.vs * e.vs - this.v * this.v) / 9) { e.vs = Math.max(this.v, e.vs - 4.5 * dt); if (room < e.vs * 1.6 && this.t > (e.blast || 0)) { e.blast = this.t + 3; A.S.truck(); flash('He can\'t stop in time!', 'bad', 1200); } } else if (room > 9) e.vs = Math.min(e.v0, e.vs + 2.5 * dt); } else if (gap < 0) e.vs = Math.min(e.v0, e.vs + (e.kind === 'truck' ? 2.5 : 6) * dt); }
        if (e.call && gap < 75) { e.call = false; this.radio('slow'); this.quietUntil = this.t + 9; }
        if (e.onc && !e.passed && !e.wr && !this.wk && gap < -4) { e.passed = true; if (e.kind === 'truck') { const push = 1 + (1 - this.pack); this.swv -= 0.55 * push; this.psi -= 0.02 * push; this.shake = Math.max(this.shake, 0.35); A.S.whoosh(); } else A.S.whoosh(); }
        if (!e.onc && !e.passed && !e.wr && !this.wk && gap < -(e.hl + 9)) { e.passed = true; this.score(e.kind === 'truck' ? 120 : 60, e.kind === 'truck' ? 'passed a road train' : 'overtook'); A.S.good(); }
        if (!e.onc && !e.done && !e.hoon) for (const q of this.ents) if (q !== e && q.type === 'car' && !q.onc && q.s > e.s && q.s - e.s < 40) e.vs = Math.min(e.vs, q.vs); }
      const f = this.road.at(e.s, e.d, o); let gy = f.y; if (Math.abs(e.d) > 5) gy = this.road.land(e.s, e.d);
      e.obj.position.set(f.x, gy + y, f.z); e.obj.rotation.set(e.type === 'car' ? f.pitch * (e.onc ? -1 : 1) : 0, -(f.a + e.yaw), e.wr ? e.wr.roll : 0, 'YXZ'); e.obj.scale.y = e.flat ? 0.22 : 1;
      if (e.wr && e.wr.roll) { const [r, u] = edge(e.wr.roll, e.hw), a = f.a + e.yaw; e.obj.position.x += Math.cos(a) * r; e.obj.position.z += Math.sin(a) * r; e.obj.position.y += u; }
      if (e.pick) { e.obj.rotation.y = e.t * 2.4; e.obj.position.y += Math.sin(e.t * 3) * 0.15; } if (e.obj.tick) e.obj.tick(e.type === 'roo' ? (e.wait ? e.t : e.t * 1.7) : e.type === 'emu' ? e.t * 2.2 : e.type === 'galah' ? (e.wait ? 0 : e.t * 5) : e.t, moving);
      if (!e.gone && !this.wk) { let part = -1; for (const [i, b] of [car, tr].entries()) if (Math.abs(e.s - b.s) < e.hl + b.hl && Math.abs(e.d - b.d) < (e.type === 'cow' ? 1.0 : e.hw) + b.hw && (e.y || 0) < 3 && !(e.pick && i)) { part = i; break; }
        if (part >= 0) this.hit(e, part); else if (this.v > K(40) && e.solid && !e.near && !e.done && gap < 2.6 && gap > -3 && !e.wait && Math.abs(e.d - this.d) < e.hw + 1.75 && !(e.type === 'car')) { e.near = true; this.stats.near++; this.score(40, 'near miss'); } }
      if (e.s < S - (e.hoon && !e.wr ? 130 : e.kind === 'truck' && !e.onc && !e.wr ? 105 : this.road.behind && (e.onc || e.type !== 'car') ? 260 : 45) || e.gone || e.s > S + 640 || (e.y > 40)) { this.scene.remove(e.obj); e.dead = true; }
    }
    this.ents = this.ents.filter(e => !e.dead);
  }

  // ---------------------------------------------------------------- the rig
  physics(dt, c) {
    const kmh = this.v / W * 3.6, rough = Math.abs(this.d) > 3.9 && !sealed(this.S, this.d), P = this.power, bay = this.bay; let want = this.live ? 96 : 0; if (this.live && this.S > TRIP - 60) want = 40;
    // the Shark's cruise control holds back behind slower traffic, unless you plant it
    for (const e of this.ents) if (e.type === 'car' && !e.onc && !e.done) { const gap = e.s - e.hl - this.S - 2.65; if (gap > -2 && gap < 34 && Math.abs(e.d - this.d) < 2.1) want = Math.min(want, e.vs / K(1) + (gap - 14) * 1.6); } let acc = 0;
    if (c.brake) acc = -K(62); else { acc = clamp((K(want) - this.v) * 0.9, -K(want < 90 ? 34 : 12), K(19)); if (c.go && this.live) acc = lerp(acc, kmh < 134 ? K(lerp(26, 5, kmh / 134)) * (this.G.has('snorkel') ? 1.25 : 1) * P.shove : 0, c.gas ?? 1); } if (rough && !this.G.has('tyres')) acc -= this.v * 0.38; if (this.cond < 25) acc -= Math.max(0, kmh - 85) * 0.08;
    if (P.dead && acc > 0) acc = -K(9);
    if (bay) acc = Math.min(acc, clamp((Math.sqrt(2 * 13 * Math.max(0, bay.s - 0.3 - this.S)) - this.v) / Math.max(dt, 0.008), -30, 8)); // roll up to the pumps by itself
    this.v = clamp(this.v + acc * dt, 0, K(136)); this.braking = c.brake || (!!bay && acc < -2); const s0 = this.S;
    const grip = clamp(this.v / 14, 0, 1), f = this.road.at(this.S, 0, this.o); this.psi += (c.steer * lerp(0.24, 0.135, clamp(kmh / 120, 0, 1)) * grip - this.psi) * Math.min(1, dt * 4.2);
    this.d += (Math.sin(this.psi) * this.v - f.k * this.v * this.v * 0.075) * dt; this.S += Math.cos(this.psi) * this.v * dt;
    if (bay) { this.psi *= 1 - Math.min(1, dt * 5); this.d += clamp(BAY - this.d, -3.5, 3.5) * Math.min(1, dt * 2.6) * grip; } else if (this.rejoin > 0) { this.rejoin -= dt; if (this.d < -LANE - 0.4) this.d += Math.min(3, -LANE - this.d) * dt * grip * 1.1; }
    if (this.live) P.use(dt, Math.max(0, kmAt(this.S) - kmAt(s0)), kmh / 96, { go: c.go && (c.gas ?? 1) > 0.3, brake: c.brake || !!bay, slope: f.pitch, windy: LEGS[legAt(Math.min(this.S, TRIP - 1))].windy });
    if (Math.abs(this.d) > 8.2) { this.d = Math.sign(this.d) * 8.2; this.psi *= 0.5; if (this.inv <= 0 && this.v > K(72)) { const s = Math.sign(this.d); this.inv = 1; this.hurt(26, 'Into the scrub', ''); A.S.impact(0.6); this.crackUp(); dent(this.G.shark, [s * 0.4, 0.85, -2.7], [1.1, 1, 1.4], [0, 0.05, 1], 0.45); this.mess.shards(this.S + 3, this.d, 0.8, 26, { col: [0x6d7348, 0x4c5a34, 0x5a4636, 0x3f5b80], vs: this.v * 0.5, up: 6 }); this.mess.puff(this.nose(0, 0.6), 30, { col: 0xb9774d, size: 1.2, grow: 3, life: 2, spread: 4, a: 0.5 }); this.slow = 0.35; this.lose({ vs: this.v * 0.6, vd: s * 1, w: s * 1.7, side: s, tw: -s }); } else if (this.inv <= 0 && this.v > K(30)) { this.hurt(9, 'That\'s the bush, mate', 'thud'); this.mess.puff(this.nose(0, 0.5), 14, { col: 0xb9774d, size: 1, grow: 2.4, spread: 3, a: 0.4 }); this.v *= 0.6; this.inv = 1; } }
    if (rough && this.v > 4) { this.swv += (Math.random() - 0.5) * dt * 7; this.shake = Math.max(this.shake, 0.12); this.puff(2); }
    // caravan sway: damped spring whose damping fades, then reverses, past the critical speed
    const crit = this.crit + (this.boost > 0 ? 16 : 0), z = 0.95 * (1 - kmh / crit) + (c.brake ? 0.35 : 0), ds = (c.steer - (this.ps || 0)) / Math.max(dt, 0.008); this.ps = c.steer; const windy = LEGS[legAt(Math.min(this.S, TRIP - 1))].windy ? 1 : 0.25;
    this.swv += (-14 * this.sw - 2 * clamp(z, -0.45, 1.2) * 3.7 * this.swv - ds * 0.10 * grip + (Math.sin(this.t * 0.9) * Math.sin(this.t * 2.3)) * windy * 0.5 * grip) * dt; this.sw = clamp(this.sw + this.swv * dt, -0.5, 0.5); if (this.v < 8) { this.sw *= 1 - dt * 2; }
    const amp = Math.hypot(this.sw, this.swv / 3.74); this.amp = amp; if (amp > 0.15 && this.live) { this.shake = Math.max(this.shake, amp * 0.7); this.wob = (this.wob || 0) + dt; if (this.wob > 0.6) { this.wob = 0; this.hurt(amp > 0.3 ? 5 : 2, 'Bertie\'s got the wobbles! Ease off', 'thud'); if (amp > 0.3) A.S.screech(0.35); } this.wild = amp > 0.4 && this.v > K(85) ? (this.wild || 0) + dt : 0; if (this.wild > 0.6 && !this.wk) { this.wild = 0; this.why = 'roll'; this.hurt(400, 'He\'s going over!', ''); const s = Math.sign(this.sw) || 1; this.slow = 0.5; this.lose({ vs: this.v * 0.92, vd: s * 1.5, w: s * 0.7, tw: s * 2, side: s, kick: 0.05 }); } } else this.wob = 0; if (amp > 0.42 && this.v > K(60)) this.v -= dt * K(50);
    const yaw = f.a + this.psi; this.ty += this.v / LT * Math.sin(yaw - this.ty) * dt; this.boost -= dt; this.inv -= dt;
  }
  /** The servo whose slip lane we've turned into, if any. */
  get bay() { const v = this.next; return this.live && v && this.S > v.s - SLIP + 12 && this.S < v.s + 2 && this.d < -4.3 && !this.used.has(v) ? v : null; }
  get next() { return SERVOS.find(v => v.s > this.S - 4); }
  servos() {
    if (this.pump) return; const v = this.bay; if (v && this.v < 0.9 && this.S > v.s - 6) { this.live = false; this.v = 0; this.used.add(v); A.hornUp(); this.kids.next = this.kids.t + 1e3; hud().classList.add('atservo'); this.pump = new Bowser(this, v, bill => { hud().classList.remove('atservo'); this.bill += bill; this.pump = null; this.live = true; this.rejoin = 5; this.inv = 3; this.nextE = Math.max(this.nextE, this.S + 60); this.kids.next = this.kids.t + 45; A.S.tap(); }); return; }
    if (this.live && this.power.dead && this.v < 0.8) { this.live = false; this.rescues++; for (const e of this.ents) this.scene.remove(e.obj); this.ents = []; A.S.sad();
      card(`${stripes}<h2>Out of juice</h2><p>${pick(['The RAC bloke pulls up, looks at the servo sign behind you, and says nothing.', 'No petrol, no battery, and Emily needs to wee.', 'A grey nomad lends you two jerry cans and forty minutes of advice.'])}</p><p class="note">25 litres, $60, and 100 points off for the story he'll tell at the pub.</p>`, [['Pour it in', () => { closeCard(); this.bill += 60; this.score(-100, 'ran dry'); this.power.fuel = 25; this.power.batt = 30; this.live = true; this.nextE = this.S + 120; }, 1]]); }
  }
  place(dt) {
    const G = this.G, f = this.road.at(this.S, this.d, this.o), yaw = f.a + this.psi, bump = Math.sin(this.S * 1.7) * 0.006 * Math.min(1, this.v / 20) + (Math.abs(this.d) > 3.9 && !sealed(this.S, this.d) ? Math.sin(this.S * 3.1) * 0.03 : 0);
    const y = Math.abs(this.d) > 5 && !sealed(this.S, this.d) ? lerp(f.y, this.road.land(this.S, this.d), smooth(5, 6.5, Math.abs(this.d))) : f.y; this.lean = lerp(this.lean || 0, clamp((this.v * (this.psi - (this.pp || 0)) / Math.max(dt, 0.01)) * 0.008, -0.05, 0.05), 1 - Math.exp(-dt * 6.3)); this.pp = this.psi;
    G.shark.position.set(f.x, y + bump, f.z); const wk = this.wk, tm = wk ? Math.exp(-wk.t * 3.2) : 0, dip = tm * wk?.pitch * Math.cos(wk?.t * 11) || 0; this.hop = Math.max(0, this.hop - dt * 5); this.jolt *= 1 - Math.min(1, dt * 5); const hp = Math.sin(this.hop * Math.PI) * 0.16; G.shark.position.y += hp + Math.abs(dip) * 0.16; G.shark.rotation.set(f.pitch + (this.braking ? -0.012 : 0) - dip * 0.11 + hp * 0.25, -yaw, this.lean + this.jolt + (wk ? clamp(wk.w * -0.03, -0.09, 0.09) : 0), 'YXZ'); G.shark.roll(this.v * dt / W, input.steer * 0.3);
    G.shark.brakeMat.emissiveIntensity = this.braking ? 2.6 : 0.7;
    const hx = f.x - Math.sin(yaw) * -HITCH * 1, sinY = Math.sin(yaw), cosY = Math.cos(yaw), hit = 2.83, ty = this.ty + this.sw; const X = f.x - sinY * hit, Z = f.z + cosY * hit, t = this.road.at(this.S - hit - LT, 0, this.o2); this.trailD = this.d - hit * Math.sin(this.psi) - LT * Math.sin(ty - t.a);
    G.bertie.position.set(X, this.road.at(this.S - hit, this.d, this.o2).y + bump * 0.5, Z); G.bertie.rotation.set(this.road.at(this.S - hit - 2, 0, this.o2).pitch + hp * 0.3, -ty, clamp(-this.sw * 0.34, -0.2, 0.2) + Math.sin(this.S * 1.3) * 0.004, 'YXZ');
    if (wk && (wk.roll || wk.b)) { const b = wk.b, a = b ? this.road.at(b.s, b.d, this.o2).a + b.a : ty; if (b) G.bertie.position.set(this.o2.x, Math.abs(b.d) > 5 ? this.road.land(b.s, b.d) : this.o2.y, this.o2.z); const [r, u] = edge(wk.roll, 1.06); G.bertie.position.x += Math.cos(a) * r; G.bertie.position.z += Math.sin(a) * r; G.bertie.position.y += u; G.bertie.rotation.set(this.o2.pitch, -a, wk.roll, 'YXZ'); } G.bertie.roll(this.v * dt / W);
  }
  /** The controller's right stick, on top of whichever view is on. */
  turn() {
    const L = this.G.pad.look, B = this.G.bertie.position, dt = this.G.dt; if (this.wk || this.pump || this.bay) { L.reset(); return; } L.ease(dt, this.v > 1, 1.4); if (this.view === 1) return L.head(this.cam);
    const f = this.road.at(this.S, 0, this.o), sa = Math.sin(f.a), ca = Math.cos(f.a), fx = f.x, fz = f.z; L.swing(this.cam, this.cl3, mid.copy(B).setY(B.y + 1.2), dt, { floor: (x, z) => this.road.land(this.S + (x - fx) * sa - (z - fz) * ca, (x - fx) * ca + (z - fz) * sa) + 0.9 });
  }
  /** dt: seconds, or 1 to jump straight there. */
  camera(dt) {
    let k = 1;
    const f = this.o, S = this.S, b = this.road.at(S, 0, f), V = this.view; let p, l; const sh = this.shake * 0.25, r = () => (Math.random() - 0.5) * sh;
    if (this.inSeat) { this.G.cab.sit(this.cam, input.steer * 0.3, false, this.G.dt); this.cam.position.x += r() * 0.4; this.cam.position.y += r() * 0.4; this.cp3 = this.cl3 = null; return; } this.G.cab.stand(this.cam, 0, V === 1 ? 0.3 : 0.7);
    if (V === 1 && !this.G.rode) { const q = this.road.at(S + 0.6, this.d + 0.0, f), yaw = q.a + this.psi; p = new THREE.Vector3(q.x + Math.sin(yaw) * 0.1, q.y + 2.05, q.z - Math.cos(yaw) * 0.1); l = new THREE.Vector3(q.x + Math.sin(yaw) * 30, q.y + 1.2 + Math.sin(q.pitch) * 30, q.z - Math.cos(yaw) * 30); dt = 1; }
    else if (this.wk) { const w = this.wk, on = w.from < 0, m = w.b ? lerp(S, w.b.s - 3, 0.45) : S - 2, md = w.b ? lerp(this.d, w.b.d, 0.5) : this.d; let q = this.road.at(on ? m + 8.5 : m + 3 + w.rt * 0.6, on ? -7.6 : md > 2 ? md - 9 : md + 9, f); p = new THREE.Vector3(q.x, Math.max(q.y, this.road.land(q.s ?? m, 6)) + (on ? 3.3 : 3.0) + Math.min(1.6, w.rt * 0.35), q.z); q = this.road.at(m, md, f); l = new THREE.Vector3(q.x, q.y + 0.9, q.z); if (this.cut) { this.cut = false; this.cp3 = this.cl3 = null; } }
    else if (this.pump || (this.bay && this.bay.s - S < 26)) { let q = this.road.at(S + 9.5, 5.2, f); p = new THREE.Vector3(q.x, q.y + 3.1, q.z); q = this.road.at(S - 2.4, this.d + 0.5, f); l = new THREE.Vector3(q.x, q.y + (this.pump ? -2.3 : 1.0), q.z); k = 0.6; } // round the side, so the canopy isn't in the way
    else { const back = V === 0 ? 15.2 : 12, side = V === 0 ? 3.0 : 5.4, up = V === 0 ? 5.7 : 3.4; let q = this.road.at(S - back, this.d * 0.8 + side, f); p = new THREE.Vector3(q.x, q.y + up, q.z); q = this.road.at(S + (V === 0 ? 13 : 5), this.d * 0.8 + (V === 0 ? 0.4 : 0), f); l = new THREE.Vector3(q.x, q.y + 0.6, q.z); }
    if (!this.cp3 || !this.cl3) { this.cp3 = p.clone(); this.cl3 = l.clone(); this.tp3 = this.tl3 = null; } if (dt >= 1) { this.cp3.copy(p); this.cl3.copy(l); } else { chase(this.cp3, p, this.tp3, 8 * k, dt); chase(this.cl3, l, this.tl3, 8 * k, dt); if (this.cp3.distanceTo(p) > 25) this.cp3.copy(p); } this.tp3 = p; this.tl3 = l;
    this.cam.position.copy(this.cp3); this.cam.position.x += r(); this.cam.position.y += r(); this.cam.lookAt(this.cl3); this.turn(); const fov = (V === 1 ? 62 : 54) + clamp(this.v / K(130), 0, 1) * 10; if (Math.abs(fov - this.cam.fov) > 0.05) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
  puff(n) { for (let i = 0; i < n; i++) { const j = this.dustI = (this.dustI + 1) % this.dustV.length, q = this.dustV[j], g = Math.random() > 0.5 ? this.G.shark : this.G.bertie; q.t = 1; const e = Math.random() > 0.5 ? 1 : -1, w = new THREE.Vector3(e * 0.9, 0.3, g === this.G.shark ? 1.8 : 4).applyEuler(g.rotation).add(g.position); this.dustP.set([w.x, w.y, w.z], j * 3); q.v = [(Math.random() - 0.5) * 3, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 3]; } }
  update(dt) {
    const raw = dt; if (this.slow > 0) { this.slow -= raw; dt *= 0.2; }
    this.t += dt; if (this.live) this.stats.time += dt; const auto = this.G.auto; let c = this.ctl.tick(dt); if (auto) c = auto(this); c = this.live ? { ...c } : { steer: 0, go: false, brake: true }; c.steer = clamp(c.steer + this.kids.update(dt, this.live, this.amp > 0.12 || this.spinT > 0) * 0.6, -1, 1); this.waveCd = (this.waveCd || 0) - dt;
    if (this.wk) this.wreck(dt); else { const n = Math.ceil(dt / 0.0201); for (let i = 0; i < n && !this.wk; i++) this.physics(dt / n, c); } if (!this.live && !this.wk && this.t < 60 && this.S < 1 || this.shown) this.unpack(); this.servos(); if (this.live) this.sights(); if (this.pump) this.pump.update(dt); this.gauges.show(this.power); if (this.live && this.S > this.nextE && this.S < TRIP - 330) this.spawn(); this.place(dt); this.entities(dt); this.road.behind = this.G.pad.look.back || (this.inSeat && Math.abs(this.G.cab.hy) > 0.9); this.road.update(this.S); this.road.tick(this.t); this.shake *= 1 - Math.min(1, dt * 4);
    for (let i = 0; i < this.dustV.length; i++) { const q = this.dustV[i]; if (q.t > 0) { q.t -= dt * 0.9; for (let a = 0; a < 3; a++) this.dustP[i * 3 + a] += q.v[a] * dt; if (q.t <= 0) this.dustP[i * 3 + 1] = -999; } } if (this.dust.visible = this.dustV.some(q => q.t > 0)) this.dust.geometry.attributes.position.needsUpdate = true;
    this.mess.update(dt, this.S, this.G.renderer.domElement.height / (2 * Math.tan(this.cam.fov * Math.PI / 360))); if (this.cond < 40 && !this.wk && Math.random() < dt * (this.cond < 20 ? 14 : 6)) this.mess.puff(this.nose(0.3, 1.15, -1.8), 1, { col: 0xd5dadc, size: 0.3, grow: 1.2, life: 1, vel: [0, 1.6, 0], spread: 0.3, a: 0.3 });
    hud().classList.toggle('incab', this.view === 1); this.uCrack.style.opacity = this.view === 1 && this.G.shark.crack.visible ? (this.wk ? 1 : 0.4) : 0;
    this.camera(raw); this.kids.shake(this.cam, this.view === 1 ? 0.07 : 0.16); placeBubbles(this.G, this.cam, [this.kids.bubble]); this.sky.follow(this.G.shark.position.clone().lerp(this.G.bertie.position, 0.6), this.cam);
    const li = legAt(Math.min(this.S, TRIP - 1)), L = LEGS[li], N = LEGS[Math.min(li + 1, LEGS.length - 1)], part = clamp((this.S - L.s0) / L.len, 0, 1); if (Math.floor(this.t * 5) !== this.todT) { this.todT = Math.floor(this.t * 5); this.sky.set(L.tod, N.tod, smooth(0.35, 1, part)); }
    if (li !== this.leg && this.live) { this.leg = li; if (li) { this.cp = L.s0; this.savePts = this.pts; this.saveP = this.power.save(); A.S.good(); } flash(`<em>${L.name}</em><small>${L.blurb}</small>`, 'town', 3000); }
    A.drive(this.v / W, c.go ? lerp(0.3, 1, c.gas ?? 1) : 0.3, Math.abs(this.d) > 3.9 && !sealed(this.S, this.d), !this.power.electric);
    const kmh = Math.round(this.v / W * 3.6); if (kmh !== this.uk) { this.uk = kmh; this.uSpd.firstChild.textContent = kmh; this.uSpd.className = 'spd' + (kmh > this.crit + (this.boost > 0 ? 16 : 0) ? ' hot' : kmh > 113 ? ' warm' : ''); }
    const cd = Math.round(this.cond); if (cd !== this.uc) { this.uc = cd; const b = this.uCond.querySelector('i'); b.style.width = cd + '%'; this.uCond.className = 'cond' + (cd < 30 ? ' low' : ''); } if (this.pts !== this.up) { this.up = this.pts; this.uPts.textContent = this.pts; }
    const km = Math.max(0, Math.round(KM_TOTAL - kmAt(this.S))); const nx = this.next, gap = nx ? nx.s - this.S : 1e9, kmS = nx ? Math.round(kmAt(nx.s) - kmAt(this.S)) : 0, say = this.pump || !this.live ? '' : gap < 330 && gap > 0 ? (gap < 125 ? 'Servo. Steer left now!' : `Servo on the left, ${Math.round(gap / 10) * 10} m`) : this.power.fuel < 22 ? (nx ? `Petrol for ${Math.round(this.power.range)} km. Servo in ${kmS} km` : `Petrol for ${Math.round(this.power.range)} km, ${km} to go`) : ''; const now = gap < 125 && gap > 0, line = (!now && this.spot) || say || `${km} km to ${ROUTE.to}`; if (km + line !== this.ukm) { this.ukm = km + line; this.uTrip.classList.toggle('alert', !!say && line === say); this.uTrip.querySelector('i').style.width = clamp(this.S / TRIP, 0, 1) * 100 + '%'; this.uTrip.querySelector('span').textContent = line; }
    if (this.cond <= 0 && !this.over && !this.wk) { if (this.v > K(40)) { const s = Math.sign(this.sw) || 1; this.why = 'roll'; this.slow = 0.4; this.lose({ vs: this.v * 0.9, vd: s, w: s * 0.6, tw: s * 1.6, side: s, kick: 0.05 }); } else this.wrecked(); }
    if (this.S >= TRIP && !this.done) { this.done = true; this.live = false; this.finish(); }
  }
  finish() {
    if (this.south) return this.dongara(); const s = this.stats, G = this.G; G.trip.cond = this.cond; G.trip.pts = this.pts; G.trip.stats = s; G.keep('park'); const el1 = G.honour('drive', true), paid = G.earn(Math.max(20, this.pts * 0.6 + this.cond * 2 - this.bill)); A.S.cheer(); const m = Math.floor(s.time / 60), ss = String(Math.floor(s.time % 60)).padStart(2, '0');
    G.later(1200, () => card(`${stripes}<h2>Kalbarri!</h2><div class="stats"><div><b>${Math.round(this.cond)}%</b>Bertie intact</div><div><b>${this.pts}</b>road points</div><div><b>${s.waves}</b>waves returned</div><div><b>${s.near}</b>near misses</div><div><b>${s.pies}</b>pies</div><div><b>${m}:${ss}</b>drive time</div></div><p>${s.fines ? `${s.fines} speeding fine${s.fines > 1 ? 's' : ''} in the mail. ` : ''}${this.bill >= 1 ? `The servos got $${Math.round(this.bill)} of it. ` : ''}<b>You earned $${paid}.</b> Now the hard bit. The blokes at the caravan park have seen you coming and pulled up chairs.</p>${el1}`, [['Face the blokes', () => { closeCard(); G.go('park'); }, 1]]));
  }
  dongara() {
    const s = this.stats, G = this.G; G.trip.cond2 = this.cond; G.trip.pts2 = this.pts; G.trip.bent = !!(G.shark.bent || G.bertie.bent); G.keep('dongara'); const paid = G.earn(Math.max(20, this.pts * 0.6 + this.cond - this.bill)); A.S.cheer();
    G.later(1200, () => { card(`${stripes}<h2>Dongara!</h2><div class="stats"><div><b>${Math.round(this.cond)}%</b>Bertie intact</div><div><b>${this.pts}</b>road points</div><div><b>${s.waves}</b>waves returned</div><div><b>${s.near}</b>near misses</div></div><p>${s.fines ? `${s.fines} speeding fine${s.fines > 1 ? 's' : ''} in the mail. ` : ''}${this.bill >= 1 ? `The servo got $${Math.round(this.bill)} of it. ` : ''}<b>You earned $${paid}.</b> The blokes' chairs are already out. You can hear them from the highway.</p>`, [['Into the park', () => { closeCard(); G.go('dongara'); }, 1]]); });
  }
}
