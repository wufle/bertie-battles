// Plan of the tourist park at Dongara, traced from a satellite picture and squeezed a little so it's a couple of minutes to drive.
// Metres. The picture is turned so the main road runs straight down z, with the street beyond the sites on the east (+x) and the ocean to the west.
/** A point on the satellite picture, in game metres. */
export const pt = (px, py) => { const dx = px - 1230, dy = py - 610, x = (dx * 0.917 - dy * 0.398) / 7.5, z = (dx * 0.398 + dy * 0.917) / 7.5; return [x > -4 ? x : -4 + (x + 4) * 0.6, z * 0.88]; };

/** Round off the corners of a line of points. */
export function fillet(pts, r, closed = false) {
  const out = [], n = pts.length; pts.forEach((p, i) => {
    if (!closed && (i === 0 || i === n - 1)) return out.push([...p]); const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))) / 2; if (half > 1.5) return out.push([...p]); const t = Math.min(r / Math.tan(half), la / 2, lb / 2), R = t * Math.tan(half), P0 = [p[0] + ua[0] * t, p[1] + ua[1] * t], P1 = [p[0] + ub[0] * t, p[1] + ub[1] * t], m = [ua[0] + ub[0], ua[1] + ub[1]], ml = Math.hypot(...m), C = [p[0] + m[0] / ml * R / Math.sin(half), p[1] + m[1] / ml * R / Math.sin(half)];
    const a0 = Math.atan2(P0[1] - C[1], P0[0] - C[0]); let da = Math.atan2(P1[1] - C[1], P1[0] - C[0]) - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); for (let k = 0; k <= 8; k++) out.push([C[0] + Math.cos(a0 + da * k / 8) * R, C[1] + Math.sin(a0 + da * k / 8) * R]);
  }); if (closed) out.push([...out[0]]); return out;
}
/** A line you can ask for points along. */
export class Track {
  constructor(p) { this.p = p; this.l = [0]; for (let i = 1; i < p.length; i++) this.l.push(this.l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.len = this.l.at(-1); }
  /** [x, z, heading] at distance s, e metres to the right of the way it runs. */
  at(s, e = 0) { s = Math.max(0, Math.min(this.len, s)); let i = 1; while (i < this.l.length - 1 && this.l[i] < s) i++; const a = this.p[i - 1], b = this.p[i], t = (s - this.l[i - 1]) / (this.l[i] - this.l[i - 1] || 1), h = Math.atan2(b[0] - a[0], -(b[1] - a[1])); return [a[0] + (b[0] - a[0]) * t + Math.cos(h) * e, a[1] + (b[1] - a[1]) * t + Math.sin(h) * e, h]; }
  /** Distance along for the nearest bit of track to a point, looking only between lo and hi. */
  near(x, z, lo = 0, hi = this.len) { let best = lo, bd = 1e9; for (let i = 1; i < this.p.length; i++) { if (this.l[i] < lo || this.l[i - 1] > hi) continue; const a = this.p[i - 1], b = this.p[i], L = this.l[i] - this.l[i - 1]; if (!L) continue; const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (L * L))), d = Math.hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t); if (d < bd) { bd = d; best = this.l[i - 1] + t * L; } } return best; }
}

export const END = 50, LOOP = { x0: -42, x1: -20, z0: 22, z1: END }, SITE = { x: 11.2, z: -3 }, WIDE = 6.6;
export const GRAVEL = fillet([[24, -113], [6, -109], [-20, -101], [-24, -84], [-17, -66], [-2, -62.5]], 10);
export const MAIN = fillet([[-13, -64.5], [0, -61.5], [0, END], [-24, END]], 9);
export const RING = fillet([[LOOP.x1, LOOP.z1], [LOOP.x0, LOOP.z1], [LOOP.x0, LOOP.z0], [LOOP.x1, LOOP.z0]], 8, true);
export const EXIT = fillet([[LOOP.x1, 33], [LOOP.x1, END], [-6, END]], 8);
/** The way in: gate, gravel, main road, once around the loop, and back up to the site. */
export const TOUR = new Track(fillet([[16, -111.5], [6, -109], [-20, -101], [-24, -84], [-15, -66], [0, -61], [0, END], [LOOP.x0, END], [LOOP.x0, LOOP.z0], [LOOP.x1, LOOP.z0], [LOOP.x1, END], [0, END], [0, -30]], 9));
/** Where the kids ride: down one side, round the loop and home up the other. */
export const LAP = new Track(fillet([[0, -56], [0, END], [LOOP.x0, END], [LOOP.x0, LOOP.z0], [LOOP.x1, LOOP.z0], [LOOP.x1, END], [0, END], [0, -56]], 6));
export const DUMP = [-24.5, 43.5];
/** Sites either side of the main road: z of the slab, and what's on it. The one marked us is Bertie's. */
export const EAST = [[-50.5, 'van'], [-41, ''], [-31.5, 'camper'], [-22, ''], [-12.5, 'van'], [SITE.z, 'us'], [6.5, ''], [16, 'van'], [25.5, 'camper'], [35, 'van'], [44, 'van']];
export const WEST = [[6, 'camper'], [15.5, 'van'], [25, ''], [34.5, 'van']];
