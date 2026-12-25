// The Shark's plug-in hybrid drivetrain, and the bowser at the servo.
// Real figures: 29.58 kWh battery, 60 L tank, about 17.4 L/100 km towing (carsales tow test). Below a quarter charge it runs mostly on petrol.
import { clamp, pick } from './lib.js';
import * as A from './audio.js';
import { el, hud, onTap, card, closeCard, flash, stripes, vibrate } from './ui.js';

export const TANK = 60, KWH = 29.58, LOW = 25, BURN = 17.4, DRAW = 45; // litres, kWh, %, L/100 km, kWh/100 km
export class Power {
  constructor(saved) { this.fuel = saved ? Math.max(saved.fuel, 28) : TANK; this.batt = saved ? Math.max(saved.batt, 45) : 90; this.ev = false; this.warned = this.fuel < 12; }
  save() { return { fuel: this.fuel, batt: this.batt }; }
  get dead() { return this.fuel <= 0 && this.batt <= 0; }
  /** Running on the battery alone, by choice or because the tank is dry. */
  get electric() { return this.ev || this.fuel <= 0; }
  /** Kilometres left on petrol while towing. */
  get range() { return this.fuel / BURN * 100; }
  /** How hard it pulls when you plant it. */
  get shove() { return this.dead ? 0 : this.fuel <= 0 ? 0.6 : this.batt > LOW ? 1 : 0.55; }
  toggle() { if (!this.ev && this.batt <= LOW + 2) { flash('Battery\'s too low for EV', 'small bad', 1100); A.S.nope(); return; } if (this.fuel <= 0) return; this.ev = !this.ev; A.S.mode(this.ev); flash(this.ev ? 'EV mode. No petrol, no noise' : 'Hybrid mode', 'small', 1000); }
  /** km: distance covered this step. speed: fraction of cruising speed. slope: up is positive. */
  use(dt, km, speed, { go, brake, slope, windy }) {
    const load = (0.55 + 0.45 * speed * speed) * (windy ? 1.15 : 1) * clamp(1 + slope * 6, 0.5, 1.7);
    if (brake) this.batt += 4.5 * Math.min(1, speed) * dt; // regenerative braking
    else if (this.electric) this.batt -= km * DRAW / KWH * load * (go ? 1.7 : 1);
    else { this.fuel -= km * BURN / 100 * load * (go ? 1.6 : 1) * (this.batt < LOW ? 1.12 : 1); if (go) this.batt -= 2.2 * dt; else if (this.batt < 60 && speed > 0.3) this.batt += 0.5 * dt; }
    this.batt = clamp(this.batt, this.electric ? 0 : 8, 100); this.fuel = Math.max(0, this.fuel);
    if (this.ev && this.batt <= LOW && this.fuel > 0) { this.ev = false; A.S.mode(false); flash('Battery\'s low. Back on petrol', 'small', 1300); }
    if (this.fuel < 12 && !this.warned) { this.warned = true; flash('<small>Fuel light\'s on</small>', 'bad', 1500); A.S.lowfuel(); }
    if (this.fuel > 14) this.warned = false;
  }
}

/** Battery and petrol gauges with the EV switch, top left under Bertie's condition. */
export class Gauges {
  constructor(onSwitch) {
    this.root = onTap(el('button', 'power', '<span class="g batt"><b>Battery</b><span class="bar"><i></i></span><em></em></span><span class="g fuel"><b>Petrol</b><span class="bar"><i></i></span><em></em></span><span class="sw"><u>HYBRID</u><u>EV</u></span>', hud()), onSwitch); this.root.setAttribute('aria-label', 'Switch between hybrid and EV mode');
    [this.b, this.f] = [...this.root.querySelectorAll('.g')]; this.k = '';
  }
  show(p) {
    const b = Math.round(p.batt), f = Math.ceil(p.fuel), k = `${b}|${f}|${p.electric}`; if (k === this.k) return; this.k = k;
    this.b.querySelector('i').style.width = b + '%'; this.b.querySelector('em').textContent = b + '%'; this.b.classList.toggle('low', b <= LOW); this.f.querySelector('i').style.width = f / TANK * 100 + '%'; this.f.querySelector('em').textContent = f + ' L'; this.f.classList.toggle('low', f < 12); this.root.classList.toggle('ev', p.electric);
  }
}

