// Mini game one: fit the lot in Bertie, keep the weight right, then do the walk-around.
import { THREE, Builder, clamp, lerp, rbox, box, cyl, std, tex, M, pick } from './lib.js';
import * as P from './models/props.js';
import { SHARK } from './models/shark.js';
import { Sky } from './world.js';
import * as A from './audio.js';
import { $, el, hud, clearHud, onTap, flash, card, closeCard, vibrate, stripes, input } from './ui.js';

const C = 0.42, NX = 10, NZ = 4, FLOOR = 0.62; // column 0 is Bertie's tail, column 9 the nose
export const ITEMS = [
  ['esky', 'Esky', 2, 1, 18], ['scope', 'Telescope', 3, 1, 14], ['toolbox', 'Toolbox', 3, 1, 42], ['water', 'Water', 1, 1, 20], ['chairs', 'Camp chairs', 3, 1, 9], ['swag', 'Swags', 2, 2, 14],
  ['barbie', 'Barbie', 2, 2, 24], ['rods', 'Fishing rods', 4, 1, 3], ['crocs', 'Crocs', 1, 1, 1], ['slab', 'Slab', 2, 1, 16], ['awning', 'Awning', 4, 1, 26], ['snags', 'Snags', 1, 1, 4],
].map(([id, name, w, d, kg]) => ({ id, name, w, d, kg }));
export const BLOCKED = [[4, 0], [5, 0], [4, 3], [5, 3], [8, 0], [9, 0]]; // wheel arches and the kitchenette
export const dims = it => it.rot ? [it.d, it.w] : [it.w, it.d];
export const cellsOf = (it, c, r) => { const [w, d] = dims(it), o = []; for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) o.push([c + i, r + j]); return o; };
export function fits(items, it, c, r) { return cellsOf(it, c, r).every(([x, z]) => x >= 0 && z >= 0 && x < NX && z < NZ && !BLOCKED.some(b => b[0] === x && b[1] === z) && !items.some(o => o !== it && o.at && cellsOf(o, ...o.at).some(q => q[0] === x && q[1] === z))); }
/** Balance: centre of mass in columns ahead of the axle. About half a column forward is ideal ball weight. */
export function balance(items) { let m = 0, t = 0; for (const it of items) if (it.at) { const w = dims(it)[0]; m += it.kg; t += it.kg * (it.at[0] + w / 2 - NX / 2); } const cg = m ? t / m : 0; return { cg, q: m ? clamp(1.12 - Math.abs(cg - 0.55) / 2, 0, 1) : 0 }; }

const CHECKS = [
  ['pop', 'Pop-top down', p => [0, 2.75, 3.6]], ['legs', 'Wind up legs', () => [1.0, 0.5, 5.4]], ['step', 'Step in, door shut', () => [-1.2, 1.0, 2.4]], ['gas', 'Gas off', () => [-0.62, 0.95, 6.4]],
];

