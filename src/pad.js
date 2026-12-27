// Game controllers. Entirely optional: with none plugged in, or "Stick with touch" chosen, nothing here does anything.
// Android hands its raw readings to window.padNative (see MainActivity.java); in a browser the Gamepad API is read instead.
import { clamp } from './lib.js';
import { $, el, hud, input, flash, stripes } from './ui.js';
import * as A from './audio.js';
import { Look } from './look.js';

const CODES = { 96: 'cross', 97: 'circle', 99: 'square', 100: 'triangle', 102: 'l1', 103: 'r1', 104: 'l2', 105: 'r2', 106: 'l3', 107: 'r3', 108: 'options', 109: 'share', 19: 'up', 20: 'down', 21: 'left', 22: 'right', 23: 'cross' };
// what a PlayStation pad's buttons are numbered underneath, with Sony's own driver on the phone and without it
const DRIVER = { 304: 'cross', 305: 'circle', 307: 'triangle', 308: 'square', 310: 'l1', 311: 'r1', 312: 'l2', 313: 'r2', 314: 'share', 315: 'options', 317: 'l3', 318: 'r3' };
const RAW = { 304: 'square', 305: 'cross', 306: 'circle', 307: 'triangle', 308: 'l1', 309: 'r1', 310: 'l2', 311: 'r2', 312: 'share', 313: 'options', 314: 'l3', 315: 'r3' };
const WEB = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'share', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right'];
const SONY = 0x054c, DEAD = 0.14;

/** Phones often pair a PlayStation pad with the wrong button map. Work out which mix-up this is from what the phone thinks the pad has. */
export function layout(i) {
  if (i.vendor !== SONY) return { keys: null, axes: i.triggers ? 'std' : i.c ? 'rawgen' : 'std' };
  if (i.c) return { keys: RAW, axes: 'rawgen' }; if (!i.b) return { keys: DRIVER, axes: 'crossed' }; if (!i.r3) return { keys: RAW, axes: 'crossed' };
  return i.triggers ? { keys: null, axes: 'std' } : { keys: DRIVER, axes: 'drivergen' };
}
const dead = v => Math.abs(v) < DEAD ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - DEAD) / (0.97 - DEAD));

