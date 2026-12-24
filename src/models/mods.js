// Bolt-on upgrades. Each entry builds a group that hangs off the Shark or Bertie and can be shown or hidden.
import { THREE, Builder, rbox, box, cyl, sph, tube, lerp, std, tex, M } from '../lib.js';
import { SHARK } from './shark.js';
import { BERTIE } from './bertie.js';

const Z = s => s - SHARK.len / 2, steel = () => std(0x1c1e21, 0.42, 0.45);

const BUILD = {
  sportsbar(b) { // tubular bar over the tub with louvred side fins
    const k = std(0x141618, 0.8), hoop = [[-0.72, 1.39, 4.50], [-0.715, 1.52, 4.30], [-0.69, 1.74, 3.90], [-0.62, 1.815, 3.76], [-0.45, 1.835, 3.72], [0.45, 1.835, 3.72], [0.62, 1.815, 3.76], [0.69, 1.74, 3.90], [0.715, 1.52, 4.30], [0.72, 1.39, 4.50]].map(([x, y, s]) => [x, y, Z(s)]);
    b.add(tube(hoop, 0.036, 90, 10), k); b.both(tube([[0.72, 1.38, Z(4.10)], [0.70, 1.60, Z(3.92)], [0.67, 1.77, Z(3.82)]], 0.032, 20, 10), k);
    for (let i = 0; i < 6; i++) { const y = 1.43 + i * 0.05, z0 = lerp(4.08, 3.90, i / 5), z1 = lerp(4.42, 4.0, i / 5); b.both(rbox(0.022, 0.022, z1 - z0, 0.006), k, { p: [lerp(0.718, 0.70, i / 5), y, Z((z0 + z1) / 2)] }); }
    b.both(rbox(0.12, 0.03, 0.62, 0.012), k, { p: [0.72, 1.395, Z(4.28)] }); b.add(rbox(0.34, 0.012, 0.012, 0.004), M.tail, { p: [0, 1.812, Z(3.752)] });
  },
  bullbar(b) {
    const k = steel(), z = Z(-0.13), c = Z(-0.02);
    b.add(rbox(1.30, 0.17, 0.10, 0.03, 3), k, { p: [0, 0.68, z + 0.02] }); b.both(rbox(0.34, 0.15, 0.09, 0.03, 3), k, { p: [0.78, 0.68, z + 0.085], r: [0, -0.42, 0] });
    b.add(tube([[-0.47, 0.72, z], [-0.45, 1.12, z], [-0.36, 1.235, z], [0.36, 1.235, z], [0.45, 1.12, z], [0.47, 0.72, z]], 0.034, 60, 10), k);
    b.both(tube([[0.455, 1.08, z], [0.74, 1.07, z + 0.03], [0.885, 0.98, z + 0.13], [0.90, 0.72, z + 0.16]], 0.027, 30, 9), k);
    b.add(tube([[-0.46, 0.94, z], [0.46, 0.94, z]], 0.022, 2, 8), k); b.both(box(0.022, 0.50, 0.06), k, { p: [0.21, 0.97, z + 0.005] }); b.both(box(0.07, 0.10, 0.22), k, { p: [0.42, 0.62, c] });
    for (const e of [-1, 1]) b.add(cyl(0.095, 0.08, 0.07, 22), M.black, { r: [Math.PI / 2, 0, 0], p: [e * 0.325, 1.09, z - 0.045] }).add(cyl(0.083, 0.083, 0.012, 22), M.lamp, { r: [Math.PI / 2, 0, 0], p: [e * 0.325, 1.09, z - 0.083] });
    b.add(cyl(0.011, 0.018, 0.10, 8), M.black, { p: [-0.42, 1.30, z] }).add(tube([[-0.42, 1.34, z], [-0.42, 1.8, z + 0.02], [-0.42, 2.25, z + 0.09]], 0.007, 10, 5), M.white); // UHF aerial
    b.add(box(0.36, 0.11, 0.012), M.white, { p: [0, 0.68, z - 0.036] });
  },
  lightbar(b) {
    const k = steel(), z = Z(2.16); b.add(rbox(1.22, 0.085, 0.09, 0.02), k, { p: [0, 1.965, z] }); b.both(box(0.03, 0.10, 0.06), k, { p: [0.62, 1.925, z] });
    for (let i = 0; i < 12; i++) b.add(rbox(0.088, 0.062, 0.012, 0.012), i % 2 ? M.lens : M.lamp, { p: [(i - 5.5) * 0.098, 1.965, z - 0.046] });
  },
  snorkel(b) {
    const k = std(0x1d1f22, 0.7), P = [[0.945, 1.16, 0.98], [0.985, 1.25, 1.12], [0.985, 1.36, 1.34], [0.93, 1.55, 1.62], [0.85, 1.80, 1.93], [0.835, 1.97, 2.0]].map(([x, y, s]) => [x, y, Z(s)]);
    b.add(tube(P, 0.044, 40, 10), k).add(rbox(0.05, 0.13, 0.30, 0.02), k, { p: [0.955, 1.17, Z(0.98)] }).add(rbox(0.13, 0.17, 0.11, 0.035, 3), k, { p: [0.835, 2.04, Z(1.985)] });
    for (let i = 0; i < 5; i++) b.add(box(0.10, 0.008, 0.01), M.galv, { p: [0.835, 1.99 + i * 0.024, Z(1.928)] });
  },
  tyres(b, wheel) { // chunky lugs and white lettering over the standard tyre; built once per wheel
    const r = SHARK.r; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, q = a + Math.PI / 26; for (const [x, w, t] of [[-0.105, 0.075, a], [0.105, 0.075, q], [-0.03, 0.05, q], [0.03, 0.05, a]]) b.add(box(w, 0.034, 0.058), M.rubber, { p: [x, Math.cos(t) * (r + 0.004), Math.sin(t) * (r + 0.004)], r: [t, 0, 0] }); }
    const t = tex(512, 512, (c, w) => { c.clearRect(0, 0, w, w); c.translate(w / 2, w / 2); c.fillStyle = '#f2efe6'; c.font = '700 50px "Barlow Condensed"'; c.textAlign = 'center'; for (const [word, off] of [['MUD MUNCHER', 0], ['MUD MUNCHER', Math.PI]]) [...word].forEach((ch, i) => { c.save(); c.rotate(off + (i - 5) * 0.145); c.fillText(ch, 0, -192); c.restore(); }); });
    b.add(new THREE.RingGeometry(0.27, 0.385, 48), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8 }), { r: [0, Math.PI / 2, 0], p: [0.142, 0, 0] });
  },
  sway(b) {
    const o = std(0xe0a11c, 0.45, 0.3); b.both(tube([[0.10, 0.42, 0.10], [0.17, 0.385, 0.22], [0.42, 0.375, 0.86]], 0.02, 20, 8), o); b.both(box(0.05, 0.20, 0.07), M.galv, { p: [0.42, 0.46, 0.86] });
    b.add(rbox(0.26, 0.10, 0.12, 0.02), o, { p: [0, 0.41, 0.09] }); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(0.014, 0.004, 5, 8), M.galv, { r: [0, i % 2 ? 1.57 : 0, 0], p: [e * 0.45, 0.40 + i * 0.022, 0.86] });
  },
  stoneguard(b) {
    const z = 0.82, k = steel(); b.add(tube([[-0.86, 0.52, z + 0.1], [-0.86, 1.10, z + 0.1], [0, 1.10, z - 0.02], [0.86, 1.10, z + 0.1], [0.86, 0.52, z + 0.1]], 0.02, 50, 8, false, true), k);
    const zx = x => z - 0.02 + 0.12 * Math.abs(x) / 0.86; for (let i = -14; i <= 14; i++) b.add(box(0.007, 0.58, 0.007), M.galv, { p: [i * 0.06, 0.81, zx(i * 0.06)] });
    for (let j = 0; j < 9; j++) b.add(tube([[-0.86, 0.55 + j * 0.063, zx(0.86)], [0, 0.55 + j * 0.063, zx(0)], [0.86, 0.55 + j * 0.063, zx(0.86)]], 0.0038, 4, 4, false, true), M.galv);
    b.both(box(0.04, 0.05, 0.34), k, { p: [0.40, 0.51, z + 0.1] });
  },
  solar(b) { // sits on the pop-top lid
    const cell = new THREE.MeshPhysicalMaterial({ roughness: 0.18, metalness: 0.35, clearcoat: 1, map: tex(256, 256, (c, w) => { c.fillStyle = '#10204a'; c.fillRect(0, 0, w, w); c.strokeStyle = '#8fa3c7'; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.strokeRect(i * 64, -4, 64, 264); c.strokeRect(-4, i * 64, 264, 64); } }) });
    for (const [x, z, w, d] of [[-0.46, 0.95, 0.80, 1.5], [0, -1.55, 1.6, 0.72]]) { b.add(rbox(w + 0.05, 0.035, d + 0.05, 0.01), M.alloy, { p: [x, 0.135, z] }); b.add(new THREE.PlaneGeometry(w, d), cell, { r: [-Math.PI / 2, 0, 0], p: [x, 0.155, z] }); }
  },
  revcam(b) {
    const z = BERTIE.rearZ - 0.10; b.add(rbox(0.16, 0.09, 0.12, 0.025), M.black, { p: [0, 2.21, z] }).add(cyl(0.028, 0.028, 0.03, 14), M.lens, { r: [Math.PI / 2 - 0.5, 0, 0], p: [0, 2.195, z + 0.062] });
    b.both(sph(0.006, 6, 4), M.lamp, { p: [0.05, 2.20, z + 0.062] }); b.both(rbox(0.09, 0.05, 0.05, 0.012), M.lamp, { p: [0.66, 0.42, BERTIE.rearZ - 0.05] });
  },
  flamingos(b) { // only out when Bertie is set up
    const pink = std(0xf26a9a, 0.55), X = -BERTIE.width / 2; for (const [x, z, s] of [[X - 1.5, 2.3, 1], [X - 1.9, 3.1, -1], [X - 1.35, 4.5, 1]]) {
      b.add(sph(0.16, 14, 10), pink, { p: [x, 0.62, z], s: [0.7, 0.72, 1.25] }).add(tube([[x, 0.68, z - 0.16 * s], [x, 0.86, z - 0.27 * s], [x, 1.02, z - 0.17 * s], [x, 1.05, z - 0.27 * s]], 0.032, 18, 8), pink).add(sph(0.05, 10, 8), pink, { p: [x, 1.05, z - 0.28 * s] }).add(cyl(0.004, 0.025, 0.09, 8), M.black, { r: [1.9 * s, 0, 0], p: [x, 1.02, z - 0.345 * s] });
      b.add(cyl(0.007, 0.007, 0.55, 5), M.galv, { p: [x + 0.03, 0.27, z] }).add(cyl(0.007, 0.007, 0.55, 5), M.galv, { p: [x - 0.03, 0.27, z + 0.05] }); }
    const col = [0xffd35a, 0xff7a4a, 0x9fd36a, 0x7ac6ff], bulbs = col.map(c => std(c, 0.4, 0, { emissive: c, emissiveIntensity: 1.5 })), n = 22, pt = (i, e) => [e * (BERTIE.width / 2 + 0.06), 2.08 - 0.07 * Math.abs(Math.sin(i / n * Math.PI * 4)), lerp(BERTIE.frontZ + 0.35, BERTIE.rearZ - 0.25, i / n)];
    for (const e of [-1, 1]) { b.add(tube(Array.from({ length: n + 1 }, (_, i) => pt(i, e)), 0.005, 60, 4), M.black); for (let i = 0; i <= n; i++) { const p = pt(i, e); p[1] -= 0.03; b.add(sph(0.026, 8, 6), bulbs[i % 4], { p }); } }
  },
};

