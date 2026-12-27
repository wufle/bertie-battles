import { THREE, clamp } from './lib.js';
import { makeShark, SHARK } from './models/shark.js';
import { makeBertie } from './models/bertie.js';
import { MODS, fitMods } from './models/mods.js';
import * as P from './models/props.js';
import { Sky, SPOTS, SERVOS } from './world.js';
import { Drive } from './drive.js';
import { Pack } from './pack.js';
import { Park } from './park.js';
import { Hitch } from './hitch.js';
import { Dongara } from './dongara.js';
import { newer, open } from './update.js';
import { PAVED, OWN } from './street.js';
import { mend } from './crash.js';
import { TOUR, LAP } from './tourist.js';
import * as COUPLE from './models/couple.js';
import { Cab } from './cab.js';
import { rigBoxes } from './talk.js';
import * as A from './audio.js';
import { Pad } from './pad.js';
import { prefs, setPref, SETTINGS } from './prefs.js';
import { $, el, hud, clearHud, onTap, flash, card, closeCard, stripes, input, vibrate } from './ui.js';

const DEBUG = /[?&]debug/.test(location.search);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('bertie.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('bertie.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };

const LEFT = { hitch: 'hitching up', drive: 'drive to Kalbarri', park: 'park at Kalbarri', south: 'drive to Dongara', dongara: 'Dongara park' }; // a trip you left part way
class South extends Drive { constructor(G) { super(G, 'south'); } }
class Menu {
  constructor(G) {
    this.G = G; const s = this.scene = new THREE.Scene(); this.sky = new Sky(s, G.renderer, { shadow: 9, far: 330 }); this.sky.set('golden'); this.cam = new THREE.PerspectiveCamera(36, 1, 0.2, 900); this.t = 0;
    const g = new THREE.Mesh(new THREE.CircleGeometry(300, 48), new THREE.MeshStandardMaterial({ color: 0xb5633c, roughness: 1 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g); const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    let q = 5; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (const [k, n, a, b, s0, s1] of [['redrock', 16, 24, 90, 0.8, 3], ['spinifex', 70, 7, 60, 0.8, 1.6], ['scrub', 26, 12, 70, 0.7, 1.3], ['balga', 12, 10, 45, 0.9, 1.4], ['gum', 9, 22, 80, 1, 1.7]]) { const im = new THREE.InstancedMesh(P.bush[k](), m, n), M4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const t = r() * 6.28, d = a + (b - a) * r(), z = s0 + (s1 - s0) * r(); im.setMatrixAt(i, M4.makeRotationY(r() * 6).scale(new THREE.Vector3(z, z, z)).setPosition(Math.cos(t) * d, 0, Math.sin(t) * d)); } im.castShadow = true; im.computeBoundingSphere(); s.add(im); }
    this.roo = P.makeRoo(); this.roo.position.set(-5.5, 0, 6); this.roo.rotation.y = -0.6; s.add(this.roo); this.ref = new THREE.Vector3();
  }
  enter() {
    const G = this.G; G.solo = false; G.trip = {}; mend(G.shark); mend(G.bertie); G.bertie.setCamp(0); G.shark.position.set(0, 0, -SHARK.ballZ - 0.6); G.shark.rotation.set(0, 0, 0); G.bertie.position.set(0, 0, -0.6); G.bertie.rotation.set(0, 0, 0); G.shark.brakeMat.emissiveIntensity = 0.7; this.scene.add(G.shark, G.bertie); A.musicVol(0.5); clearHud(); $('#flash').className = ''; input.onKey = null;
    const h = el('div', 'menu', `<h1><span>Bertie</span><span>Battles</span></h1>${stripes}<p class="tag">Roos don&#39;t indicate.${G.king ? `<b class="title">${CROWN}Caravan Park King</b>` : ''}</p>`, hud()); const go = (f, solo) => () => { A.audioInit(); A.S.tap(); G.solo = solo; G.trip = solo ? { pack: 0.75, scope: true } : {}; G.go(f); };
    const top = el('div', 'row top', '', h); onTap(el('button', 'btn primary big', 'Start the trip', top), go('pack', false)); const row = el('div', 'row', '', h), sv = store.get('save', null); if (sv && LEFT[sv.name]) onTap(el('button', 'btn big', `Carry on<small>${LEFT[sv.name]}</small>`, top), () => { A.audioInit(); A.S.tap(); G.solo = false; G.trip = sv.trip || {}; G.go(sv.name); }); onTap(el('button', 'btn', 'Just pack', row), go('pack', true)); onTap(el('button', 'btn', 'Just hitch', row), go('hitch', true)); onTap(el('button', 'btn', 'Just drive', row), () => { go('drive', true)(); G.trip = { pack: 0.75, scope: true, just: true }; G.solo = false; }); onTap(el('button', 'btn', 'Just park', row), go('park', true)); onTap(el('button', 'btn', 'Just Dongara', row), () => { go('south', true)(); G.trip = { pack: 0.75, scope: true }; }); const r2 = el('div', 'row', '', h); onTap(el('button', 'btn shedbtn', `The Shed <b>$${G.cash}</b>`, r2), () => { A.audioInit(); A.S.tap(); this.shed(); }); const seat = onTap(el('button', 'btn shedbtn seatbtn', '', r2), () => { A.audioInit(); A.S.tap(); if (G.seat) { G.setSeat(false); tag(); } else this.pitch(tag); }); const tag = () => { seat.innerHTML = `Driver's seat <b>${G.seat ? 'on' : 'off'}</b>`; seat.classList.toggle('on', G.seat); }; tag();
    r2.classList.add('kit'); onTap(el('button', 'btn shedbtn', 'Settings', r2), () => { A.audioInit(); A.S.tap(); this.settings(); });
    const b = store.get('trip', 0); if (b) el('p', 'note', `Best trip: ${b}`, h); const snd = onTap(el('button', 'ic snd', '', hud()), () => { A.audioInit(); A.setMuted(!A.isMuted()); store.set('mute', A.isMuted()); lab(); }); const lab = () => { snd.textContent = A.isMuted() ? 'Sound off' : 'Sound on'; }; lab(); this.news(); G.pad?.menuTag();
  }
  /** A newer version turned up on GitHub: say so, quietly, on the menu. */
  news() { const u = this.G.update; if (!u || $('.news') || !$('.menu')) return; const n = el('div', 'news', `<b>Version ${u.v} is out</b>`, hud()); onTap(el('button', 'btn primary', 'Get it', n), () => { A.S.tap(); open(u.url); }); onTap(el('button', 'btn', 'Later', n), () => { A.S.tap(); this.G.update = null; n.remove(); }); }
  /** What the driver's seat is, and what it's worth. */
  pitch(done) {
    const G = this.G, rows = STAGES.map(e => `<li class="${G.won.includes(e.id) ? 'got' : ''}">${e.how}</li>`).join('');
    card(`${stripes}<h2>Driver's seat</h2><p>See it all from behind the wheel. No view from above and no guide lines, just the windscreen and your mirrors. Drag the view to turn your head. Tap a mirror to make it bigger or put it away.</p><p>Do all three this way and you're crowned <b>Caravan Park King</b>.</p><ul class="badges">${rows}</ul>`, [['Hop in', () => { closeCard(); G.setSeat(true); done(); }, 1], ['Not today', () => closeCard()]]);
  }
  /** Upgrade shop. Tapping a row fits the part to the model as a preview; buying it keeps it. */
  shed(sel) {
    const G = this.G; clearHud(); input.onKey = null; const h = hud(), w = el('div', 'shed', `<div class="shead"><h2>The Shed</h2><b>$${G.cash}</b></div>${stripes}`, h), list = el('div', 'slist', '', w); this.sel = MODS.find(m => m.id === sel) || null;
    const pick = id => { const y = list.scrollTop; A.S.tap(); this.shed(id); $('.slist').scrollTop = y; };
    for (const m of MODS) {
      const own = G.own.includes(m.id), r = el('div', 'mod' + (m.id === sel ? ' sel' : ''), '', list); onTap(el('button', 'minfo', `<b>${m.name}</b><span>${m.does}</span>`, r), () => pick(m.id));
      const short = !own && G.cash < m.price, k = onTap(el('button', 'btn mbuy' + (own ? (G.has(m.id) ? ' fitted' : '') : short ? ' short' : ' primary'), own ? (G.has(m.id) ? 'Fitted' : 'Fit it') : '$' + m.price, r), () => { if (own) { G.toggle(m.id); A.S.ratchet(); } else if (G.buy(m.id)) { A.S.ratchet(); A.S.good(); flash(`${m.name} fitted`, 'good', 1200); } else flash(`$${m.price - G.cash} short. Go for a drive.`, 'bad', 1200); pick(m.id); }); k.setAttribute('aria-label', `${m.name}, ${k.textContent}`);
    }
    onTap(el('button', 'btn sback', 'Back', h), () => { A.S.tap(); this.sel = null; G.fit(); this.exit(); this.enter(); });
    const own = this.sel && G.own.includes(sel); G.fit(this.sel && !own ? sel : null); G.bertie.setCamp(this.sel?.camp ? 1 : 0); this.inShed = true;
  }
  /** Settings: tap a row to change it. */
  settings() {
    if (!this.inShed) this.G.pad.idx.shed = 0; const y = $('.slist')?.scrollTop || 0; clearHud(); input.onKey = null; const h = hud(), w = el('div', 'shed prefs', `<div class="shead"><h2>Settings</h2></div>${stripes}`, h), list = el('div', 'slist', '', w); this.sel = null; this.inShed = true;
    const row = (name, does, label, cls, f) => { const r = onTap(el('div', 'mod', `<div class="minfo"><b>${name}</b><span>${does}</span></div>`, list), f), k = el('button', 'btn mbuy mset ' + cls, label, r); k.setAttribute('aria-label', `${name}, ${label}`); };
    for (const [id, name, does, opts] of SETTINGS) {
      const v = id === 'sound' ? +!A.isMuted() : prefs[id];
      row(name, does[v], opts[v], v ? 'fitted' : '', () => { const n = (v + 1) % opts.length; if (id === 'sound') { A.setMuted(!n); store.set('mute', !n); } else setPref(id, n); if (id === 'music') A.musicVol(); if (id === 'buzz') vibrate(60); A.S.tap(); this.settings(); });
    }
    row('Reset progress', 'Start again from nothing. Your settings stay.', 'Reset', 'wipe', () => { A.S.tap(); this.reset(); });
    onTap(el('button', 'btn sback', 'Back', h), () => { A.S.tap(); this.back(); }); list.scrollTop = y;
  }
  /** Asks twice, then forgets everything but the settings. */
  reset() {
    const G = this.G, keep = ['Keep it all', () => { closeCard(); A.S.tap(); }, 1], bests = [['trip', 'trip'], ['park', 'park'], ['dongara', 'Dongara']].filter(([k]) => store.get(k, 0)), won = G.won.length;
    const lose = [`$${G.cash} in the kitty`, G.own.length ? `${G.own.length} upgrade${G.own.length > 1 ? 's' : ''} from the Shed` : '', bests.length ? `Your best score${bests.length > 1 ? 's' : ''} (${bests.map(([k, n]) => `${n} ${store.get(k, 0)}`).join(', ')})` : '', store.get('save', null) ? 'The trip you left part way' : '', G.king ? 'The Caravan Park King crown' : won ? `${won} of 3 driver's seat wins` : ''].filter(Boolean);
    const last = () => card(`${stripes}<h2>Dead set?</h2><p>There's no getting it back. Not even Kev can fix this one.</p>`, [keep, ['Yep, wipe the lot', () => { closeCard(); G.forget(); A.S.sad(); this.settings(); card(`${stripes}<h2>Clean slate</h2><p>Back to square one. Bertie doesn't mind.</p>`, [['Righto', () => { closeCard(); A.S.tap(); }, 1]]); }]]);
    card(`${stripes}<h2>Reset progress?</h2><p>You'll lose:</p><ul class="lose">${lose.map(l => `<li>${l}</li>`).join('')}</ul>`, [keep, ['Reset it', last]]);
  }
  back() { if (!this.inShed) return false; G.fit(); this.exit(); this.enter(); return true; }
  exit() { this.inShed = false; this.sel = null; this.scene.remove(this.G.shark, this.G.bertie); clearHud(); }
  shedCam(dt) {
    const v = this.sel ? this.sel.view : [-7.6, 3.4, -10.4, 0, 1, -1.2], p = new THREE.Vector3(...v.slice(0, 3)), l = new THREE.Vector3(...v.slice(3)); const s = clamp(1.9 / this.cam.aspect, 0.9, 1.5); p.sub(l).multiplyScalar(s).add(l); p.y = Math.max(p.y, 0.6);
    const side = l.clone().sub(p).cross(new THREE.Vector3(0, 1, 0)).setLength(l.distanceTo(p) * 0.27); l.sub(side); const k = Math.min(1, dt * 4); this.sp.lerp(p, k); this.sl.lerp(l, k); this.cam.position.copy(this.sp); this.cam.lookAt(this.sl); this.ref.set(0, 1, this.sel ? this.sel.view[5] : 0);
  }
  update(dt) { this.t += dt; if (this.G.shed) { this.G.shed = false; this.shed(); } this.roo.tick(this.t, false); if (this.inShed) { this.shedCam(dt); this.sky.follow(this.ref, this.cam); return; } const a = -0.62 + Math.sin(this.t * 0.11) * 0.42, R = 15.5 * clamp(1.9 / this.cam.aspect, 0.9, 1.9); this.ref.set(-1.9 * Math.cos(a), 1.0, 0.4); this.cam.position.set(Math.sin(a) * R, 3.1, -Math.cos(a) * R * 0.92); const right = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); this.cam.lookAt(right.multiplyScalar(3.4 * Math.min(1, this.cam.aspect / 1.9)).add(new THREE.Vector3(0, 1.05, 0.5))); this.sp = this.cam.position.clone(); this.sl = this.cam.position.clone().add(this.cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(R)); this.sky.follow(this.ref, this.cam); }
}

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: DEBUG });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
/** Win all three from the driver's seat, in any order, to be crowned Caravan Park King. It's a title and nothing else. */
const STAGES = [
  { id: 'hitch', how: 'Hitch up and leave the court, 60% neighbourly or better', miss: 'You need 60% neighbourly for it to count.' },
  { id: 'drive', how: 'Drive to Kalbarri', miss: 'Reach Kalbarri for it to count.' },
  { id: 'park', how: 'Back Bertie onto Site 15', miss: 'Get him in the bay yourself for it to count.' },
];
const CROWN = '<svg class="crown" viewBox="0 0 120 80" aria-hidden="true"><path d="M12 66 5 20l27 20L60 6l28 34 27-20-7 46z" fill="#f0b63c" stroke="#8a5a12" stroke-width="4" stroke-linejoin="round"/><path d="M12 66h96v10H12z" fill="#d9962a" stroke="#8a5a12" stroke-width="4" stroke-linejoin="round"/><circle cx="60" cy="50" r="7" fill="#c33a2b"/><circle cx="33" cy="54" r="5" fill="#7ab52e"/><circle cx="87" cy="54" r="5" fill="#7ab52e"/></svg>';
/* global VERSION */
const G = { renderer, version: VERSION, weak: 0, trip: {}, solo: false, scenes: {}, cur: null, dt: 0.016, auto: null, paused: false,
  // upgrades: cash earned from each stage, spent in the Shed
  cash: store.get('cash', 0), own: store.get('own', []), off: store.get('off', []),
  has(id) { return G.own.includes(id) && !G.off.includes(id); },
  // driver's seat: the stages won using only the mirrors
  seat: store.get('seat', false), won: store.get('elite', []), rode: false, get king() { return STAGES.every(e => G.won.includes(e.id)); },
  panes(v) { if (v) store.set('panes', v); return v || store.get('panes', {}); },
  setSeat(v) { G.seat = v; store.set('seat', v); },
  /** Call at the end of a stage. Returns a line for the results card. */
  honour(k, won) { if (!G.rode) return ''; const E = STAGES.find(q => q.id === k), line = (t, no) => `<p class="elite${no ? ' no' : ''}"><b>Driver's seat.</b> ${t}</p>`; if (!won) return line(E.miss, 1); if (G.king) return line('The King\'s still got it.'); if (!G.won.includes(k)) { G.won.push(k); store.set('elite', G.won); } return line(G.king ? 'That\'s all three. Someone\'s gone to get the crown.' : `${G.won.length} of 3 done. Win all three to be crowned Caravan Park King.`); },
  /** The coronation, once, before moving on from the third win. */
  crown(then) { store.set('crowned', true); A.S.cheer(); setTimeout(A.S.good, 500); card(`<div class="king">${CROWN}<h2>Caravan Park King</h2></div><p>Hitched, driven and parked from behind the wheel, with nothing but mirrors. The blokes have put down their stubbies. One of them saluted.</p>`, [['Long live the King', () => { closeCard(); then && then(); }, 1]]); },
  earn(n) { n = Math.round(n * (G.has('solar') ? 1.15 : 1)); G.cash += n; store.set('cash', G.cash); return n; },
  buy(id) { const m = MODS.find(q => q.id === id); if (G.own.includes(id) || G.cash < m.price) return false; G.cash -= m.price; G.own.push(id); store.set('cash', G.cash); store.set('own', G.own); G.fit(); return true; },
  toggle(id) { G.off = G.off.includes(id) ? G.off.filter(q => q !== id) : [...G.off, id]; store.set('off', G.off); G.fit(); },
  fit(extra) { G.setMods([...MODS.map(m => m.id).filter(G.has), ...(extra ? [extra] : [])]); },
  best(k, v) { const b = Math.max(v, store.get(k, 0)); store.set(k, b); return b; },
  /** Do f in ms, but only if this go at the stage is still on, and never while something's covering the screen. */
  later(ms, f) { const run = G.run, t = () => { if (G.run !== run) return; if (G.paused || G.pad?.open || document.hidden) setTimeout(t, 150); else f(); }; setTimeout(t, ms); }, run: 0,
  /** Forget everything that's been earned. Settings, mirror positions and the controller's setup stay. */
  forget() { for (const [k, v] of Object.entries({ cash: 0, own: [], off: [], seat: false, elite: [], crowned: false, save: null, trip: 0, park: 0, dongara: 0 })) store.set(k, v); G.cash = 0; G.own = []; G.off = []; G.won = []; G.seat = G.rode = false; G.trip = {}; G.fit(); },
  /** Remember how far the trip has got, so it can be carried on from the menu. */
  keep(name) { if (!G.solo && !G.trip.just) store.set('save', { name, trip: G.trip }); },
  /** Scrap this go and have another: from the last town if you're on the road. */
  again() { const c = G.cur; G.run++; G.paused = false; c.exit(); c.enter(c.cp > 0 ? { from: c.cp } : undefined); },
  go(name) { if (G.cur && G.king && !store.get('crowned', false)) return G.crown(() => G.go(name)); const run = ++G.run; if (name === 'menu') { if (G.name === 'dongara' && G.cur?.end === 1 && !G.solo) store.set('save', null); } else if (name !== 'pack') G.keep(name); G.cur && G.cur.exit(); $('#wipe').classList.add('on'); const f = () => { if (G.run !== run) return; const C = { menu: Menu, pack: Pack, hitch: Hitch, drive: Drive, park: Park, south: South, dongara: Dongara }[name]; G.cur = G.scenes[name] ||= new C(G); G.name = name; G.rode = G.seat; resize(); G.cur.enter(); requestAnimationFrame(() => $('#wipe').classList.remove('on')); }; G.cur = null; clearHud(); DEBUG ? f() : setTimeout(f, 260); },
  pause() { if (G.paused || !G.cur || G.name === 'menu' || $('#modal').classList.contains('open')) return; G.paused = true; A.quiet(); card(`${stripes}<h2>Smoko</h2><p>Paused. Stretch the legs, check the straps.</p>`, [['Keep going', () => { closeCard(); G.paused = false; }, 1], ['Start again', () => { closeCard(); G.again(); }], ['Main menu', () => { closeCard(); G.paused = false; G.go('menu'); }], [A.isMuted() ? 'Sound on' : 'Sound off', e => { A.setMuted(!A.isMuted()); store.set('mute', A.isMuted()); e.target.textContent = A.isMuted() ? 'Sound on' : 'Sound off'; }], ...(G.pad?.dev.size ? [['Controller', () => G.pad.ask()]] : [])]); },
};
let dpr = Math.min(devicePixelRatio || 1, 2), slow = 0, seen = 0;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h); if (G.cur) { G.cur.cam.aspect = w / h; G.cur.cam.updateProjectionMatrix(); } document.body.classList.toggle('tall', h > w); }
addEventListener('resize', resize);
function step(dt) { G.dt = dt; G.pad.poll(dt); if (G.cur && !G.paused && !G.pad.open) G.cur.update(dt); }
const render = () => { const c = G.cur; if (!c) return; const s = !!c.inSeat; if (s !== G.sat) { G.sat = G.cab.on = s; document.body.classList.toggle('inseat', s); } if (s) G.cab.render(renderer, c.scene, c.cam, c.rear); else renderer.render(c.scene, c.cam); };
let last = 0; function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (raw > 0.5) return; const dt = Math.min(0.05, raw); step(dt); render();
  // drop resolution, then shadows, if the phone can't hold about 40 fps
  if (G.cur && !G.paused && G.cur.live !== false) { seen++; if (raw > 0.026) slow++; if (seen >= 150) { if (slow > 75) { if (dpr > 1) { dpr = Math.max(1, dpr - 0.35); resize(); } else if (renderer.shadowMap.enabled && G.weak++ > 0) { renderer.shadowMap.enabled = false; G.cur.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } else G.weak ??= 1; } seen = slow = 0; } }
}
async function boot() {
  await Promise.all(['64px "Spicy Rice"', '600 40px "Barlow Condensed"', '700 40px "Barlow Condensed"'].map(f => document.fonts.load(f, 'Bertie 1.5'))).catch(() => {});
  $('#stage').append(renderer.domElement); A.setMuted(store.get('mute', false)); G.shark = makeShark(); G.bertie = makeBertie(); G.setMods = fitMods(G.shark, G.bertie); G.cab = new Cab(G); G.pad = new Pad(G); G.fit(); resize(); G.go('menu'); if (G.king && !store.get('crowned', false)) G.crown(() => G.go('menu')); $('#boot').remove(); newer().then(u => { G.update = u; if (u && G.name === 'menu' && !G.cur?.inShed) G.cur?.news(); }); if (!DEBUG) requestAnimationFrame(loop);
}
addEventListener('pointerdown', () => A.audioInit(), { once: true }); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) { G.pause(); A.suspend(); } else A.resume(); });
window.gamePause = () => { G.pad?.clear(); G.pause(); A.suspend(); };
window.gameBack = () => { if (G.pad?.open) { G.pad.choose(G.pad.live ? 'pad' : 'touch'); return true; } if (G.name === 'menu') { if ($('#modal').classList.contains('open')) { closeCard(); return true; } return G.cur?.back?.() ?? false; } if (G.paused) { closeCard(); G.paused = false; return true; } if ($('#modal').classList.contains('open')) { closeCard(); G.go('menu'); return true; } G.pause(); return true; };
if (DEBUG) Object.assign(window, { TOUR, COUPLE, STREET: [...Object.values(PAVED), ...OWN], G, SPOTS, step, render, THREE, P, rigBoxes, LAP, servos: () => SERVOS });
window.ready = boot().catch(e => { const b = $('#boot'); if (b) b.textContent = 'Could not start 3D graphics. Update Android System WebView or Chrome, then try again.'; console.error(e.stack || e); });
