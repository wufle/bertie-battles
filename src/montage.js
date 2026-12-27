// While Ewald's telling a yarn, the camera goes for a look around the park: one shot for each line.
import { THREE, clamp } from './lib.js';
import { PILLOW, LOOP } from './tourist.js';
import { inside } from './look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), eye = V(0, 0, 0), aim = V(0, 0, 0);
const TURN = 0.13; // whatever we're looking at sits a bit left of the middle, clear of the words

export class Montage {
  constructor(park) { this.D = park; this.on = false; this.deck = []; this.focus = V(0, 0, 0); }
  /** The shot on screen is the one from the driver's seat. */
  get seat() { return this.on && this.shot?.seat; }
  start() { this.on = true; this.n = -1; this.shot = null; document.body.classList.add('montage'); }
  stop() { if (!this.on) return; this.on = false; if (this.shot?.seat) this.D.G.cab.yaw = 0; this.shot = null; this.D.pp = null; document.body.classList.remove('montage'); }
  /** On to the next one. last: back to Ewald for the finish. */
  next(last) {
    this.n++; if (this.shot?.seat) this.D.G.cab.yaw = 0; this.u = 0; const D = this.D;
    this.shot = this.n === 0 ? { name: 'seat', seat: true } : last ? this.ewald() : (this.n === 1 && this.make('pillow')) || this.draw() || this.make('sky'); this.D.pp = null;
  }
  /** Every other shot gets a turn before any comes round again. One that can't be had just now is left for later. */
  draw() {
    if (this.deck.length < 2) this.deck.push(...['bikes', 'vicki', 'happy', 'dog', 'crew', 'camp', 'sky', 'cassette', 'bertie'].filter(k => !this.deck.includes(k)).sort(() => Math.random() - 0.5));
    for (let i = 0; i < this.deck.length; i++) { const s = this.make(this.deck[i]); if (s) { this.deck.splice(i, 1); return s; } } return null;
  }
  make(name) { const s = this[name](); if (s) s.name = name; return s; }