export class Pack {
  constructor(G) {
    this.G = G; const s = this.scene = new THREE.Scene(); this.sky = new Sky(s, G.renderer, { shadow: 7, far: 160 }); this.sky.set('morning'); this.cam = new THREE.PerspectiveCamera(38, 1, 0.1, 900);
    const grass = tex(512, 512, (c, w, h) => { c.fillStyle = '#93a04f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { c.fillStyle = `hsla(${62 + Math.random() * 28},${32 + Math.random() * 20}%,${28 + Math.random() * 30}%,.5)`; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 4 + Math.random() * 5); } for (let i = 0; i < 26; i++) { const x = Math.random() * w, y = Math.random() * h, g = c.createRadialGradient(x, y, 0, x, y, 40); g.addColorStop(0, 'rgba(196,150,96,.55)'); g.addColorStop(1, 'rgba(196,150,96,0)'); c.fillStyle = g; c.fillRect(x - 40, y - 40, 80, 80); } }, { repeat: [14, 14] });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: grass, roughness: 1 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g);
    const h = P.makeHouse(0xe2d8c4, 0x7a3b2e); h.position.set(-7, 0, -13); s.add(h); const fence = new Builder(); for (let i = 0; i < 60; i++) fence.add(box(0.72, 1.7, 0.05), std(i % 2 ? 0x8d9a86 : 0x84917d, 0.8), { p: [-22 + i * 0.75, 0.85, -17] }); s.add(fence.build());
    for (const [x, z, k] of [[7, -14, 1.2], [15, -11, 1], [-17, -9, 1.3], [-14, 4, 1]]) { const t = new THREE.Mesh(P.bush.gum(), P.vgloss.clone()); t.material.roughness = 1; t.position.set(x, 0, z); t.scale.setScalar(k); t.castShadow = true; s.add(t); }
    // cut-away Bertie: chassis, floor grid and waist-high walls
    const T = this.tray = new THREE.Group(), b = new Builder(), LX = NX * C, LZ = NZ * C; const white = std(0xfbf9f3, 0.5), y = std(0xf6c544, 0.5), o = std(0xec6a1c, 0.5), l = std(0xa9bd45, 0.5);
    const lino = new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(1000, 400, (c, w, hh) => { for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { c.fillStyle = (i + j) % 2 ? '#d9c79c' : '#c9b382'; c.fillRect(i * 100, j * 100, 100, 100); c.strokeStyle = 'rgba(80,55,25,.35)'; c.lineWidth = 3; c.strokeRect(i * 100 + 1, j * 100 + 1, 98, 98); } }) });
    b.add(new THREE.PlaneGeometry(LX, LZ), lino, { r: [-Math.PI / 2, 0, 0], p: [0, FLOOR + 0.002, 0] }); b.add(box(LX + 0.2, 0.1, LZ + 0.2), std(0x4a3d38), { p: [0, FLOOR - 0.06, 0] });
    const wall = (len, x, z, r, low) => { for (const [m, y0, y1] of [[l, 0, 0.17], [o, 0.17, 0.215], [y, 0.215, 0.27], [white, 0.27, 0.42]]) { const top = Math.min(y1, low); if (top > y0) b.add(box(len, top - y0, 0.06), m, { r: [0, r, 0], p: [x, FLOOR + (y0 + top) / 2 - 0.05, z] }); } b.add(rbox(len + 0.05, 0.035, 0.085, 0.012), M.brown, { r: [0, r, 0], p: [x, FLOOR + low - 0.04, z] }); };
    wall(LX + 0.16, 0, -LZ / 2 - 0.06, 0, 0.42); wall(LX + 0.16, 0, LZ / 2 + 0.06, 0, 0.17); wall(LZ + 0.1, -LX / 2 - 0.06, 0, Math.PI / 2, 0.42); wall(LZ + 0.1, LX / 2 + 0.06, 0, Math.PI / 2, 0.42);
    for (const e of [-1, 1]) b.add(rbox(C * 2 - 0.04, 0.24, C - 0.03, 0.05), std(0x6b5b4e, 0.7), { p: [0, FLOOR + 0.12, e * C * 1.5] }).add(cyl(0.335, 0.335, 0.2, 24), M.rubber, { r: [1.571, 0, 0], p: [0, 0.335, e * 0.86] }).add(cyl(0.2, 0.2, 0.21, 16), std(0xe6dcc0), { r: [1.571, 0, 0], p: [0, 0.335, e * 0.86] });
    b.add(rbox(C * 2 - 0.03, 0.42, C - 0.03, 0.03), white, { p: [C * 4, FLOOR + 0.21, -C * 1.5] }).add(rbox(C * 2, 0.03, C, 0.01), std(0xec6a1c, 0.4), { p: [C * 4, FLOOR + 0.43, -C * 1.5] }).add(rbox(0.3, 0.02, 0.26, 0.01), M.alloy, { p: [C * 3.6, FLOOR + 0.45, -C * 1.5] }); for (const q of [-0.08, 0.08]) b.add(new THREE.TorusGeometry(0.055, 0.012, 6, 16), M.black, { r: [1.571, 0, 0], p: [C * 4.5 + q * 1.2, FLOOR + 0.455, -C * 1.5 + q * 0.6] });
    b.add(box(1.3, 0.07, 0.07), M.galv, { p: [LX / 2 + 0.62, 0.5, 0.1], r: [0, 0.12, 0] }).add(box(1.3, 0.07, 0.07), M.galv, { p: [LX / 2 + 0.62, 0.5, -0.1], r: [0, -0.12, 0] }).add(rbox(0.16, 0.06, 0.08, 0.02), M.white, { p: [LX / 2 + 1.28, 0.53, 0] });
    T.add(b.build({ receive: true })); T.position.set(0, 0, -1.05); s.add(T);
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 1), new THREE.MeshBasicMaterial({ color: 0x3ddc7a, transparent: true, opacity: 0.55, depthWrite: false })); this.ghost.visible = false; T.add(this.ghost);
    this.items = ITEMS.map(it => { const m = P.makePackable(it.id); m.traverse(q => { q.userData.item = it.id; }); s.add(m); return { ...it, mesh: m, p: new THREE.Vector3(), rotY: 0 }; });
    this.ray = new THREE.Raycaster(); this.v2 = new THREE.Vector2(); this.v3 = new THREE.Vector3(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR); this.lawn = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12);
    const dom = G.renderer.domElement; dom.addEventListener('pointerdown', e => this.active && this.down(e)); dom.addEventListener('pointermove', e => this.active && this.move(e)); dom.addEventListener('pointerup', e => this.active && this.up(e)); dom.addEventListener('pointercancel', e => this.active && this.up(e));
  }
  enter() {
    this.active = true; this.phase = 0; this.time = 110; this.snap = null; this.t = 0; this.live = false; this.drag = null; this.done = {}; this.anim = { pop: 1, legs: 1, jockey: 1, step: 1 }; this.tray.visible = true; const G = this.G;
    // lay everything out on the lawn
    const lay = [['awning', -2.45, 0.42], ['rods', -0.55, 0.42], ['toolbox', 1.15, 0.42], ['chairs', 2.7, 0.42], ['swag', -2.85, 1.3], ['barbie', -1.75, 1.3], ['esky', -0.65, 1.02], ['slab', -0.65, 1.62], ['scope', 0.75, 1.02], ['water', 0.45, 1.62], ['crocs', 1.15, 1.62], ['snags', 1.95, 1.15]];
    for (const it of this.items) { const [, x, z] = lay.find(q => q[0] === it.id); it.home = [x, z]; it.at = null; it.rot = 0; it.rotY = 0; it.mesh.visible = true; it.mesh.position.set(x, 0, z); it.mesh.rotation.y = 0; it.p.set(x, 0, z); }
    G.shark.position.set(2.1 + 1.33 + 2.83, 0, -1.05); G.shark.rotation.set(0, -Math.PI / 2, 0); this.scene.add(G.shark); this.scene.remove(G.bertie);
    A.musicVol(0.32); this.ui(); this.frame(1);
    card(`${stripes}<h2>Pack Bertie</h2><p>Drag the gear into the van and it'll drop into the nearest gap. Tap an item to turn it. Keep the heavy stuff near the wheels and a touch forward, or the tail will wag the Shark.</p>`, [['Start packing', () => { closeCard(); this.live = true; A.S.good(); }, 1]]);
  }
  exit() { this.active = false; this.scene.remove(this.G.shark, this.G.bertie); clearHud(); }
  ui() {
    clearHud(); const h = hud(), top = el('div', 'topbar', '', h); this.uTime = el('div', 'chip', '1:50', top);
    this.uBal = el('div', 'bal', '<span>Tail heavy</span><div class="track"><em></em><i></i></div><span>Nose heavy</span>', top); const r = el('div', 'tr', '', top); this.uCount = el('div', 'pts', `0/${ITEMS.length}`, r); onTap(el('button', 'ic', 'II', r), () => this.G.pause());
    this.uGo = onTap(el('button', 'btn primary corner', 'She\'ll be right', h), () => { if (!this.live || this.phase) return; const n = this.items.filter(i => !i.at).length; if (!n || this.sure > this.t) { this.walk(); return; } this.sure = this.t + 4; this.uGo.textContent = `Leave ${n} behind?`; A.S.tap(); }); this.sure = 0; input.onKey = null;
  }
  toWorld(e, plane = this.plane) { const r = this.G.renderer.domElement.getBoundingClientRect(); this.v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); this.ray.setFromCamera(this.v2, this.cam); return this.ray.ray.intersectPlane(plane, this.v3); }
  /** What's under a finger (or the controller's hand), with a bit of slack. */
  under(e) {
    const w = this.toWorld(e); let it = null;
    const h = this.ray.intersectObjects(this.items.map(i => i.mesh), true)[0]; if (h) it = this.items.find(i => i.id === h.object.userData.item);
    if (!it && w) { const fl = w.clone(), lw = this.toWorld(e, this.lawn).clone(); w.copy(fl); let best = 0.5; for (const q of this.items) { const gp = q.at ? this.world(q, q.at) : q.p, c = q.at ? fl : lw, [iw, id] = dims(q), d = Math.hypot(Math.max(0, Math.abs(gp.x - c.x) - iw * C / 2 + 0.1), Math.max(0, Math.abs(gp.z - c.z) - id * C / 2 + 0.1)); if (d < best) { best = d; it = q; } } } return { it, w };
  }
  down(e) {
    this.sx = this.lx = e.clientX; this.sy = this.ly = e.clientY; if (this.phase === 1) { this.orb = true; return; } if (!this.live || this.phase || this.drag) return; const { it, w } = this.under(e); if (!it || !w) return;
    this.drag = it; this.from = { at: it.at, rot: it.rot, p: it.p.clone() }; it.at = null; const c = this.from.at ? this.world(it, this.from.at) : it.p; const g = this.from.at ? w : this.toWorld(e, this.lawn); this.off = [c.x - g.x, c.z - g.z - 0.18]; this.from.p0 = c.clone(); this.snap = null; it.p.copy(c); this.moved = 0; A.S.tap(); this.pid = e.pointerId; try { this.G.renderer.domElement.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
  }
  move(e) {
    if (this.phase === 1) { if (this.orb) { this.az -= (e.clientX - this.lx) * 0.008; this.el = clamp(this.el + (e.clientY - this.ly) * 0.004, 0.06, 0.8); this.lx = e.clientX; this.ly = e.clientY; this.idle = 0; } return; }
    const it = this.drag; if (!it || e.pointerId !== this.pid) return; this.moved = Math.max(this.moved, Math.hypot(e.clientX - this.sx, e.clientY - this.sy)); const w = this.toWorld(e); if (!w) return; it.p.set(w.x + this.off[0], 0, w.z + this.off[1]); this.hover();
  }
  /** The closest gap that fits, turning the item if that's what it takes. Sticks to the last one so it doesn't flicker. */
  nearest(it, p, reach, turn = true) {
    const x = (p.x + NX * C / 2) / C, z = (p.z + 1.05 + NZ * C / 2) / C, rot0 = it.rot; let best = null, bd = reach;
    for (const rot of it.w === it.d || !turn ? [rot0] : [rot0, rot0 ? 0 : 1]) { it.rot = rot; const [w, d] = dims(it); for (let c = 0; c <= NX - w; c++) for (let r = 0; r <= NZ - d; r++) { const held = this.snap && this.snap.rot === rot && this.snap.at[0] === c && this.snap.at[1] === r, l = Math.hypot(c + w / 2 - x, r + d / 2 - z) + (rot === rot0 ? 0 : 0.8) - (held ? 0.35 : 0); if (l < bd && fits(this.items, it, c, r)) { bd = l; best = { at: [c, r], rot }; } } }
    it.rot = rot0; return best;
  }
  hover() {
    const it = this.drag, p = it.p, old = this.snap; this.over = Math.abs(p.x) < NX * C / 2 + 0.45 && p.z < NZ * C / 2 - 1.05 + 0.3 && p.z > -NZ * C / 2 - 1.05 - 0.6; this.snap = this.over ? this.nearest(it, p, 2.8) : null;
    const s = this.snap, g = this.ghost; g.visible = this.over; if (s && (!old || String(old.at) !== String(s.at) || old.rot !== s.rot)) vibrate(6); if (!this.over) return;
    const rot0 = it.rot; if (s) it.rot = s.rot; const [w, d] = dims(it), q = s ? this.world(it, s.at) : new THREE.Vector3(clamp(p.x, (w - NX) * C / 2, (NX - w) * C / 2), 0, clamp(p.z, (d - NZ) * C / 2 - 1.05, (NZ - d) * C / 2 - 1.05)); it.rot = rot0; g.position.set(q.x, FLOOR + 0.03, q.z + 1.05); g.scale.set(w * C - 0.03, 1, d * C - 0.03); g.material.color.set(s ? 0x3ddc7a : 0xe0402c);
  }
  world(it, [c, r]) { const [w, d] = dims(it); return new THREE.Vector3((c + w / 2) * C - NX * C / 2, FLOOR, (r + d / 2) * C - NZ * C / 2 - 1.05); }
  up(e) {
    this.orb = false; const it = this.drag; if (!it || (e.pointerId !== this.pid)) return; this.drag = null; this.ghost.visible = false;
    if (this.moved < 14) { it.rot = it.rot ? 0 : 1; A.S.tap(); if (this.from.at) { const t = this.nearest(it, this.from.p0, 3.5, false); if (t) it.at = t.at; else { it.rot = this.from.rot; it.at = this.from.at; A.S.nope(); flash('No room to turn it there', 'small', 900); } } else it.p.copy(this.from.p); }
    else if (this.snap) { it.at = this.snap.at; it.rot = this.snap.rot; A.S.place(); vibrate(18); } else if (this.over) { A.S.nope(); flash('No gap for that there', 'small', 900); if (this.from.at) it.at = this.from.at; else it.p.set(it.home[0], 0, it.home[1]); } else it.p.set(clamp(it.p.x, -3.2, 3.2), 0, clamp(it.p.z, 0.5, 1.9));
    this.over = this.snap = null; this.refresh(); if (this.items.every(i => i.at)) { flash('Everything\'s in!', 'good', 1100); this.G.later(1100, () => this.phase === 0 && this.live && !this.drag && this.items.every(i => i.at) && this.walk()); }
  }
  /** Put whatever's being carried back where it came from. */
  drop() { const it = this.drag; if (!it) return; this.drag = null; this.ghost.visible = false; it.at = this.from.at; it.rot = this.from.rot; it.p.copy(this.from.p); this.over = this.snap = null; this.refresh(); }
  /** Where an item sits on the screen, for the controller's hand. */
  spot(it) { this.cam.updateMatrixWorld(); const p = (it.at ? this.world(it, it.at) : it.p).clone().setY(it.at ? FLOOR + 0.1 : 0.12).project(this.cam), r = this.G.renderer.domElement.getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; }
  refresh() { const b = balance(this.items), n = this.items.filter(i => i.at).length; this.uCount.textContent = `${n}/${ITEMS.length}`; this.uBal.querySelector('i').style.left = clamp(50 + (b.cg - 0.55) * 17, 3, 97) + '%'; this.uBal.className = 'bal' + (n && b.q > 0.75 ? ' ok' : ''); }
  walk() {
    this.phase = 1; const n = this.items.filter(i => i.at).length, b = balance(this.items); this.res = { n, q: b.q }; for (const it of this.items) it.mesh.visible = !it.at; const G = this.G; this.tray.visible = false;
    G.bertie.position.set(2.1 + 1.33, 0, -1.05); G.bertie.rotation.set(0, -Math.PI / 2, 0); G.bertie.setCamp(1); G.shark.position.x += 5.5; this.scene.add(G.bertie); this.az = 0.5; this.el = 0.2; this.idle = 0; this.t1 = 0; clearHud(); const h = hud(), top = el('div', 'topbar', '', h); this.uTime = el('div', 'chip', 'Walk-around', top); const r = el('div', 'tr', '', top); onTap(el('button', 'btn primary slim', 'All done', r), () => this.finish()); this.uCount = el('div', 'pts', `0/${CHECKS.length}`, r); onTap(el('button', 'ic', 'II', r), () => this.G.pause());
    this.dots = CHECKS.map(([id, label, pos]) => { const d = onTap(el('button', 'dot', `<i></i><span>${label}</span>`, h), () => this.check(id, d)); return { id, d, p: new THREE.Vector3(...pos()) }; });  flash('<small>Drag to look around Bertie. Tap each job.</small>', 'town walk', 2600); A.S.good();
  }
  check(id, d) { if (this.done[id]) return; this.done[id] = true; d.classList.add('done'); A.S.ratchet(); vibrate(25); const n = Object.keys(this.done).length; this.uCount.textContent = `${n}/${CHECKS.length}`; if (n === CHECKS.length) { flash('Ready to hitch', 'good', 1200); A.S.good(); this.G.later(1700, () => this.phase === 1 && this.finish()); } }
  finish() {
    if (this.phase === 2) return; this.phase = 2; const miss = CHECKS.filter(c => !this.done[c[0]]), { n, q } = this.res, G = this.G, left = this.items.filter(i => !i.at).map(i => i.name); const sc = clamp(0.5 * n / ITEMS.length + 0.5 * q - miss.length * 0.09, 0, 1); G.trip.pack = sc; G.trip.scope = this.items.find(i => i.id === 'scope').at != null; G.trip.packed = n; G.keep('hitch'); const paid = G.earn(sc * 100);
    const v = sc > 0.88 ? 'Tetris champion of the shire.' : sc > 0.65 ? 'Not bad. The cutlery will still end up in the shower.' : sc > 0.4 ? 'It\'ll hold. Probably.' : 'You\'ve basically thrown a garage sale in there.';
    clearHud(); card(`${stripes}<h2>${Math.round(sc * 100)}% packed right</h2><div class="stats"><div><b>${n}/${ITEMS.length}</b>gear aboard</div><div><b>${Math.round(q * 100)}%</b>balance</div><div><b>${CHECKS.length - miss.length}/${CHECKS.length}</b>checks done</div></div><p><b>You earned $${paid}.</b> ${v}${left.length ? ` Left on the lawn: ${left.join(', ').toLowerCase()}.` : ''}${miss.length ? ` You forgot: ${miss.map(m => m[1].toLowerCase()).join(', ')}.` : ''}</p>`, [[G.solo ? 'Main menu' : 'Hitch up', () => { closeCard(); G.go(G.solo ? 'menu' : 'hitch'); }, 1], ['Pack again', () => { closeCard(); this.exit(); this.enter(); }]]);
  }
  frame(k) {
    const a = this.cam.aspect; let p, l; if (this.phase === 0) { const s = clamp(1.95 / a, 0.9, 1.75); p = [0.15, 6.7 * s, -0.31 + 3.3 * s]; l = [0.15, 0, -0.31]; } else { const c = [-0.7, 1.15, -1.05], R = 8.6 * clamp(1.9 / a, 0.95, 1.6); p = [c[0] + Math.sin(this.az) * Math.cos(this.el) * R, c[1] + Math.sin(this.el) * R, c[2] + Math.cos(this.az) * Math.cos(this.el) * R]; l = c; }
    this.pp ||= new THREE.Vector3(...p); this.ll ||= new THREE.Vector3(...l); if (k === 1) { this.pp.set(...p); this.ll.set(...l); } this.pp.lerp(new THREE.Vector3(...p), k); this.ll.lerp(new THREE.Vector3(...l), k); this.cam.position.copy(this.pp); this.cam.lookAt(this.ll);
  }
  update(dt) {
    this.t += dt; if (this.sure && this.t > this.sure) { this.sure = 0; if (this.phase === 0) this.uGo.textContent = 'She\'ll be right'; } if (this.live && this.phase === 0) { const o = Math.ceil(this.time); this.time -= dt; const n = Math.ceil(this.time); if (n !== o) { this.uTime.textContent = `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; if (n <= 10) { this.uTime.classList.add('hot'); A.S.beep(); } } if (this.time <= 0) { if (this.drag) { this.drag.at = this.from.at; this.drag = null; this.ghost.visible = false; } flash('Time! We\'re burning daylight', 'bad', 1500); this.walk(); } }
    for (const it of this.items) { const s = this.drag === it && this.snap, rot = s ? s.rot : it.rot; if (s) { const r0 = it.rot; it.rot = s.rot; this.v4 = this.world(it, s.at); it.rot = r0; this.v4.y += 0.14; } const t = s ? this.v4 : this.drag === it ? new THREE.Vector3(it.p.x, FLOOR + 0.25, it.p.z) : it.at ? this.world(it, it.at) : it.p; it.mesh.position.lerp(t, Math.min(1, dt * 18)); it.mesh.rotation.y = lerp(it.mesh.rotation.y, rot ? Math.PI / 2 : 0, Math.min(1, dt * 14)); }
    if (this.phase >= 1) { this.idle += dt; if (this.idle > 1.2 && !this.orb && this.phase === 1) this.az += dt * 0.22; const B = this.G.bertie, a = this.anim; for (const k of ['pop', 'legs', 'jockey', 'step']) a[k] = k !== 'jockey' && (this.done[k] || this.phase === 2) ? Math.max(0, a[k] - dt * 1.3) : 1; B.setPop(a.pop); B.setLegs(a.legs); B.setJockey(a.jockey); B.setStep(a.step);
      if (this.phase === 1) { B.updateMatrixWorld(); const w = this.G.renderer.domElement.clientWidth, h = this.G.renderer.domElement.clientHeight, cp = this.cam.position; for (const q of this.dots) { const v = q.p.clone().applyMatrix4(B.matrixWorld); const side = q.p.x > 0.6 ? 1 : q.p.x < -0.6 ? -1 : 0; const front = side ? Math.sign(v.z + 1.05) * (cp.z + 1.05) > 0.5 : true; v.project(this.cam); q.d.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`; q.d.classList.toggle('behind', !front || v.z > 1); } } }
    this.frame(Math.min(1, dt * 5)); this.sky.follow(new THREE.Vector3(0.5, 0, 0), this.cam);
  }
}
