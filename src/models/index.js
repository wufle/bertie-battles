export { makeShark } from './shark.js';
export { makeBertie } from './bertie.js';
import { makeBertie } from './bertie.js'; import { makeShark, SHARK } from './shark.js'; import { THREE } from '../lib.js';
export function rig(pop = 0) { const g = new THREE.Group(), s = makeShark(), b = makeBertie(); b.setCamp(pop); s.position.z = -SHARK.ballZ; g.add(s, b); g.position.z = -1; return g; }
import { fitMods, MODS } from './mods.js';
export function modded(ids) { const g = new THREE.Group(), s = makeShark(), b = makeBertie(); fitMods(s, b)(ids || MODS.map(m => m.id)); b.setCamp(1); s.position.z = -SHARK.ballZ - 0.6; b.position.z = -0.6; g.add(s, b); return g; }
export function bertieUp() { const g = new THREE.Group(), b = makeBertie(); b.setCamp(1); b.position.z = -3.7; g.add(b); return g; }
import * as P from './props.js';
export function zoo() { const g = new THREE.Group(); let x = -4.5; const put = (o, w = 1.5, t = 0.35, y = 0.5) => { o.position.x = x; o.rotation.y = y + Math.PI; o.tick && o.tick(t, true); g.add(o); x += w; };
  put(P.makeRoo(), 1.4, 0, 1.2); const r = P.makeRoo(); put(r, 1.7, 0.5, 1.2); put(P.makeEmu(), 1.5, .2, 1); put(P.makeCow(), 2.4, 0, .9); put(P.makeBobtail(), 1.2, 0, .8); const ga = P.makeGalah(); put(ga, 1, .2); ga.position.y = 1.2; put(P.makePie(), 1); put(P.makeCoffee(), 1); return g; }
export function blokes() { const g = new THREE.Group(); [{ hoodie: true, seated: false, shirt: 0x7f9a86, shorts: 0x1d2026, hatCol: 0x6b4a40, beard: 0x4a2f22, feet: 'crocs', drink: false, belly: 0 }, { hat: 'akubra', hatCol: 0x8a6a45, shirt: 0xc9b27c, beard: 0xb9b2a8, belly: 0.22 }, { hat: 'bucket', hatCol: 0xe6e0cf, shirt: 0xd8542e, belly: .3 }, { hat: 'none', shirt: 0x2b4e85, belly: .15 }].forEach((o, i) => { const b = P.makeBloke(o); b.position.x = i * 1.1 - 1.6; b.rotation.y = Math.PI + 0.3; b.pose(['', 'cheer', 'laugh', 'facepalm'][i], 0); g.add(b); }); return g; }
export function trucks() { const g = new THREE.Group(); const a = P.makeRoadTrain(); a.rotation.y = Math.PI - .5; g.add(a); [P.makeCar('wagon', 0xd9d4c6), P.makeCar('sedan', 0x9c2f2a), P.makeCar('ute', 0xf0f0ee), P.makeModernVan()].forEach((m, i) => { m.position.set(-14 + i * 4, 0, 14); m.rotation.y = Math.PI - .6; g.add(m); }); return g; }
export function plants() { const g = new THREE.Group(); Object.values(P.bush).forEach((f, i) => { const m = new THREE.Mesh(f(), P.vgloss && new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); m.position.set((i % 7) * 4 - 12, 0, -Math.floor(i / 7) * 6); if (i === 10) m.scale.setScalar(.12); g.add(m); }); return g; }
export function stuff() { const g = new THREE.Group(); Object.keys(P.packables).forEach((k, i) => { const m = P.makePackable(k); m.position.set((i % 6) * 1.5 - 3.7, 0, Math.floor(i / 6) * 1.2); g.add(m); }); return g; }
import { buildStreet } from './street.js';
export function street() { const g = new THREE.Group(); buildStreet(g); return g; }
export function ladies() { const g = new THREE.Group(); [['tanya', 'panic', 0.4], ['tanya', 'point', 0], ['kerry', 'admire', 0], ['kerry', 'clap', 0.16]].forEach(([k, m, t], i) => { const b = P.makeBloke(P.LADIES[k]); b.position.x = i * 1.1 - 1.6; b.rotation.y = 0.15; b.pose(m, t); g.add(b); }); return g; }