const svg = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const G_ = { cross: svg('<path d="M5 5 15 15M15 5 5 15"/>'), circle: svg('<circle cx="10" cy="10" r="5.6"/>'), square: svg('<path d="M5 5h10v10H5z"/>'), triangle: svg('<path d="M10 4 16 14.5H4z"/>'), l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', options: 'Options', r3: 'R3' };
const key = k => `<kbd class="${k}">${G_[k] || k}</kbd>`;
const list = rows => `<dl>${rows.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl>`;

// the same instructions, told for a controller
const WORDS = [
  ['Drag the gear into the van and it\'ll drop into the nearest gap. Tap an item to turn it.', `Move the hand with the left stick. ${key('cross')} picks gear up, and puts it down in the nearest gap. ${key('square')} turns it.`],
  ['Drag to look around Bertie. Tap each job.', `Right stick looks around Bertie. ${key('cross')} does each job.`], ['Hitch her up: tap each job.', `Hitch her up: ${key('cross')} does each job.`],
  ['tap <b>Settle, you two!</b>', `press ${key('l1')} to settle them`], ['Drag the view or tap <b>Look back</b> to turn your head. Tap a mirror or the camera to make it bigger.', `The right stick turns your head and ${key('r1')} looks back. ${key('triangle')} makes the mirrors and camera bigger.`],
  ['Drag or tap <b>Look back</b> to turn your head, and tap a mirror to make it bigger.', `The right stick turns your head, ${key('r1')} looks back, and ${key('triangle')} makes the mirrors bigger.`], ['Drag the view to turn your head. Tap a mirror to make it bigger or put it away.', `The right stick turns your head. ${key('triangle')} makes the mirrors bigger.`],
  ['<b>GO</b> to', `${key('r2')} to`], ['<b>BRAKE</b> for', `${key('l2')} for`], ['<b>HORN</b> shifts', `Horn ${key('circle')} shifts`], ['<b>WAVE</b> at', `Wave ${key('square')} at`], ['Tap the gauges for', 'D-pad up for'],
  ['Tap DRIVE and roll.', `Tap ${key('r2')} and roll.`], ['<b>TOOT</b> shifts', `Toot ${key('circle')} shifts`],];

export class Pad {
  constructor(G) {
    this.G = G; this.dev = new Map(); this.down = {}; this.fresh = []; this.lx = this.ly = this.rx = this.ry = 0; this.on = false; this.mode = 'none'; this.open = false; this.at = null; this.idx = {}; this.rep = 0; this.t = 0; this.x = this.y = 0; this.zone = ''; this.look = new Look(); this.gas = this.rt = 0;
    input.words = t => { if (this.on) for (const [a, b] of WORDS) t = t.split(a).join(b); return t; };
    this.native = false; window.padNative = {
      add: (id, info) => { this.native = true; if (this.dev.has(id)) return; this.dev.set(id, { ...layout(info), b: {}, a: null, seen: [] }); this.plugged(); },
      gone: id => { if (this.dev.delete(id) && !this.dev.size) this.unplugged(); },
      key: (id, code, scan, down) => { const d = this.dev.get(id); if (!d) return; const k = d.keys && !(code >= 19 && code <= 23) ? d.keys[scan] : CODES[code]; if (!k) return; if (down && !d.b[k]) this.fresh.push(k); d.b[k] = down; },
      axes: (id, a) => { const d = this.dev.get(id); if (d) d.a = a; },
    };
    // whichever was used last wins: touch the screen and the on-screen buttons come back until the next press on the pad
    addEventListener('pointerdown', e => { if (e.isTrusted && this.on && !e.target.closest?.('#pad')) this.touch(); }, true);
    addEventListener('blur', () => this.clear());
  }
  get live() { return this.mode === 'pad'; }
  clear() { for (const d of this.dev.values()) d.b = {}; this.fresh = []; this.release(); input.pad = null; this.gas = 0; this.look.reset(); }
  release() { if (this.held) { this.fire(this.held, 'pointerup'); this.held = null; } if (this.horn) { this.fire(this.horn, 'pointerup'); A.hornUp(); this.horn = null; } }

  // ---- plugging in and out
  plugged() { if (this.asked) { if (this.mode === 'pad') this.show(true); this.note('Controller\'s back'); this.menuTag(); return; } this.ask(); }
  unplugged() {
    this.clear(); this.lx = this.ly = this.rx = this.ry = 0; if (this.open) this.close(); const was = this.live; this.show(false); this.menuTag(); this.G.cab.held = false; if (!was) return;
    if (this.G.name === 'pack') this.G.cur?.drop?.(); this.note('Controller unplugged. The on-screen buttons are back.'); this.G.pause();
  }
  note(t) { flash(`<small>${t}</small>`, 'walk', 2600); }
  show(v) { this.on = v; document.body.classList.toggle('pad', v); if (!v) { this.look.reset(); this.mark(null); this.release(); input.pad = null; this.hand?.remove(); this.hand = null; this.strip(''); this.zone = ''; } }
  touch() { if (this.G.name === 'pack') this.G.cur?.drop?.(); this.show(false); }
  /** What everything does, and whether to use it. Also opened from the menu and the pause card. */
  ask() {
    if (this.open) return; this.open = true; this.clear(); A.quiet(); A.hornUp(); this.mark(null); const p = el('div', '', '', document.body); p.id = 'pad';
    const c = el('div', 'card padcard', `${stripes}<h2>Controller connected</h2><div class="cols"><section><h3>Driving</h3>${list([['Left stick', 'Steer'], ['Right stick', 'Look. Press for behind'], [key('r2'), 'Go. Squeeze gently'], [key('l2'), 'Brake, reverse'], [key('circle'), 'Horn'], [key('square'), 'Wave'], [key('triangle'), 'Change view'], [key('l1'), 'Settle the girls'], [key('cross'), 'Handbrake'], ['D-pad up', 'Hybrid or EV']])}</section><section><h3>Packing</h3>${list([['Left stick', 'Move the hand'], ['D-pad', 'Jump between gear'], [key('cross'), 'Pick up, put down'], [key('square'), 'Turn it'], [key('circle'), 'Put it back'], [key('r1'), 'She\'ll be right']])}</section><section><h3>Driver's seat</h3>${list([['Right stick', 'Look around'], [key('r1'), 'Look back'], [key('triangle'), 'Bigger mirror']])}<h3>Menus</h3>${list([['D-pad', 'Move'], [key('cross'), 'Choose'], [key('circle'), 'Back'], [key('options'), 'Pause']])}</section></div>`, p), row = el('div', 'row', '', c);
    const use = el('button', 'btn primary', 'Use the controller', row), no = el('button', 'btn', 'Stick with touch', row); use.addEventListener('click', () => this.choose('pad')); no.addEventListener('click', () => this.choose('touch')); this.since = this.t;
  }
  close() { this.open = false; $('#pad')?.remove(); this.mark(null); }
  choose(m) { this.asked = true; this.mode = m; this.close(); A.audioInit(); A.S.tap(); this.show(m === 'pad'); this.menuTag(); }
  /** The menu gets a Controller button while one is connected. */
  menuTag() { const r = $('.menu .kit'); let b = $('.padbtn'); if (!r || !this.dev.size || !this.asked) { b?.remove(); return; } if (!b) { b = el('button', 'btn shedbtn padbtn', '', r); b.addEventListener('click', () => this.ask()); } b.innerHTML = `Controller <b>${this.live ? 'on' : 'off'}</b>`; }

  // ---- reading
  read() {
    if (!this.native && navigator.getGamepads) for (const g of [0, 1, 2, 3]) { const p = navigator.getGamepads()[g], id = 'web' + g; if (p?.connected && p.mapping === 'standard') { let d = this.dev.get(id); if (!d) { this.dev.set(id, d = { web: true, b: {}, seen: [] }); this.plugged(); } p.buttons.forEach((b, i) => { const k = WEB[i], v = b.pressed || b.value > 0.5; if (!k) return; if (v && !d.b[k]) this.fresh.push(k); d.b[k] = v; }); d.s = [p.axes[0], p.axes[1], p.axes[2], p.axes[3], p.buttons[6].value, p.buttons[7].value, 0, 0]; } else if (this.dev.has(id)) window.padNative.gone(id); }
    let s = [0, 0, 0, 0, 0, 0]; const b = {}; for (const d of this.dev.values()) {
      const v = d.web ? d.s : d.a ? this.sort(d) : null; if (v) { s = s.map((q, i) => Math.abs(v[i]) > Math.abs(q) ? v[i] : q); for (const [k, on] of [['left', v[6] < -0.5], ['right', v[6] > 0.5], ['up', v[7] < -0.5], ['down', v[7] > 0.5], ['l2', v[4] > 0.12], ['r2', v[5] > 0.12]]) if (on) b[k] = true; }
      for (const k in d.b) if (d.b[k]) b[k] = true;
    }
    for (const k of ['left', 'right', 'up', 'down', 'l2', 'r2']) if (b[k] && !this.down[k] && !this.fresh.includes(k)) this.fresh.push(k);
    if (s[5] > 0.02 && s[5] < 0.98) this.soft = true; this.rt = this.soft ? clamp((s[5] - 0.08) / 0.88, 0, 1) : b.r2 ? 1 : 0; // some pads only say pressed or not
    this.down = b; [this.lx, this.ly, this.rx, this.ry] = s.slice(0, 4).map(dead);
  }
  /** Android's axes, sorted into left x, left y, right x, right y, L2, R2, D-pad x, D-pad y. */
  sort(d) {
    const [x, y, z, rz, rx, ry, lt, rt, hx, hy, br = 0, gas = 0] = d.a, t = (v, i) => { if (v < -0.5) d.seen[i] = 1; return d.seen[i] ? (v + 1) / 2 : 0; }; // these rest at -1, but read 0 until first touched
    const m = { std: [z, rz, Math.max(lt, br), Math.max(rt, gas)], rawgen: [z, rz, t(rx, 0), t(ry, 1)], drivergen: [rx, ry, t(z, 0), t(rz, 1)] }[d.axes] || [lt * 2 - 1, rt * 2 - 1, t(z, 0), t(rz, 1)];
    if (d.axes === 'crossed' && !d.mid) { if (lt || rt) d.mid = 1; else m[0] = m[1] = 0; } return [x, y, ...m, hx, hy];
  }

  // ---- once a frame, before the game moves
  poll(dt) {
    this.t += dt; this.read(); const P = this.fresh; this.fresh = []; const hit = k => P.includes(k); if (!this.dev.size) return; const moved = P.length || Math.max(Math.abs(this.lx), Math.abs(this.ly), Math.abs(this.rx), Math.abs(this.ry)) > 0.45;
    if (moved && !this.heard) { this.heard = true; A.audioInit(); } if (!this.open && !this.live) return; if (this.live && !this.on) { if (!moved) return; this.show(true); }
    if (this.open) { this.ui($('#pad'), dt, hit, () => this.choose(this.mode === 'pad' ? 'pad' : 'touch')); return; }
    const G = this.G, c = G.cur; if (this.held && !this.down.cross) this.release(); if (this.horn && !this.down.circle) { this.fire(this.horn, 'pointerup'); A.hornUp(); this.horn = null; } input.pad = null; if (!c) return;
    const modal = $('#modal'); if (modal.classList.contains('open')) { this.enter('card'); const seat = G.name === 'menu'; if (hit('options') && G.paused) return window.gameBack(); this.ui(modal, dt, hit, G.paused ? window.gameBack : seat ? () => [...modal.querySelectorAll('.btn')].pop().click() : null); return; }
    if (hit('options')) { G.pause(); return; }
    if (G.name === 'menu') { this.enter(c.inShed ? 'shed' : 'menu'); this.ui(hud(), dt, hit, c.inShed ? window.gameBack : null); return; }
    const jobs = document.querySelector('.dot'); if (jobs) { this.enter('jobs'); if (G.name === 'pack') { c.idle = 0; c.az += this.rx * dt * 2.4; c.el = clamp(c.el - this.ry * dt * 1.2, 0.06, 0.8); } this.ui(hud(), dt, hit, null); if (this.G.sat) this.head(dt, hit); return; }
    if (this.at) this.mark(null); if (G.name === 'pack') { if (c.phase === 0) { this.enter('pack'); this.pack(c, dt, hit); } return; }
    this.enter(G.sat ? 'seat' : G.name); this.drive(c, dt, hit);
  }
  drive(c, dt, hit) {
    const d = this.down, road = this.G.name === 'drive' || this.G.name === 'south', want = d.r2 ? Math.max(0.12, this.rt ** 1.4) : 0; this.gas += clamp(want - this.gas, -dt * 5, dt * (road ? 0.8 : 0.55)); // builds up gently however hard it's pulled
    if (this.lookRun !== this.G.run) { this.lookRun = this.G.run; this.look.reset(); } if (!this.G.sat) this.look.stick(this.rx, this.ry, !!d.r3, dt); else this.look.reset();
    input.pad = { steer: d.left ? -1 : d.right ? 1 : this.lx, gas: this.gas, go: !!d.r2, brake: !!d.l2 }; for (const [q, v] of [['.pedal.go', d.r2], ['.pedal.brake', d.l2]]) $(q)?.classList.toggle('on', !!v);
    if (hit('circle')) { const h = $('.act.horn'); if (h && !hud().matches('.ended,.atservo')) { this.horn = h; this.fire(h, 'pointerdown'); if (!d.circle) setTimeout(() => { if (this.horn === h) { this.horn = null; A.hornUp(); } }, 250); } } if (hit('square')) { const w = $('.act.wave'); if (w && !hud().classList.contains('atservo')) this.fire(w, 'pointerdown'); }
    if (hit('l1')) $('.settle.show')?.click(); if (hit('up')) $('.power')?.click(); if (hit('cross')) { const b = [...document.querySelectorAll('.btn.park')].find(e => this.seen(e)); if (b?.matches('.hold')) { this.held = b; this.fire(b, 'pointerdown'); if (!d.cross) this.release(); } else b?.click(); }
    if (this.G.sat) this.head(dt, hit); else if (hit('triangle')) { this.look.reset(); $('.viewbtn')?.click(); }
  }
  /** In the driver's seat: the right stick turns your head, R1 looks back, triangle goes round the mirrors. */
  head(dt, hit) {
    const cab = this.G.cab, on = this.rx || this.ry; if (hit('r1')) cab.turn(); if (hit('r3')) cab.yaw = cab.tilt = 0;
    if (hit('triangle')) { const ps = cab.panes.filter(p => p.size !== 'off' && this.seen(p.el)), i = ps.findIndex(p => p.size === 'big'); if (i >= 0) cab.size(ps[i], 'small'); if (ps[i + 1]) cab.size(ps[i + 1], 'big'); A.S.tap(); }
    if (on) { cab.held = this.looking = true; if (cab.kind === 'road') { cab.yaw = this.rx * (this.rx < 0 ? 2.9 : 2.4); cab.tilt = -this.ry * 0.4; } else { cab.yaw = clamp(cab.yaw + this.rx * dt * 3, -3.1, 2.6); cab.tilt = clamp(cab.tilt - this.ry * dt * 1.2, -0.45, 0.4); } }
    else if (this.looking) { this.looking = cab.held = false; if (cab.kind === 'road' || Math.abs(cab.yaw) < 0.25) cab.yaw = cab.tilt = 0; }
  }

  // ---- packing: a hand you steer around, which picks things up
  pack(c, dt, hit) {
    if (!this.hand || !this.hand.isConnected) { this.hand = el('div', 'hand', '<i></i><span></span>', hud()); [this.x, this.y] = c.spot(c.items.find(i => !i.at) || c.items[0]); }
    const W = innerWidth, H = innerHeight, k = H * 1.5 * dt * (this.down.r2 ? 1.6 : 1), n = Math.hypot(this.lx, this.ly); this.x = clamp(this.x + this.lx * n * k, 8, W - 8); this.y = clamp(this.y + this.ly * n * k, 8, H - 8); const e = () => ({ clientX: this.x, clientY: this.y, pointerId: -7 });
    for (const [q, dx, dy] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) if (hit(q)) { if (c.drag) { const a = c.spot({ w: 1, d: 1, at: [4, 1] }), b = c.spot({ w: 1, d: 1, at: [5, 1] }), g = b[0] - a[0]; this.x = clamp(this.x + dx * g, 8, W - 8); this.y = clamp(this.y + dy * g, 8, H - 8); } else { const to = this.best(c.items.map(i => c.spot(i)), [this.x, this.y], dx, dy); if (to) [this.x, this.y] = to; } }
    if (!c.live) return; if (hit('r1')) { c.drop(); $('.corner')?.click(); return; }
    if (c.drag) { c.move(e()); if (hit('square') && c.drag.w !== c.drag.d) { c.drag.rot = c.drag.rot ? 0 : 1; c.snap = null; c.hover(); A.S.tap(); } if (hit('circle')) { c.drop(); A.S.tap(); } else if (hit('cross')) { c.moved = 99; c.up(e()); } }
    else if (hit('cross')) c.down(e()); else if (hit('square')) { c.down(e()); c.up(e()); }
    const it = c.drag || c.under(e()).it, s = this.hand; s.style.transform = `translate(${this.x}px,${this.y}px)`; s.classList.toggle('grab', !!c.drag); s.classList.toggle('over', !!it); const t = it ? it.name : ''; if (s.t !== t) s.lastChild.textContent = s.t = t;
  }

  // ---- moving a highlight around whatever buttons are showing
  seen(e) { return !!e && e.isConnected && e.getClientRects().length > 0; }
  spots(root) { return [...root.querySelectorAll('button')].filter(e => this.seen(e) && !e.disabled && !e.matches('.done,.behind,.ic:not(.snd),.x,.steer,.pedal,.act,.lookback,.settle,.power') && !(root.id === 'hud' && $('.dot') && !e.matches('.dot,.slim'))); }
  mid(e) { const r = (e.matches('.dot') ? e.firstElementChild : e).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; }
  best(pts, from, dx, dy) { let b = null, bd = 1e9; for (const p of pts) { const x = p[0] - from[0], y = p[1] - from[1], a = x * dx + y * dy, s = Math.abs(x * dy) + Math.abs(y * dx); if (a < 6) continue; const d = a + s * 2.2 + (s > a * 1.5 ? 500 : 0); if (d < bd) { bd = d; b = p; } } return b; }
  mark(e) { if (this.at === e) return; this.at?.classList.remove('pf'); this.at = e; if (e) { e.classList.add('pf'); if (e.closest('.slist,#modal,#pad')) e.scrollIntoView({ block: 'nearest' }); } }
  ui(root, dt, hit, back) {
    const all = this.spots(root), zone = this.open ? 'pad' : this.zone; if (!all.length) { this.mark(null); return; }
    if (zone === 'jobs' && !all.includes(this.at) && !all.some(e => e.matches('.dot')) && $('.dot:not(.done)')) { this.mark(hit('up') ? all[0] : null); return; } // the jobs left are round the other side
    if (!all.includes(this.at)) { const last = zone === 'menu' || zone === 'shed' ? this.idx[zone] : undefined; this.mark(last !== undefined ? all[Math.min(last, all.length - 1)] : (zone === 'jobs' && all.find(e => e.matches('.dot'))) || all.find(e => e.matches('.primary')) || all[0]); }
    let dx = 0, dy = 0; if (hit('left')) dx = -1; else if (hit('right')) dx = 1; else if (hit('up')) dy = -1; else if (hit('down')) dy = 1;
    const sx = Math.abs(this.lx) > Math.abs(this.ly) ? Math.sign(this.lx) : 0, sy = sx ? 0 : Math.sign(this.ly), far = Math.max(Math.abs(this.lx), Math.abs(this.ly)) > 0.5, hx = far ? sx : (this.down.right ? 1 : 0) - (this.down.left ? 1 : 0), hy = far ? sy : (this.down.down ? 1 : 0) - (this.down.up ? 1 : 0);
    if (hx || hy) { const go = hx + '|' + hy; if (this.dir !== go) { this.dir = go; this.rep = 0.42; if (far) { dx = hx; dy = hy; } } else if ((this.rep -= dt) < 0) { this.rep = 0.13; dx = hx; dy = hy; } } else this.dir = '';
    if (dx || dy) { const pts = all.filter(e => e !== this.at).map(e => { const m = this.mid(e); m.e = e; return m; }), m = this.mid(this.at), to = this.best(pts, m, dx, dy); if (to) { this.mark(to.e); if (!this.held) A.S.tap(); } }
    this.idx[zone] = all.indexOf(this.at);
    if (this.since !== undefined && this.t - this.since < 0.35) return; // a card that's just popped up shouldn't swallow a press meant for the road
    if (hit('cross')) { const b = this.at; this.held = b; this.fire(b, 'pointerdown'); b.click(); if (!this.down.cross) this.release(); } else if (hit('circle') && back) back();
  }
  fire(e, type) { e.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: -7 })); }

  // ---- a short reminder along the bottom whenever the controls change
  enter(z) {
    const card = z === 'card' ? $('#modal').firstChild : null; if (this.zone === z && card === this.cardWas) { if (this.hintT && this.t > this.hintT) { this.hintT = 0; $('#padhint')?.classList.remove('show'); } return; }
    if (z !== this.zone || card) this.since = z === 'card' || z === 'jobs' ? this.t : this.since; this.zone = z; this.cardWas = card; if (z !== 'pack' && this.hand) { this.hand.remove(); this.hand = null; }
    const K = key, H = { jobs: this.G.name === 'pack' ? `${K('cross')} do the job, right stick looks around` : `${K('cross')} do the job`, pack: `${K('cross')} pick up, put down<br>${K('square')} turn<br>${K('circle')} put back<br>${K('r1')} she'll be right`, seat: `${K('r2')} go ${K('l2')} brake, reverse ${K('r1')} look back ${K('triangle')} mirrors`, drive: `Right stick looks around ${K('r2')} go ${K('l2')} brake ${K('circle')} horn ${K('square')} wave ${K('triangle')} view` }; H.south = H.drive; H.dongara = `Right stick looks around ${K('r2')} drive ${K('l2')} reverse ${K('circle')} toot ${K('triangle')} view`; H.hitch = H.park = `Right stick looks around ${K('r2')} drive ${K('l2')} reverse ${K('triangle')} view`; this.strip(H[z] || '', z === 'pack' ? 0 : 9);
  }
  strip(t, secs) { let h = $('#padhint'); if (!h) { if (!t) return; h = el('div', '', '', document.body); h.id = 'padhint'; } h.classList.toggle('show', !!t); if (t) h.innerHTML = t; this.hintT = secs ? this.t + secs : 0; }
}
