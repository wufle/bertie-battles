// Speech: bubbles that never cover the car, the van or the controls, and the two in the back seat.
import { prefs } from './prefs.js';
import { THREE, clamp, pick } from './lib.js';
import { SHARK } from './models/shark.js';
import { SEATS } from './cabin.js';
import * as A from './audio.js';
import { el, hud, onTap, flash, vibrate } from './ui.js';

// The rig cut into slices along its length, so a diagonal van doesn't block half the screen: [half width, height, z from, z to]
const slices = (hw, h, a, b, n) => Array.from({ length: n }, (_, i) => [hw, h, a + (b - a) * i / n, a + (b - a) * (i + 1) / n]);
const RIG = { shark: slices(1.08, 2.0, -SHARK.len / 2, SHARK.len / 2, 5), bertie: [[0.6, 1.1, -0.1, 1.2], ...slices(1.2, 2.25, 1.2, 6.4, 6)] };
const BONNET = [[1.0, 1.12, -SHARK.len / 2, -SHARK.len / 2 + 1.2]], v = new THREE.Vector3();
/** Screen boxes [x0, y0, x1, y1] covering the Shark and Bertie. */
export function rigBoxes(G, cam) {
  const W = innerWidth, H = innerHeight, out = []; cam.updateMatrixWorld(); G.shark.updateMatrixWorld(); G.shark.worldToLocal(v.copy(cam.position)); const cab = Math.abs(v.x) < 1.2 && Math.abs(v.z) < SHARK.len / 2; // driver's-eye view: only the bonnet is in shot
  for (const k of ['shark', 'bertie']) { const o = G[k]; if (!o.parent || (cab && k === 'bertie')) continue; o.updateMatrixWorld(); for (const [hw, h, a, b] of cab ? BONNET : RIG[k]) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = true; for (let i = 0; i < 8; i++) { v.set(i & 1 ? hw : -hw, i & 2 ? h : 0, i & 4 ? a : b).applyMatrix4(o.matrixWorld).project(cam); if (v.z > 1) { ok = false; break; } const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (ok && x1 > 0 && x0 < W && y1 > 0 && y0 < H) out.push([x0 - 5, y0 - 5, x1 + 5, y1 + 5]); } }
  return out;
}
const hits = (r, B) => B.some(b => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1]);
/**
 * Docks each speech bubble at the edge of the screen on its speaker's side, high up, and leaves it there. The middle, where you're looking, is kept clear, and so are the rig and the buttons. With no room at all it stays hidden.
 * list: [{ el, on, at: world position or null }]; keep: extra world points to leave visible.
 */