const PIE = 8, KWH_PRICE = 0.6, money = n => '$' + n.toFixed(2);
/** Stopped at the pumps. Hold the button to fill; landing on a round dollar is worth bragging rights. */
export class Bowser {
  constructor(D, servo, leave) {
    const P = D.power; this.D = D; this.l = 0; this.price = servo.price; this.held = 0; this.bill = 0; this.pies = 0; this.kwh = 0; this.plug = false; this.done = false;
    this.card = card(`${stripes}<h2>${servo.name}</h2><div class="bowser"><div><b class="d">$0.00</b><span class="l"></span></div><p class="say">Hold to fill. Let go on a round dollar if you've got the touch.</p></div>`, [['Hold to fill', () => {}, 1], ['', () => this.charge()], [`Pie, $${PIE}`, () => this.pie()], ['Back on the road', () => { this.finish(); closeCard(); leave(this.bill); }]], 'servo');
    const q = s => this.card.querySelector(s); this.uD = q('.d'); this.uL = q('.l'); this.say = q('.say'); [this.bFill, this.bPlug, this.bPie] = [...this.card.querySelectorAll('.btn')];
    const down = e => { e.preventDefault(); if (P.fuel < TANK) { this.on = true; this.held = 0; try { this.bFill.setPointerCapture(e.pointerId); } catch { /* synthetic */ } } }, up = () => { if (this.on) { this.on = false; this.check(); } };
    this.bFill.addEventListener('pointerdown', down); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) this.bFill.addEventListener(k, up); this.bFill.addEventListener('contextmenu', e => e.preventDefault());
    this.show();
  }
  get cost() { return Math.round(this.l * this.price * 100) / 100; }
  check() { const c = this.cost, off = Math.abs(c - Math.round(c)); if (c < 20 || this.done) return; if (off < 0.035) { this.done = true; this.D.score(75, 'bang on the dollar'); A.S.good(); this.say.textContent = `Bang on $${Math.round(c)}. The bloke at pump two nodded.`; } else this.say.textContent = `${money(c)}. ${pick(['Close. Little taps.', 'So close it hurts. Tap it.', 'Tap it gently. Everyone\'s watching.'])}`; }
  charge() { if (this.plug || this.D.power.batt >= 80) return; this.plug = true; A.S.mode(true); this.say.textContent = 'Plugged in. The girls have gone to the loo.'; }
  pie() { const D = this.D; if (this.pies >= 2) return; this.pies++; D.cond = Math.min(100, D.cond + 14); D.stats.pies++; A.S.pie(); this.say.textContent = this.pies === 1 ? 'Meat pie. Bertie feels better already.' : 'Two pies. No regrets until Kalbarri.'; this.show(); }
  finish() { this.bill = this.cost + this.pies * PIE + this.kwh * KWH_PRICE; this.on = false; }
  update(dt) {
    const P = this.D.power; let ch = false;
    if (this.on) { this.held += dt; const n = Math.min(this.held < 0.3 ? 0.35 * dt : Math.min(15, 2 + this.held * 9) * dt, TANK - P.fuel); this.l += n; P.fuel += n; ch = true; if ((this.tk = (this.tk || 0) - dt) < 0) { this.tk = 0.09; A.S.pump(); } if (P.fuel >= TANK - 1e-6) { P.fuel = TANK; this.on = false; A.S.thud(); vibrate(30); this.say.textContent = `Clunk. Full tank, ${money(this.cost)}.`; } }
    if (this.plug && P.batt < 80) { const n = Math.min(26 * dt, 80 - P.batt); P.batt += n; this.kwh += n / 100 * KWH; ch = true; } else if (this.plug) this.plug = false;
    if (ch) this.show();
  }
  show() {
    const P = this.D.power; this.uD.textContent = money(this.cost); this.uL.textContent = `${this.l.toFixed(1)} L at $${this.price.toFixed(2)}. Tank ${Math.floor(P.fuel)} of ${TANK} L`;
    this.bFill.disabled = P.fuel >= TANK; this.bPlug.textContent = P.batt >= 79.9 ? 'Battery charged' : this.plug ? `Charging, ${Math.round(P.batt)}%` : `Charge battery, $${Math.ceil((80 - P.batt) / 100 * KWH * KWH_PRICE)}`; this.bPlug.disabled = P.batt >= 79.9; this.bPie.disabled = this.pies >= 2;
  }
}