/** What the Shed sells. view: camera [x, y, z] and target, in the menu scene. */
export const MODS = [
  { id: 'sportsbar', on: 'shark', name: 'Sports bar', price: 250, does: 'Does nothing. Looks tough. The blokes give you 5 extra dignity points.', view: [5.2, 3.2, -0.6, 0, 1.4, -2.6] },
  { id: 'bullbar', on: 'shark', name: 'Bull bar', price: 600, does: 'Roos, emus and cows do half the damage.', view: [-2.8, 2.1, -11.2, 0, 1.0, -6] },
  { id: 'lightbar', on: 'shark', name: 'Light bar', price: 450, does: 'Roos see you coming and clear the road earlier.', view: [-3, 3.2, -10.6, 0, 1.5, -4.6] },
  { id: 'snorkel', on: 'shark', name: 'Snorkel', price: 350, does: 'A quarter more shove when you plant it to overtake.', view: [5.4, 2.5, -8, 0.6, 1.4, -4.8] },
  { id: 'tyres', on: 'shark', name: 'Mud Muncher tyres', price: 500, does: 'Potholes hurt half as much, and the verge won\'t slow you.', view: [5, 1.3, -6.6, 0.6, 0.8, -4.6] },
  { id: 'sway', on: 'bertie', name: 'Anti-sway hitch', price: 700, does: 'The wobbles start 14 km/h later.', view: [3.7, 1.5, 0.5, 0, 0.55, 0.1] },
  { id: 'stoneguard', on: 'bertie', name: 'Stone guard', price: 400, does: 'Bertie takes a fifth less damage from everything.', view: [3.6, 2.0, -2.8, 0, 0.9, 0.4] },
  { id: 'solar', on: 'bertie', name: 'Solar panels', price: 400, does: 'Earn 15% more on every trip.', view: [5.4, 6.4, -2.4, 0, 2, 2.8] },
  { id: 'revcam', on: 'bertie', name: 'Reversing camera', price: 550, does: 'Parking mistakes cost a third less dignity.', view: [2.6, 3, 10, 0, 1.6, 5.4] },
  { id: 'flamingos', on: 'bertie', name: 'Flamingos and lights', price: 200, does: 'Ten extra points at the park for effort.', view: [-6.6, 2.5, 0, -0.8, 1.2, 3], camp: true },
];

export function fitMods(shark, bertie) {
  const parts = {}; let camp = 0;
  for (const { id, on } of MODS) {
    if (id === 'tyres') { const b = new Builder(); BUILD.tyres(b); const proto = b.build(); parts[id] = shark.wheels.map(w => { const g = proto.clone(); w.spin.add(g); return g; }); }
    else { const b = new Builder(); BUILD[id](b); const g = b.build(); (id === 'solar' ? bertie.lid : on === 'shark' ? shark : bertie).add(g); parts[id] = [g]; }
  }
  const on = {}, show = () => { for (const id in parts) for (const g of parts[id]) g.visible = !!on[id] && (id !== 'flamingos' || camp > 0.3); };
  const base = bertie.setCamp; bertie.setCamp = t => { base(t); camp = t; show(); };
  show(); return ids => { for (const id in parts) on[id] = ids.includes(id); show(); };
}