  /** Is there a clear view from one point to another? */
  clear(a, b) {
    const D = this.D, near = D.obs.filter(o => !o.off && Math.hypot(o.x - b.x, o.z - b.z) < a.distanceTo(b) + 9); for (let i = 0; i <= 10; i++) { const k = i / 10 * 0.86, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k; if ((y < 2.6 && D.gap(x, z) < 0.4) || near.some(o => inside(o, x, y, z))) return false; } return true;
  }
  /** Circle slowly round something. at(): where it is now. from: the side to look from, if there's a clear view. */
  round(at, dist, high, look, from = Math.random() * 6.28) {
    const p = at(), t = V(p[0], look, p[1]), put = a => V(t.x + Math.sin(a) * dist, high, t.z - Math.cos(a) * dist), dir = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < 16; i++) { const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4; if ([0, 0.2, 0.42].every(k => this.clear(put(a + k * dir), t))) return { place: u => { const q = at(); t.set(q[0], look, q[1]); return [put(a + Math.min(u, 6) * 0.07 * dir), t]; } }; } return null;
  }
  pillow() { return { place: u => { const a = 0.83 + u * 0.09, y = 3.1 + u * 0.12; return [V(PILLOW[0] + Math.sin(a) * 8.4, y, PILLOW[1] + Math.cos(a) * 8.4), V(PILLOW[0], 2, PILLOW[1] + 0.6)]; } }; }
  /** Rolling along in front of one of the kids. */
  bikes() {
    const D = this.D, q = D.riders.filter(q => q.mode === 'ride' && q.v > 2 && D.gap(q.x, q.z) > 13).sort((a, b) => D.gap(b.x, b.z) - D.gap(a.x, a.z))[0]; if (!q) return null; let h = q.h, side = 1.3;
    return { place: (u, dt) => { h += wrap(q.h - h) * Math.min(1, dt * 2.5); const x = q.x + Math.sin(h) * 4 + Math.cos(h) * side, z = q.z - Math.cos(h) * 4 + Math.sin(h) * side; return [V(x, 1.25 + (D.gap(x, z) < 2.5 ? 2 : 0), z), V(q.x, 0.95, q.z)]; } };
  }
  vicki() { const q = this.D.vk, g = this.D.vicki; return this.round(() => [q.x, q.z], 3.7, 1.75, 1.2, -g.rotation.y); }
  happy() { const D = this.D; return this.round(() => [D.hx, D.hz], 6, 2.3, 0.8); }
  dog() { const d = this.D.dg; return this.round(() => [d.x, d.z], 3.2, 0.85, 0.4); }
  crew() { const D = this.D, w = D.walkers.slice(1).filter(w => w.b.visible && D.gap(w.b.position.x, w.b.position.z) > 5)[0]; return w ? this.round(() => [w.b.position.x, w.b.position.z], 4.2, 1.7, 1.15, -w.b.rotation.y) : null; }
  /** The tents and camper trailers in the middle of the loop. */
  camp() { const x = (LOOP.x0 + LOOP.x1) / 2, z = (LOOP.z0 + 50) / 2; return { place: u => { const a = 0.4 + u * 0.08; return [V(x + Math.sin(a) * 17, 6.5 - u * 0.25, z + Math.cos(a) * 17), V(x, 1, z)]; } }; }
  /** Up over the Shark and Bertie till you can see the whole park. */
  sky() { const r = this.D.r, B = this.D.B[1]; return { place: u => { const k = smooth(u / 5.5), a = 0.7 + u * 0.05; return [V(r.x + Math.sin(a) * (9 + k * 26), 7 + k * 27, r.z + Math.cos(a) * (9 + k * 26)), V((r.x + B.x) / 2 - k * 10, 0, (r.z + B.z) / 2 - k * 18)]; } }; }
  /** The star of the show, waiting its turn at the dump point. */
  cassette() { const k = this.D.ewald.k; return k.visible ? this.round(() => [k.position.x, k.position.z], 2.1, 0.75, 0.4) : null; }
  /** Along the side of Bertie. */
  bertie() {
    const B = this.D.B[1], s = Math.sin(B.a), c = Math.cos(B.a), at = (f, e, y) => V(B.x + s * f + c * e, y, B.z - c * f + s * e);
    for (const e of [1, -1]) if ([-3, 0, 2.5].every(f => this.D.obs.every(o => o.off || !inside(o, at(f, e * 5, 1.3).x, 1.3, at(f, e * 5, 1.3).z)))) return { place: u => { const f = -3 + u * 0.9; return [at(f, e * 5.6, 1.6 + u * 0.05), at(f * 0.45, 0, 2.3)]; } }; return null;
  }
  /** Ewald from over the bonnet, turning round to share the good bit. */
  ewald() { const b = this.D.ewald.b, p = b.position, h = this.D.r.th, a = h - 0.3, was = b.rotation.y; return { name: 'ewald', place: u => { const d = 3.3 - Math.min(u, 5) * 0.12; b.rotation.y = was + wrap(-a - was) * 0.75 * smooth(u / 0.8); return [V(p.x + Math.sin(a) * d, 1.8, p.z - Math.cos(a) * d), V(p.x, 1.45, p.z)]; } }; }

  /** Puts the camera where this shot wants it. */
  frame(cam, dt) {
    const D = this.D, r = D.r; this.u += dt; for (const m of [D.pin, ...D.chev, ...D.jobs.flatMap(j => [j.pin, j.bay])]) m.visible = false; D.pp = null;
    if (this.shot.seat) { // eyes front, then round to the window
      const cab = D.G.cab, p = D.ewald.b.position; D.G.shark.localToWorld(eye.set(0.3, 0, 0)); const to = wrap(Math.atan2(p.x - eye.x, -(p.z - eye.z)) - r.th); cab.yaw = (to + 0.3) * smooth((this.u - 0.35) / 1.5); cab.tilt = 0; cab.sit(cam, D.st, false, dt); this.focus.set(p.x, 0, p.z); return;
    }
    D.G.cab.stand(cam, 50, 0.5); const [a, b] = this.shot.place(this.u, dt); cam.position.copy(a); cam.up.set(0, 1, 0); cam.lookAt(aim.copy(b)); cam.rotateY(-TURN); this.focus.copy(b).setY(0);
  }
}