export function placeBubbles(G, cam, list, keep = []) {
  const W = innerWidth, H = innerHeight, S = placeBubbles; if (!list.some(q => q.on)) return;
  if (!S.ui || S.n-- <= 0 || S.root !== hud().firstChild) { S.n = 8; S.root = hud().firstChild; S.ui = [...document.querySelectorAll('.steer .slider,.pedal,.power,.topbar>*,.act,.spd,.settle,.radio.show,.dot,.park,.mirror,.lookback,.chip,.bars,#flash.show')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]); }
  const B = [...rigBoxes(G, cam), ...S.ui]; for (const p of keep) { v.copy(p).project(cam); if (v.z < 1) { const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H; B.push([x - 26, y - 26, x + 26, y + 26]); } }
  // the bit you steer by: a wide band up the middle, from just under the top bar down
  const look = [W * 0.32, H * 0.2, W * 0.68, H]; B.push(look);
  for (const { el: e, on, at, who } of list) {
    if (!on) continue; const now = performance.now(); if (e._who !== (who || e) || now - e._seen > 6000) { e._who = who || e; e._away = null; } e._seen = now; // the same person keeps the same spot
    const w = e.offsetWidth / 2 + 5, h = e.offsetHeight + 4, box = (x, y) => [x - w, y - h, x + w, y + 10], inside = (x, y) => x - w > 4 && x + w < W - 4 && y - h > 4 && y < H - 12; let ax = W / 2, ay = H * 0.4, seen = false;
    if (at) { v.copy(at).project(cam); if (v.z < 1) { ax = (v.x * 0.5 + 0.5) * W; ay = (-v.y * 0.5 + 0.5) * H; seen = ax > 0 && ax < W && ay > 0 && ay < H; } } if (!seen) { ax = clamp(ax, w + 5, W - w - 5); ay = clamp(ay, h + 5, H - 14); }
    let p = null; const free = (x, y) => inside(x, y) && !hits(box(x, y), B);
    const thin = v => { look[0] = W * (v ? 0.42 : 0.32); look[2] = W * (v ? 0.58 : 0.68); };
    thin(e._away && e._thin); if (e._away && inside(...e._away) && !hits(box(...e._away).map((n, i) => n + (i < 2 ? 14 : -14)), B)) p = e._away; // and doesn't shuffle along for a slight overlap
    else for (const t of [false, true]) { // up close there may be no room at the sides, so then let it in a bit further
      thin(t); const left = ax < W / 2; let bd = 1e9; for (let y = h + 6; y < H - 12; y += 10) for (let x = w + 6; x < W - w - 4; x += 12) { const d = (left ? x - w : W - x - w) + (left === x < W / 2 ? 0 : W * 0.35) + Math.abs(y - h - H * 0.16) * 0.9; if (d < bd && !hits(box(x, y), B)) { bd = d; p = [x, y]; } } e._away = p; e._thin = t; if (p) break; }
    thin(false);
    e.classList.toggle('mute', !p); if (!p) continue; e.classList.add('off'); e.style.left = p[0] + 'px'; e.style.top = p[1] + 'px'; B.push(box(...p));
  }
}

const YELL = {
  any: ['ARE WE THERE YET?', 'I NEED TO WEE!', 'I\'M HUNGRY!', 'SHE\'S TOUCHING ME!', 'SHE\'S ON MY SIDE!', 'SHE\'S BREATHING ON ME!', 'CAN WE GET MACCAS?', 'I FEEL SICK!', 'I DROPPED MY DRINK!', 'I CAN\'T FIND MY OTHER CROC!'],
  hitch: ['HAVE WE LEFT YET?', 'WHY IS EVERYONE YELLING?', 'KERRY\'S WAVING! HI KERRY!', 'I FORGOT MY PILLOW!'],
  drive: ['ROO! ROO! OH, IT\'S A ROCK.', 'I SPY WITH MY LITTLE EYE...', 'PLAY THAT SONG AGAIN!', 'WHAT\'S THAT SMELL?', 'HOW MANY MORE MINUTES?'],
  dongara: ['IT\'S GOT A JUMPING PILLOW!', 'WHAT\'S IN THE BOX ON WHEELS?', 'CAN WE GO TO THE BEACH NOW?', 'WHY IS THAT BLOKE IN HIS DRESSING GOWN?', 'I WANT A BIKE!'],
  park: ['CAN WE SWIM NOW?', 'EVERYONE\'S LOOKING AT US!', 'WHERE\'S THE JUMPING PILLOW?', 'THAT MAN\'S LAUGHING AT YOU!'],
};
const BACK = ['DID NOT!', 'DID TOO!', 'SHE STARTED IT!', 'STOP COPYING ME!', 'STOP COPYING ME!', 'NO, YOU ARE!', 'GIVE IT BACK!'];
const HUSH = ['Don\'t make me pull over!', 'Oi! Settle, petals.', 'I\'ll turn this Shark around!', 'First one quiet gets a pie.'];
const face = (hair, bow, tail) => `<svg viewBox="0 0 40 40" aria-hidden="true">${tail ? `<path d="M30 9q9 3 6 17q-5-1-7-10z" fill="${hair}"/>` : `<path d="M5 18q-1 14 4 15l4-2V14zM35 18q1 14-4 15l-4-2V14z" fill="${hair}"/>`}<circle cx="20" cy="21" r="13" fill="#eab695"/><path d="M7 20Q7 6 20 6t13 14q-6-1-9-6q-6 6-17 6z" fill="${hair}"/><circle cx="15" cy="22" r="1.7"/><circle cx="25" cy="22" r="1.7"/><ellipse cx="20" cy="28.5" rx="4" ry="3.4" fill="#7a1d2a"/>${tail ? `<circle cx="30" cy="10" r="3" fill="${bow}"/>` : `<path d="M8 14Q20 4 32 14" fill="none" stroke="${bow}" stroke-width="3"/>`}</svg>`;
const GIRLS = [['Emily', 'em', face('#7a4a2a', '#f6c544', true)], ['Hannah', 'ha', face('#94602f', '#ec6a9c', false)]];

