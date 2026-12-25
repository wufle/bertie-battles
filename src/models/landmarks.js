// Real places between Perth and Kalbarri, simplified. Each one is built with its front facing +z and its base at y = 0.
import { THREE, Builder, box, rbox, cyl, sph, tube, limb, extrude, rng, vmat } from '../lib.js';
import { c, mesh, makeBloke, makeCar, bush } from './props.js';

const done = b => { const g = new THREE.Group(); g.add(mesh(b)); return g; }, PI = Math.PI;
/** Gable roof running along z: w across, l long, h high, sitting at y. */
const gable = (b, w, l, h, y, mat, x = 0, z = 0) => b.add(extrude([[-w / 2, 0], [w / 2, 0], [0, h]], l), mat, { p: [x, y, z - l / 2] });
const LIME = 0xd8c69d, GLASS = () => c(0x27313a, true);

/** King Neptune at Two Rocks: about 10 m of limestone, left behind by the old marine park. */
function neptune() {
  const b = new Builder(), s = c(0xd2bf97), d = c(0xb7a27a), k = c(0x6b5a40), r = rng(5);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; b.add(new THREE.DodecahedronGeometry(1 + r() * 0.8), i % 3 ? d : s, { p: [Math.cos(a) * 3.1, 0.6, Math.sin(a) * 2.6], r: [r() * 3, r() * 3, 0] }); }
  b.add(limb([[0, 0, 0], [0, 2.2, 0], [0, 4.4, 0], [0, 5.6, 0]], [2.9, 2.5, 2.35, 1.0], 18), s).add(limb([[0, 5.4, 0], [0, 6.4, 0.1]], [0.95, 0.85], 14), s).add(sph(1.35, 20, 16), s, { p: [0, 7.4, 0.15], s: [0.9, 1.1, 0.95] });
  for (const e of [-1, 1]) b.add(limb([[e * 1.9, 4.7, 0], [e * 3.0, 3.6, 0.5], [e * 2.7, 2.3, 1.6]], [0.95, 0.75, 0.5], 10), s).add(sph(0.2, 8, 6), k, { p: [e * 0.45, 7.65, 1.32] }).add(rbox(0.6, 0.16, 0.3, 0.07), d, { p: [e * 0.45, 7.92, 1.35], r: [0, 0, e * 0.2] });
  b.add(limb([[0, 7.5, 1.3], [0, 7.2, 1.62], [0, 7.05, 1.4]], [0.14, 0.24, 0.16], 8), s); for (let i = -3; i <= 3; i++) b.add(limb([[i * 0.32, 6.95 + Math.abs(i) * 0.14, 1.05 - Math.abs(i) * 0.14], [i * 0.4, 5.9, 1.55 - Math.abs(i) * 0.1], [i * 0.3, 4.7 + Math.abs(i) * 0.25, 2.1 - Math.abs(i) * 0.12]], [0.34, 0.4, 0.12], 8), i % 2 ? d : s);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI; b.add(new THREE.ConeGeometry(0.28, 1.15, 5), d, { p: [Math.cos(a) * 1.02, 8.95, 0.1 + Math.sin(a) * 1.0] }); } b.add(cyl(1.15, 1.2, 0.5, 16), d, { p: [0, 8.35, 0.1] });
  b.add(cyl(0.13, 0.13, 8.6, 8), d, { p: [3.0, 4.4, 1.8] }).add(box(1.5, 0.18, 0.18), d, { p: [3.0, 8.0, 1.8] }); for (const x of [-0.7, 0, 0.7]) b.add(new THREE.ConeGeometry(0.17, 1.4, 6), d, { p: [3.0 + x, 8.75, 1.8] }); return done(b);
}
/** Guilderton: red brick, 30 m, white lantern. */
function guilderton() {
  const b = new Builder(), br = c(0xa9492f), dk = c(0xa3462d), w = c(0xf2f1ec), n = 14, H = 25.5, R = y => 3.7 - y / H * 1.6; for (let i = 0; i < n; i++) b.add(cyl(R((i + 1) * H / n), R(i * H / n), H / n, 24), i % 2 ? br : dk, { p: [0, (i + 0.5) * H / n, 0] });
  b.add(cyl(2.9, 2.3, 0.7, 24), w, { p: [0, H + 0.3, 0] }).add(cyl(1.35, 1.35, 2.4, 16), c(0xbfd6de, true), { p: [0, H + 1.8, 0] }).add(sph(1.55, 16, 8), w, { p: [0, H + 3.0, 0], s: [1, 0.65, 1] }).add(cyl(0.06, 0.06, 1.4, 6), w, { p: [0, H + 4.4, 0] }).add(box(1.3, 2.4, 0.4), w, { p: [0, 1.2, 3.55] }); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; b.add(cyl(0.04, 0.04, 1.1, 5), w, { p: [Math.cos(a) * 2.75, H + 1.1, Math.sin(a) * 2.75] }); } b.add(new THREE.TorusGeometry(2.75, 0.05, 5, 28), w, { p: [0, H + 1.65, 0], r: [PI / 2, 0, 0] }); for (const y of [7, 13, 19]) b.add(box(0.6, 1.1, 0.4), GLASS(), { p: [0, y, R(y) - 0.08] }); return done(b);
}
/** Lancelin's dunes, with people sliding down them and a four-wheel drive on top. */
function dunes() {
  const b = new Builder(), w = c(0xf6eedb), s = c(0xe9dcc0); for (const [x, z, rx, ry, rz, m] of [[0, -6, 34, 15, 22, w], [-34, -12, 30, 11, 20, s], [32, -14, 28, 12.5, 20, w], [6, -34, 48, 19, 24, s]]) b.add(sph(1, 36, 18), m, { p: [x, -0.6, z], s: [rx, ry, rz] }); const g = done(b); g.children[0].castShadow = false;
  const ute = makeCar('wagon', 0xc7402b); ute.position.set(-3, 14.2, -7); ute.rotation.set(0, 1.2, 0); g.add(ute); const riders = [[-9, 0x2c7fb8, 0], [7, 0xe8842a, 3.1], [15, 0x4aa35a, 5.6]].map(([x, col, o]) => { const m = makeBloke({ shirt: col, seated: false, drink: false }), q = new Builder(); q.add(rbox(0.32, 0.05, 1.5, 0.02), c(0xf5c542)); const B = done(q); m.add(B); m.rotation.y = PI; g.add(m); return { m, x, o }; });
  g.tick = t => { for (const { m, x, o } of riders) { const u = ((t + o) % 7) / 7, z = -6 + 21.4 * (0.12 + u * 0.8), y = 15 * Math.sqrt(Math.max(0, 1 - ((z + 6) / 22) ** 2 - (x / 34) ** 2)) - 0.6; m.position.set(x, y, z); m.rotation.x = -Math.min(0.9, u * 0.9); } }; g.tick(0); return g;
}
/** Cervantes: a cray boat up on its trailer and a wall of pots. */
function crays() {
  const b = new Builder(), w = c(0xf4f4f0, true), bl = c(0x1f5f94, true), wd = c(0xb58a55), o = c(0xf0642a), k = c(0x1c1e21), g2 = c(0x9aa0a4);
  b.add(limb([[-5.6, 2.1, 0], [-3, 1.9, 0], [2, 1.9, 0], [5.0, 2.5, 0], [6.6, 3.1, 0]], [1.35, 1.6, 1.6, 0.95, 0.1], 14), bl).add(box(10.4, 0.5, 3.1), w, { p: [-0.9, 3.1, 0] }).add(box(3.4, 2.1, 2.6), w, { p: [1.0, 4.4, 0] }).add(box(3.44, 0.8, 2.64), GLASS(), { p: [1.05, 4.75, 0] }).add(box(3.9, 0.16, 3), w, { p: [0.9, 5.5, 0] }).add(cyl(0.05, 0.05, 3, 6), g2, { p: [0.6, 7, 0] }).add(box(9, 0.3, 1.6), k, { p: [-0.6, 0.75, 0] }); for (const x of [-3.2, -2.1]) for (const z of [-1.1, 1.1]) b.add(cyl(0.45, 0.45, 0.3, 14), k, { p: [x, 0.45, z], r: [PI / 2, 0, 0] });
  for (let i = 0; i < 18; i++) { const x = -5 + (i % 6) * 1.25, y = 0.4 + Math.floor(i / 6) * 0.72; for (const [px, py, sx, sy] of [[0, -0.3, 1.1, 0.08], [0, 0.3, 1.1, 0.08], [-0.52, 0, 0.08, 0.6], [0.52, 0, 0.08, 0.6], [-0.18, 0, 0.07, 0.6], [0.18, 0, 0.07, 0.6]]) b.add(box(sx, sy, 0.9), wd, { p: [x + px, y + py, 4.2] }); if (i % 4 === 0) b.add(sph(0.24, 10, 8), o, { p: [x, y + 0.1, 4.8] }); } return done(b);
}
/** Jurien Bay: the long jetty. Runs along x, out to sea. */
function jetty(drop = 8) {
  const b = new Builder(), wd = c(0x9b8f7d), pl = c(0x5f564a), L = 84; b.add(box(L, 0.28, 3.2), wd); for (let x = -L / 2; x <= L / 2; x += 6) for (const z of [-1.3, 1.3]) b.add(cyl(0.2, 0.2, drop, 7), pl, { p: [x, -drop / 2, z] }).add(box(0.1, 1.1, 0.1), pl, { p: [x, 0.6, z] }); for (const z of [-1.45, 1.45]) b.add(box(L, 0.1, 0.1), wd, { p: [0, 1.15, z] }); b.add(box(9, 0.28, 7), wd, { p: [-L / 2 - 3, 0, 0] }); const g = done(b); [[-L / 2 - 4, 2.6, 0x2c7fb8], [-L / 2 + 14, 0.9, 0xc9522f], [-8, 0.9, 0x5a8f4a]].forEach(([x, z, s], i) => { const m = makeBloke({ shirt: s, seated: i === 0, hat: 'cap' }); m.position.set(x, 0.14, z); m.rotation.y = PI; g.add(m); }); return g;
}
/** Green Head: Australian sea lions having a lie down. */
function sealions() {
  const g = new THREE.Group(), all = []; [[0, 0, 0.5, 1.15, 0x5f4a38, 0xcdb58c], [3.1, 1.1, -0.6, 0.85, 0x9c958a, 0xe8dcc0], [-3.0, 1.5, 2.2, 0.9, 0xa49b8c, 0xe8dcc0], [1.2, -2.8, 2.9, 0.8, 0x958c7f, 0xe3d6b8]].forEach(([x, z, r, s, top, bel], i) => { const b = new Builder(), T = c(top), B = c(bel);
    b.add(limb([[0, 0.3, 1.7], [0, 0.42, 0.8], [0, 0.55, -0.1], [0, 0.85, -0.8], [0, i ? 0.8 : 1.35, -1.25]], [0.12, 0.38, 0.5, 0.4, 0.24], 14), T).add(limb([[0, 0.2, 0.9], [0, 0.28, 0], [0, 0.6, -0.86]], [0.3, 0.42, 0.33], 10), B); for (const e of [-1, 1]) b.add(limb([[e * 0.35, 0.4, -0.5], [e * 0.75, 0.12, -0.55], [e * 1.05, 0.06, -0.3]], [0.16, 0.13, 0.05], 7), T).add(limb([[e * 0.05, 0.25, 1.6], [e * 0.3, 0.1, 2.0]], [0.1, 0.05], 6), T);
    const h = new THREE.Group(), q = new Builder(); q.add(sph(0.25, 14, 10), T, { s: [0.95, 0.92, 1.15] }).add(sph(0.15, 10, 8), B, { p: [0, -0.06, -0.24] }).add(sph(0.05, 8, 6), c(0x17130f), { p: [0, 0, -0.38] }); for (const e of [-1, 1]) q.add(sph(0.035, 8, 6), c(0x17130f), { p: [e * 0.13, 0.08, -0.2] }).add(sph(0.05, 6, 5), T, { p: [e * 0.23, 0.02, 0.05] }); h.add(mesh(q)); h.position.set(0, i ? 0.88 : 1.5, -1.36); const m = done(b); m.add(h); m.position.set(x, 0, z); m.rotation.y = r; m.scale.setScalar(s * 1.25); g.add(m); all.push([h, i]); });
  g.tick = t => { for (const [h, i] of all) { h.rotation.y = Math.sin(t * 0.6 + i * 2) * 0.6; h.rotation.x = i ? 0 : 0.35 + Math.sin(t * 0.9) * 0.2; } }; return g;
}
/** Dongara: the old steam roller flour mill, limestone and iron. */
function mill() {
  const b = new Builder(), s = c(LIME), q = c(0xc2ad82), ir = c(0x9a9c9a), rs = c(0xa8623f), G = GLASS(); b.add(box(11, 10.5, 15), s, { p: [0, 5.25, 0] }).add(box(8, 5, 9), q, { p: [9.2, 2.5, -2] }); gable(b, 12, 15.8, 3.6, 10.5, ir); gable(b, 8.8, 9.6, 2.2, 5, rs, 9.2, -2);
  for (const y of [2.0, 5.3, 8.5]) for (const x of [-3.4, 0, 3.4]) b.add(box(1.1, 1.6, 0.16), G, { p: [x, y, 7.5] }).add(box(1.5, 0.25, 0.26), q, { p: [x, y - 0.95, 7.52] }); for (const y of [2.0, 5.3, 8.5]) for (const z of [-5, -1.7, 1.7, 5]) for (const e of [-1, 1]) b.add(box(0.16, 1.6, 1.1), G, { p: [e * 5.5, y, z] }); for (const e of [-1, 1]) for (let i = 0; i < 10; i++) b.add(box(0.8, 0.55, 0.8), q, { p: [e * 5.2, 0.5 + i * 1.05, 7.2] }); b.add(box(1.6, 2.6, 0.2), c(0x6d4a2f), { p: [0, 1.3, 7.55] }); return done(b);
}
/** Central Greenough: a little limestone church and its neighbour. */
function greenough() {
  const b = new Builder(), s = c(0xdccba6), q = c(0xbfab83), ir = c(0x8e5a42), G = GLASS(); b.add(box(6.4, 4.4, 12), s, { p: [0, 2.2, 0] }); gable(b, 7.2, 12.6, 3.8, 4.4, ir); b.add(extrude([[-3.2, 0], [3.2, 0], [0, 3.6]], 0.5), s, { p: [0, 4.4, 5.9] }).add(box(3, 3, 2.6), s, { p: [0, 1.5, 7.2] }); gable(b, 3.5, 2.8, 1.8, 3, ir, 0, 7.2);
  b.add(box(1.3, 2.1, 0.12), c(0x5b3d28), { p: [0, 1.05, 8.55] }).add(box(0.8, 1.5, 0.8), s, { p: [0, 8.4, 6.0] }).add(new THREE.ConeGeometry(0.75, 0.9, 4), ir, { p: [0, 9.6, 6.0], r: [0, PI / 4, 0] }).add(box(0.12, 1.1, 0.12), q, { p: [0, 10.5, 6] }).add(box(0.6, 0.12, 0.12), q, { p: [0, 10.6, 6] }); for (const z of [-4, -1, 2]) for (const e of [-1, 1]) b.add(box(0.14, 2, 0.75), G, { p: [e * 3.2, 2.5, z] }).add(box(0.5, 3.4, 0.7), q, { p: [e * 3.3, 1.7, z + 1.5] });
  b.add(box(12, 3, 7), s, { p: [-14, 1.5, -3] }); gable(b, 7.8, 12.6, 2.4, 3, ir, 0, 0); b.add(new THREE.ConeGeometry(8.2, 2.4, 4), ir, { p: [-14, 4.1, -3], r: [0, PI / 4, 0], s: [1.15, 1, 0.75] }); for (const x of [-18, -10]) b.add(box(1.1, 1.3, 0.12), G, { p: [x, 1.7, 0.52] }); b.add(box(1.1, 2.1, 0.12), c(0x5b3d28), { p: [-14, 1.05, 0.52] }); for (let i = 0; i < 9; i++) b.add(box(0.12, 1, 0.12), c(0xe9e4d6), { p: [-20 + i * 1.8, 0.5, 4.5] }); b.add(box(15, 0.1, 0.06), c(0xe9e4d6), { p: [-12.8, 0.85, 4.5] }); return done(b);
}
/** One of the leaning trees, flat out along the ground. */
function leaner() { const g = new THREE.Group(), m = new THREE.Mesh(bush.leaning(), vmat); m.scale.setScalar(2.4); m.castShadow = true; m.rotation.y = PI / 2; g.add(m); const b = new Builder(); for (let i = 0; i < 8; i++) b.add(cyl(0.07, 0.07, 1.1, 6), c(0x8b7a5e), { p: [-5 + i * 1.5, 0.55, 5] }); b.add(box(10.6, 0.1, 0.08), c(0x8b7a5e), { p: [0.2, 0.95, 5] }); g.add(mesh(b)); return g; }
/** St Francis Xavier Cathedral, Geraldton: twin domed towers and a big dome over the crossing. */
function cathedral() {
  const b = new Builder(), s = c(0xd9c9a8), q = c(0xc3b08b), tl = c(0xb0643f), G = GLASS(); b.add(box(11, 9, 28), s, { p: [0, 4.5, -4] }); gable(b, 11.8, 28.4, 3.4, 9, tl, 0, -4); b.add(box(24, 8, 9), s, { p: [0, 4, -9] }).add(cyl(5.6, 5.6, 5.4, 8), s, { p: [0, 12.6, -9] }).add(sph(5.7, 24, 14), tl, { p: [0, 15.2, -9], s: [1, 0.95, 1] }).add(cyl(0.9, 0.9, 2, 10), s, { p: [0, 21.2, -9] }).add(sph(1, 12, 8), tl, { p: [0, 22.2, -9] });
  for (const e of [-1, 1]) { b.add(box(5, 17, 5), s, { p: [e * 6.6, 8.5, 10.5] }).add(box(5.5, 0.5, 5.5), q, { p: [e * 6.6, 11.6, 10.5] }).add(box(5.5, 0.5, 5.5), q, { p: [e * 6.6, 17, 10.5] }).add(cyl(2.0, 2.0, 2.4, 12), s, { p: [e * 6.6, 18.4, 10.5] }).add(sph(2.1, 16, 10), s, { p: [e * 6.6, 19.6, 10.5], s: [1, 1.05, 1] }).add(box(0.14, 1.6, 0.14), q, { p: [e * 6.6, 22.3, 10.5] }).add(box(0.8, 0.14, 0.14), q, { p: [e * 6.6, 22.5, 10.5] }); for (const x of [-1.1, 1.1]) b.add(box(1.0, 2.8, 0.2), G, { p: [e * 6.6 + x, 14.2, 13] }).add(cyl(0.5, 0.5, 0.2, 14), G, { p: [e * 6.6 + x, 15.6, 13], r: [PI / 2, 0, 0] }); b.add(box(0.9, 2, 0.2), G, { p: [e * 6.6, 7, 13] }); }
  b.add(box(8.2, 11, 1.4), s, { p: [0, 5.5, 10.6] }).add(cyl(1.5, 1.5, 0.3, 20), G, { p: [0, 7.6, 11.3], r: [PI / 2, 0, 0] }).add(box(2.6, 3.4, 0.3), c(0x4a3020), { p: [0, 1.7, 11.3] }).add(cyl(1.3, 1.3, 0.3, 18), c(0x4a3020), { p: [0, 3.4, 11.3], r: [PI / 2, 0, 0] }); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) b.add(box(0.2, 2.6, 1), G, { p: [e * 5.5, 5, 6 - i * 2.4] }); return done(b);
}
/** The grain silos at the port of Geraldton. */
function silos() { const b = new Builder(), w = c(0xdedcd2), q = c(0xc3c2ba), k = c(0x6f7678); for (let i = 0; i < 7; i++) for (const z of [0, -7.6]) b.add(cyl(3.8, 3.8, 25, 20), i % 2 ? w : q, { p: [-22.8 + i * 7.6, 12.5, z] }); b.add(box(56, 3.4, 6), w, { p: [0, 26.7, -3.8] }).add(box(8, 37, 9), q, { p: [31.5, 18.5, -3.8] }).add(box(3, 1.4, 1.4), k, { p: [31.5, 30, 1] }).add(box(46, 1.2, 1.4), k, { p: [58, 27, -3.8], r: [0, 0, -0.28] }); for (const x of [45, 62, 77]) b.add(box(0.7, 30 - (x - 36) * 0.28, 0.7), k, { p: [x, 15 - (x - 36) * 0.14, -3.8] }); return done(b); }
/** HMAS Sydney II memorial on Mount Scott: a dome of 645 gulls, the steel stele, the granite wall and the waiting woman. */
function sydney() {
  const b = new Builder(), st = c(0xb9c0c5, true), w = c(0xe6e2d8), gr = c(0x2a2c30, true), br = c(0x5a4a3a, true), gs = c(0x8f9a5c); b.add(sph(1, 36, 12), gs, { p: [0, -3.4, -2], s: [24, 7, 19] }).add(cyl(9, 9.4, 0.5, 32), w, { p: [0, 3.55, 0] }); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; b.add(cyl(0.22, 0.28, 4.6, 10), w, { p: [Math.cos(a) * 4.6, 5.9, Math.sin(a) * 4.6] }); } b.add(new THREE.TorusGeometry(4.7, 0.16, 6, 36), st, { p: [0, 8.2, 0], r: [PI / 2, 0, 0] });
  for (let i = -5; i <= 5; i++) b.add(box(2, 2.2, 0.35), gr, { p: [Math.sin(i * 0.22) * 9.2, 4.8, -Math.cos(i * 0.22) * 9.2], r: [0, -i * 0.22, 0] }); b.add(extrude([[-0.9, 0], [0.9, 0], [0.45, 13], [-0.1, 17]], 0.3), st, { p: [11, 3, 0], r: [0, 0.5, 0] }); b.add(limb([[-8, 3.8, 4.6], [-8, 4.8, 4.6], [-8, 5.5, 4.6]], [0.38, 0.2, 0.17], 10), br).add(sph(0.16, 10, 8), br, { p: [-8, 5.78, 4.6] }).add(limb([[-7.85, 5.4, 4.6], [-7.6, 5.7, 4.75], [-7.88, 5.88, 4.78]], [0.06, 0.05, 0.05], 6), br); const g = done(b);
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.14, 0.52, 0.16, 0.02, 0, 0, 0.12, -0.52, 0.16, 0.02, 0, 0, -0.14], 3)); wing.computeVertexNormals(); const n = 645, im = new THREE.InstancedMesh(wing, new THREE.MeshStandardMaterial({ color: 0xe8edf0, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide, emissive: 0x7c868c, emissiveIntensity: 0.4 }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const y = (i + 0.5) / n, a = i * 2.39996, r = Math.sqrt(1 - y * y); o.position.set(Math.cos(a) * r * 4.75, 8.2 + y * 4.6, Math.sin(a) * r * 4.75); o.lookAt(0, 8.2, 0); o.rotateX(PI / 2); o.rotateY(i); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.computeBoundingSphere(); g.add(im); return g;
}
/** Northampton's church, Our Lady in Ara Coeli: sandstone with red stripes, a round tower and a green tiled roof. */
function araCoeli() {
  const b = new Builder(), s = c(0xd6b98a), rd = c(0xa3543a), gn = c(0x5f7f5c), G = GLASS(); for (let i = 0; i < 10; i++) { const m = i % 3 === 2 ? rd : s, h = 0.8; b.add(box(9, h, 22), m, { p: [0, 0.4 + i * h, -3] }).add(box(17, h, 6), m, { p: [0, 0.4 + i * h, -8] }); } gable(b, 10, 22.6, 4.6, 8, gn, 0, -3); b.add(extrude([[-3.4, 0], [3.4, 0], [0, 3.6]], 18), gn, { p: [-9, 8, -8], r: [0, PI / 2, 0] }).add(extrude([[-4.5, 0], [4.5, 0], [0, 4.2]], 0.5), s, { p: [0, 8, 7.8] });
  for (let i = 0; i < 16; i++) b.add(cyl(2.3, 2.3, 0.85, 20), i % 3 === 2 ? rd : s, { p: [6.2, 0.43 + i * 0.85, 7] }); b.add(new THREE.ConeGeometry(2.8, 4.6, 20), gn, { p: [6.2, 15.9, 7] }).add(box(0.14, 1.5, 0.14), rd, { p: [6.2, 18.8, 7] }).add(box(0.8, 0.14, 0.14), rd, { p: [6.2, 19, 7] }); for (const a of [-0.5, 0.3, 1.1]) b.add(box(0.6, 1.8, 0.3), G, { p: [6.2 + Math.sin(a) * 2.25, 11.2, 7 + Math.cos(a) * 2.25], r: [0, a, 0] });
  b.add(cyl(1.3, 1.3, 0.2, 18), G, { p: [0, 6.2, 8.05], r: [PI / 2, 0, 0] }).add(box(2, 2.8, 0.3), c(0x4a3020), { p: [0, 1.4, 8.1] }); for (const z of [-1, 2, 5]) for (const e of [-1, 1]) b.add(box(0.2, 2.2, 0.8), G, { p: [e * 4.5, 4.4, z] }); return done(b);
}
/** Northampton's painted fibreglass sheep, no two alike. A little over life size, or you'd miss them at 100. */
function sheep(i = 0) {
  const [body, spot, face] = [[0xf06a8a, 0xffe06a, 0x3a2a4a], [0x3aa0c8, 0xf4f4ee, 0x18324a], [0xf5c542, 0x3b7a3f, 0x5a3a1a], [0x7a55b0, 0xf39a3a, 0x241a34], [0x57a85a, 0xe84a3a, 0x1d3320], [0xf4f1e6, 0x2b5fb0, 0x22252a]][i % 6], b = new Builder(), B = c(body, true), S = c(spot, true), F = c(face, true), r = rng(i + 4); b.add(sph(0.62, 18, 12), B, { p: [0, 1.0, 0], s: [0.8, 0.82, 1.2] }); for (let j = 0; j < 26; j++) { const a = r() * 6.28, y = r() * 1.7 - 0.7, q = Math.sqrt(Math.max(0.05, 1 - y * y)); b.add(sph(0.12 + r() * 0.05, 8, 6), j % 2 ? S : B, { p: [Math.cos(a) * q * 0.47, 1.0 + y * 0.47, Math.sin(a) * q * 0.7] }); }
  b.add(limb([[0, 1.3, -0.62], [0, 1.45, -0.86], [0, 1.25, -1.15]], [0.2, 0.2, 0.12], 10), F).add(sph(0.2, 10, 8), S, { p: [0, 1.62, -0.78] }); for (const e of [-1, 1]) { b.add(limb([[e * 0.16, 1.48, -0.82], [e * 0.42, 1.4, -0.8]], [0.08, 0.04], 6), F).add(sph(0.035, 6, 5), c(0xffffff), { p: [e * 0.13, 1.44, -1.0] }); for (const z of [-0.42, 0.42]) b.add(cyl(0.085, 0.07, 0.62, 8), F, { p: [e * 0.28, 0.34, z] }); } b.add(box(1.5, 0.12, 2.1), c(0xb9b5aa), { p: [0, 0.03, 0] }); const g = done(b); g.scale.setScalar(1.35); return g;
}
/** Lynton: what's left of the 1850s convict hiring depot. */
function lynton() {
  const b = new Builder(), s = c(0xd2bf95), q = c(0xb8a479), r = rng(9), wall = (x, z, l, h, ry) => { const n = Math.round(l / 1.1); for (let i = 0; i < n; i++) { const gap = i % 4 === 2, H = h * (0.55 + r() * 0.5), u = (i + 0.5 - n / 2) * 1.1, p = [x + Math.cos(ry) * u, 0, z - Math.sin(ry) * u]; if (gap) b.add(box(1.12, 1, 0.55), s, { p: [p[0], 0.5, p[2]], r: [0, ry, 0] }).add(box(1.12, H * 0.3, 0.55), q, { p: [p[0], 2.6 + H * 0.15, p[2]], r: [0, ry, 0] }); else b.add(box(1.12, H, 0.55), i % 2 ? s : q, { p: [p[0], H / 2, p[2]], r: [0, ry, 0] }); } };
  wall(0, 4, 18, 4, 0); wall(0, -4, 18, 4.4, 0); wall(-9, 0, 8, 5, PI / 2); wall(9, 0, 8, 3.4, PI / 2); wall(1.5, 0, 8, 3.6, PI / 2); wall(-20, -2, 9, 3.2, 0); wall(-24.5, -6, 8, 3, PI / 2); b.add(extrude([[-4, 0], [4, 0], [0, 2.8]], 0.55), s, { p: [-9.3, 4.2, 0], r: [0, PI / 2, 0] }); for (let i = 0; i < 24; i++) b.add(rbox(0.5 + r() * 0.5, 0.4, 0.5, 0.08, 1), i % 2 ? s : q, { p: [(r() - 0.5) * 30 - 4, 0.15, (r() - 0.5) * 16 + 2], r: [0, r() * 3, 0] }); return done(b);
}
/** A sea stack or headland in Kalbarri's red and white layers. pts: [radius, y] from the bottom. */
const BAND = [0xa8452b, 0xc4623c, 0xe3c39a, 0xb5512f, 0x8f3a26, 0xd9a273];
function layers(b, x, z, w, l, y0, y1, seed) { const r = rng(seed); let y = y0, i = 0, k = 1.12; while (y < y1) { const h = 1.1 + r() * 1.5; b.add(cyl(1, 1.03, h, 9), c(BAND[i++ % 6]), { p: [x + (r() - 0.5) * 0.7, y + h / 2, z + (r() - 0.5) * 0.7], s: [w * k, 1, l * k], r: [0, 0.3 + r() * 0.15, 0] }); y += h; k = 1.0 + (r() - 0.5) * 0.14 - (y - y0) / (y1 - y0) * 0.12; } return y; }
function islandRock() { const b = new Builder(); layers(b, 0, 0, 7.5, 9, -3, 25, 3); b.add(cyl(11, 12, 0.4, 20), c(0xf2f5f3), { p: [0, 0.1, 0] }); return done(b); }
function naturalBridge() { const b = new Builder(); layers(b, 0, 0, 7, 8, -3, 21, 8); layers(b, 22, 0, 10, 9, -3, 21, 9); const r = rng(6); for (let i = 0; i < 4; i++) b.add(rbox(28 - i * 1.5, 1.7, 9 + r() * 2, 0.3, 1), c(BAND[(i + 1) % 6]), { p: [10, 15.5 + i * 1.7, 0] }); b.add(cyl(9, 10, 0.4, 18), c(0xf2f5f3), { p: [0, 0.1, 0] }); return done(b); }
function redBluff() { const b = new Builder(); layers(b, 0, 0, 24, 30, -3, 26, 21); layers(b, -20, 14, 15, 17, -3, 15, 22); layers(b, 18, -26, 20, 20, -3, 20, 23); return done(b); }

/**
 * Where they go. km: real distance from Perth, roughly. d: metres right of the road (negative is the ocean side). r: cleared ground around it.
 * sea: stands in the water. yaw: which way the front turns. sign: gets a brown tourist sign first. say: the caption as you go past.
 */
export const LANDMARKS = [
  { km: 62, d: -34, r: 9, yaw: 0.75, make: neptune, name: 'King Neptune', sign: 'KING NEPTUNE\nTWO ROCKS', say: 'Two Rocks. Ten metres tall, and out of work since the marine park shut.' },
  { km: 88, d: -46, r: 9, yaw: 0.8, make: guilderton, name: 'Guilderton Lighthouse', sign: 'LIGHTHOUSE\nGUILDERTON', say: 'Red brick, 30 metres, at the mouth of the Moore River.' },
  { km: 122, d: 74, r: 46, yaw: -0.95, make: dunes, name: 'Lancelin dunes', sign: 'SAND DUNES\nLANCELIN', say: 'Hire a board. You\'ll be finding sand until Easter.' },
  { km: 197, d: 24, r: 10, yaw: -0.75, make: crays, name: 'Cervantes', sign: 'CERVANTES\nCRAYFISH', say: 'Cray boats and pots. Lunch, if the budget allows.' },
  { km: 239, d: -98, r: 0, yaw: 0, sea: 1, make: jetty, deck: 1, name: 'Jurien Bay Jetty', say: 'Good for squid, and for being pushed off.' },
  { km: 267, d: -15, r: 7, yaw: 0.6, make: sealions, name: 'Green Head', sign: 'SEA LIONS\nGREEN HEAD', say: 'Australian sea lions. Professional nappers.' },
  { km: 346, d: 32, r: 15, yaw: -0.8, make: mill, name: 'Dongara Flour Mill', sign: 'OLD FLOUR MILL\nDONGARA', say: 'The Royal Steam Roller Flour Mill, from the 1890s.' },
  { km: 396, d: 34, r: 24, yaw: -0.8, make: greenough, name: 'Central Greenough', sign: 'HISTORIC VILLAGE\nGREENOUGH', say: 'Stone cottages and churches from the 1860s.' },
  { km: 403, d: -17, r: 9, yaw: 0, make: leaner, name: 'The leaning trees', sign: 'LEANING TREES', say: 'River gums bent flat by the salt wind. Not a drinking problem.' },
  { km: 427, d: 40, r: 22, yaw: -0.8, make: cathedral, name: 'St Francis Xavier Cathedral', say: 'Geraldton. Designed by priest and architect John Hawes.' },
  { km: 432, d: -72, r: 0, yaw: 1.1, make: silos, pad: 26, name: 'Port of Geraldton', say: 'Grain silos. That\'s a lot of toast.' },
  { km: 446, d: 46, r: 26, yaw: -0.7, make: sydney, name: 'HMAS Sydney II Memorial', sign: 'HMAS SYDNEY II\nMEMORIAL', say: '645 silver gulls, one for each of the crew lost in 1941.' },
  { km: 474.5, d: 34, r: 17, yaw: -0.8, make: araCoeli, name: 'Our Lady in Ara Coeli', say: 'Northampton. Another John Hawes church, in striped sandstone.' },
  ...[[473.6, -9.5], [476.4, 9.5], [475.8, -10.5], [479, 10], [490, 9.5], [491.5, -9.5]].map(([km, d], i) => ({ km, d, r: 2.5, yaw: d < 0 ? 1.9 + i * 0.2 : -1.9 - i * 0.2, make: () => sheep(i), ...(i === 1 ? { name: 'The painted sheep', say: 'Northampton has a flock of them. They don\'t move. The roos will.' } : {}) })),
  { km: 516.5, d: 30, r: 26, yaw: -0.6, make: lynton, name: 'Lynton Convict Depot', sign: 'CONVICT DEPOT\nLYNTON', say: 'Ruins from the 1850s. No one was taking selfies at the lake then.' },
  { km: 566, d: -104, r: 0, yaw: 0.9, sea: 1, make: naturalBridge, name: 'Natural Bridge', sign: 'NATURAL BRIDGE\nISLAND ROCK', say: 'The Kalbarri cliffs. The sea did this without a permit.' },
  { km: 568.5, d: -98, r: 0, yaw: 0.4, sea: 1, make: islandRock, name: 'Island Rock', say: 'It used to be part of the cliff. Then it wanted space.' },
  { km: 579, d: -118, r: 0, yaw: 0.6, sea: 1, make: redBluff, name: 'Red Bluff', sign: 'RED BLUFF\nLOOKOUT', say: 'Layered red sandstone. Nearly there.' },
];
