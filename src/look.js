// The controller's right stick: swing the camera round the rig and let it drift back behind as you drive off. Never does anything without a controller.
import { THREE, clamp, lerp, smooth } from './lib.js';

/** How tall things are, so the camera comes in closer rather than sitting inside them. */
const TALL = { house: 5.2, cabin: 3.6, van: 3.1, car: 1.9, hedge: 1.9, scrub: 2.1, tent: 2.1, fence: 1.9 }, PI = Math.PI;
const o = new THREE.Vector3(), at = new THREE.Vector3(), wrap = a => a - Math.round(a / (2 * PI)) * 2 * PI, bend = v => v * (0.35 + 0.65 * Math.abs(v));

/** Is this point in the thick of something, or near enough to spoil the view? */
export function inside(b, x, y, z) { if (b.off) return false; if (b.k === 'tree') return y < 8 * (b.size || 1) && Math.hypot(x - b.x, z - b.z) < (y > 2.6 ? 2.3 : 0.7) * (b.size || 1); if (y > (TALL[b.k] ?? (b.k || b.hx < 1 ? 0 : 3.1))) return false; const c = Math.cos(b.a || 0), s = Math.sin(b.a || 0), dx = x - b.x, dz = z - b.z; return Math.abs(dx * c + dz * s) < b.hx + 0.4 && Math.abs(-dx * s + dz * c) < b.hz + 0.4; }

export class Look {
  constructor() { this.reset(); }
  reset() { this.yaw = this.pitch = this.y = this.p = this.idle = 0; this.zoom = 1; this.rear = false; }
  /** Is the view turned far enough that the country behind shows? */
  get back() { return this.rear || Math.abs(this.y) > 0.5; }
  /** x, y: the stick. rear: R3 held down, for a look straight behind. */
  stick(x, y, rear, dt) {
    if (this.rear && !rear) { this.yaw = this.pitch = this.y = this.p = 0; } this.rear = rear; if (x || y) { this.idle = 0; this.yaw += bend(x) * 3 * dt; this.pitch += bend(y) * 1.7 * dt; } else this.idle += dt;
  }
  /** Ease towards where the stick has pointed it, or home again. away: driving forwards. rest: seconds to leave it alone first. */
  ease(dt, away, rest) {
    if (away && this.idle > rest) { const k = Math.exp(-dt * 2.4); this.yaw = wrap(this.yaw) * k; this.y = this.yaw + wrap(this.y - this.yaw); this.pitch *= k; } const k = 1 - Math.exp(-dt * 18); this.y += (this.yaw - this.y) * k; this.p += (this.pitch - this.p) * k;
  }
  /** Move a camera that's already been put in its usual place. aim: what it was looking at. mid: middle of the rig. solids: boxes on the ground. floor(x, z): lowest it may go. */
  swing(cam, aim, mid, dt, { solids, floor } = {}) {
    const turn = this.rear ? PI : this.y, tip = this.rear ? 0 : this.p, w = this.rear ? 1 : smooth(0, 0.35, Math.max(Math.abs(turn), Math.abs(this.p) * 1.6)); if (w < 0.001) { this.zoom = 1; return; }
    o.copy(cam.position).sub(mid); const R = Math.max(9, o.length()), th = Math.atan2(-o.x, o.z) + turn, e0 = Math.asin(clamp(o.y / o.length(), -1, 1)), el = clamp(e0 + tip, 0.05, 1.5); if (el !== e0 + tip) { this.p = el - e0; this.pitch = clamp(this.pitch, 0.05 - e0, 1.5 - e0); }
    o.set(-Math.sin(th) * Math.cos(el), Math.sin(el), Math.cos(th) * Math.cos(el)); let far = 1;
    if (solids) for (let i = 8; i <= 24; i++) { const d = R * i / 24, x = mid.x + o.x * d, z = mid.z + o.z * d, y = mid.y + o.y * d; if (solids.some(b => inside(b, x, y, z))) { far = (i - 1) / 24; break; } }
    far = Math.max(far, Math.min(1, 7.2 / R)); this.zoom = far < this.zoom ? far : lerp(this.zoom, far, 1 - Math.exp(-dt * 3)); const y0 = cam.position.y; cam.position.copy(mid).addScaledVector(o, R * lerp(1, this.zoom, w)); if (floor) cam.position.y = Math.max(cam.position.y, Math.min(y0, floor(cam.position.x, cam.position.z)));
    cam.up.set(0, 1, 0); cam.lookAt(at.copy(aim).lerp(mid, w));
  }
  /** For the view off the bonnet: turn your head on the spot. */
  head(cam) { const turn = this.rear ? PI : (this.yaw = clamp(this.yaw, -2.9, 2.9), this.y); this.pitch = clamp(this.pitch, -0.5, 0.5); if (!turn && !this.p) return; o.set(0, 0, -1).applyQuaternion(cam.quaternion); const th = Math.atan2(o.x, -o.z) + turn, el = Math.asin(o.y) - clamp(this.p, -0.5, 0.5); cam.lookAt(at.set(Math.sin(th) * Math.cos(el), Math.sin(el), -Math.cos(th) * Math.cos(el)).add(cam.position)); }
}