/** Emily and Hannah. While they're going the view shakes and the wheel tugs; the button settles them, for a while. */
export class Kids {
  constructor(G, where, first = 9) { this.G = G; this.lines = [...YELL[where], ...YELL.any]; this.t = 0; this.next = first * (prefs.girls > 1 ? 0.5 : 1); this.on = 0; this.k = 0; this.said = []; this.el = el('div', 'bubble kid', '', hud()); this.haze = el('div', 'haze', '', hud()); this.btn = onTap(el('button', 'settle', 'Settle, you two!', hud()), () => this.settle()); this.at = new THREE.Vector3(); }
  get bubble() { const s = this.G.sat && SEATS[this.who]; this.G.shark.localToWorld(s ? this.at.set(s[0], s[1] + 0.17, s[2]) : this.at.set(0, 1.7, 0.5)); return { el: this.el, on: this.el.classList.contains('show'), at: this.at }; }
  speak(first) { const i = this.who = first ? Math.floor(Math.random() * 2) : 1 - this.who, pool = first ? this.lines.filter(q => !this.said.includes(q)) : BACK, line = pick(pool.length ? pool : this.lines); if (first) this.said = [...this.said, line].slice(-6); const [name, cls, svg] = GIRLS[i]; this.el.className = `bubble kid ${cls}`; this.el.innerHTML = `${svg}<div><b>${name}</b>${line}</div>`; void this.el.offsetWidth; this.el.classList.add('show'); this.till = this.t + 1.9; this.again = this.t + 2.1; A.S.kid(i); }
  /** One line about something that's just happened, without setting them off. */
  remark(line) { if (this.on) return; this.speak(true); const b = this.el.querySelector('b'); while (b.nextSibling) b.nextSibling.remove(); b.after(line); this.till = this.t + 2.6; }
  start() { this.on = 1; this.end = this.t + 7.5; this.btn.classList.add('show'); this.speak(true); vibrate(30); }
  settle() { if (!this.on) return; this.stop(38 + Math.random() * 20); flash(`<small>"${pick(HUSH)}"</small>`, 'walk', 1300); A.S.tap(); }
  stop(gap) { this.on = 0; this.next = this.t + gap * (prefs.girls > 1 ? 0.35 : 1); this.till = 0; this.btn.classList.remove('show'); }
  /** Returns how far to tug the steering, -1 to 1. */
  update(dt, live, calm = false) {
    this.t += dt; if (!live) { if (this.on) this.stop(16); } else if (!this.on) { if (prefs.girls && this.t > this.next && !calm) this.start(); } else { if (this.t > this.again) this.speak(false); if (this.t > this.end) this.stop(28 + Math.random() * 13); }
    const want = this.on ? clamp(0.45 + (this.t - this.end + 7.5) * 0.12, 0, 1) : 0; this.k += clamp(want - this.k, -dt * 2.2, dt * 1.2); if (this.t > this.till) this.el.classList.remove('show'); this.haze.style.opacity = this.k * 0.8; return Math.sin(this.t * 2.1) * 0.09 * this.k;
  }
  /** Call after the camera is aimed. size: metres of sway at full noise. */
  shake(cam, size) { const k = this.k * (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1), t = this.t; if (k < 0.01) return; cam.position.x += (Math.sin(t * 29) + Math.sin(t * 41 + 1)) * 0.5 * size * k; cam.position.y += (Math.sin(t * 33 + 2) + Math.sin(t * 47)) * 0.4 * size * k; cam.rotateZ((Math.sin(t * 23) * 0.6 + Math.sin(t * 3.1)) * 0.017 * k); }
}
