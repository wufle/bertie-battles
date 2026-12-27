// All sound is synthesised, so the game ships without audio files.
import { prefs } from './prefs.js';
let ctx, master, music, sfx, eng, pet, petF, road, wind, engF, roadF, muted = false, noiseBuf;
export function audioInit() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; const lim = ctx.createDynamicsCompressor(); master.connect(lim); lim.connect(ctx.destination);
  sfx = ctx.createGain(); sfx.connect(master); music = ctx.createGain(); music.gain.value = 0.0; music.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f) => { const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0; n.connect(q); q.connect(g); g.connect(sfx); n.start(); return [g, q]; };
  [road, roadF] = loop('lowpass', 300); [wind] = loop('bandpass', 900);
  eng = ctx.createGain(); eng.gain.value = 0; engF = [1, 1.5, 2.01].map((m, i) => { const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = 80 * m; const g = ctx.createGain(); g.gain.value = [0.5, 0.25, 0.18][i]; o.connect(g); g.connect(eng); o.start(); o.m = m; return o; }); eng.connect(sfx);
  petF = ctx.createOscillator(); petF.type = 'sawtooth'; petF.frequency.value = 50; const pl = ctx.createBiquadFilter(); pl.type = 'lowpass'; pl.frequency.value = 260; pet = ctx.createGain(); pet.gain.value = 0; petF.connect(pl); pl.connect(pet); pet.connect(sfx); petF.start(); // the petrol engine, silent in EV mode
  tune();
}
export const setMuted = m => { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05); };
export const isMuted = () => muted;
export const suspend = () => ctx && ctx.suspend(); export const resume = () => ctx && ctx.resume();
export function drive(v, throttle, rough, petrol = 0) { // v in m/s
  if (!ctx) return; const t = ctx.currentTime; pet.gain.setTargetAtTime(petrol && v > 0.2 ? 0.05 + throttle * 0.07 : 0, t, 0.25); petF.frequency.setTargetAtTime(44 + v * 0.9 + throttle * 26, t, 0.3); for (const o of engF) o.frequency.setTargetAtTime((70 + v * 9) * o.m, t, 0.1);
  eng.gain.setTargetAtTime(v > 0.2 ? 0.02 + throttle * 0.035 : 0, t, 0.15); road.gain.setTargetAtTime(Math.min(0.24, v * 0.0052) * (rough ? 2.2 : 1), t, 0.1); roadF.frequency.setTargetAtTime(rough ? 900 : 180 + v * 9, t, 0.1); wind.gain.setTargetAtTime(Math.min(0.05, v * v * 0.00003), t, 0.2);
}
export const quiet = () => drive(0, 0, false);
let level = 0; export const musicVol = (v = level) => { level = v; if (music) music.gain.setTargetAtTime(prefs.music ? v : 0, ctx.currentTime, prefs.music ? 0.6 : 0.1); };
function tone(f, dur, { type = 'sine', vol = 0.2, to = f, at = 0, atk = 0.005 } = {}) { if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(sfx); o.start(t); o.stop(t + dur + 0.05); }
function hiss(dur, { f = 800, vol = 0.3, q = 0.8, to = f, at = 0, type = 'bandpass' } = {}) { if (!ctx) return; const t = ctx.currentTime + at, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noiseBuf; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); n.connect(b); b.connect(g); g.connect(sfx); n.start(t, Math.random()); n.stop(t + dur); }
/**
 * A pair (or more) of horn diaphragms: buzzy sawtooths driven hard, with the nasal 2 to 3 kHz honk of a metal trumpet, a quick pitch scoop as they wind up, and a slap of echo off the scenery.
 * Returns a function that lets go of the button. ac and out are only passed by the sound test.
 */
export function honk(notes, { vol = 0.24, nasal = 2500, low = 260, scoop = 0.92, attack = 0.012, wind = 0.045, release = 0.07 } = {}, ac = ctx, out = sfx) {
  if (!ac) return () => {}; const t = ac.currentTime, F = (type, f, g = 0, q = 0.8) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = g; b.Q.value = q; return b; };
  const mix = ac.createGain(), sh = ac.createWaveShaper(), env = ac.createGain(), c = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; c[i] = Math.tanh(x * 2.6 + 0.35) - 0.3; } sh.curve = c; sh.oversample = '2x'; mix.gain.value = 0.55 / notes.length;
  const osc = []; for (const f of notes) for (const d of [-4, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.setValueAtTime(f * scoop, t); o.frequency.exponentialRampToValueAtTime(f, t + wind); o.connect(mix); o.start(t); osc.push(o); }
  let n = mix; for (const b of [sh, F('highpass', low), F('peaking', 1150, 4, 1.2), F('peaking', nasal, 11, 1.6), F('lowpass', 6200, 0, 0.6), env]) { n.connect(b); n = b; } env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(vol * 1.12, t + attack); env.gain.setTargetAtTime(vol, t + attack, 0.05); env.connect(out);
  for (const [d, g] of [[0.12, 0.17], [0.27, 0.08]]) { const D = ac.createDelay(0.5), k = ac.createGain(), l = F('lowpass', 1700); D.delayTime.value = d; k.gain.value = g; env.connect(D); D.connect(l); l.connect(k); k.connect(out); }
  let off = false; return (at = ac.currentTime) => { if (off) return; off = true; at = Math.max(at, t + 0.13); env.gain.setTargetAtTime(0, at, release / 3); for (const o of osc) { o.frequency.setTargetAtTime(o.frequency.value * 0.97, at, 0.04); o.stop(at + release * 4); } };
}
export const HORN = [408, 512], AIRHORN = [[185, 233, 277, 370], { vol: 0.26, nasal: 1500, low: 130, scoop: 0.86, attack: 0.05, wind: 0.16, release: 0.22 }];
let held; /** The driver leaning on the horn: starts on press, stops on release. */
export const hornDown = () => { hornUp(); held = honk(HORN); }; export const hornUp = () => { held && held(); held = null; };
export const S = {
  kid: i => { const b = i ? 760 : 900; for (let j = 0; j < 4; j++) { const f = b * [1, 1.18, 1.05, 1.4][j]; tone(f, j === 3 ? 0.3 : 0.11, { type: 'triangle', vol: 0.09, to: f * (j === 3 ? 0.8 : 1.1), at: j * 0.13, atk: 0.015 }); } },
  scream: () => { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const f = 640 + Math.random() * 260, d = i === n - 1 ? 0.42 : 0.15; tone(f, d, { type: 'sawtooth', vol: 0.05, to: f * (i === n - 1 ? 1.35 : 0.85), at: i * 0.17, atk: 0.02 }); tone(f * 2.02, d, { type: 'triangle', vol: 0.03, to: f * 2.4, at: i * 0.17, atk: 0.02 }); } },
  tap: () => tone(520, 0.07, { vol: 0.12, to: 700 }), good: () => { tone(660, 0.12, { vol: 0.16 }); tone(990, 0.2, { vol: 0.16, at: 0.09 }); }, place: () => { hiss(0.09, { f: 300, vol: 0.5 }); tone(180, 0.1, { vol: 0.25, to: 90 }); }, nope: () => tone(170, 0.2, { type: 'square', vol: 0.07, to: 120 }),
  toot: () => ctx && honk(HORN)(ctx.currentTime + 0.14), lean: () => ctx && honk(HORN)(ctx.currentTime + 1.5),
  horn: () => ctx && honk(HORN)(ctx.currentTime + 0.32), truck: () => ctx && honk(...AIRHORN)(ctx.currentTime + 1.1),
  mode: ev => { tone(ev ? 440 : 660, 0.14, { vol: 0.13, to: ev ? 880 : 330 }); }, lowfuel: () => { for (const a of [0, 0.22]) tone(880, 0.13, { type: 'triangle', vol: 0.16, at: a }); }, pump: () => hiss(0.05, { f: 420, vol: 0.16 }),
  crash: () => { hiss(0.6, { f: 1500, to: 200, vol: 0.8 }); tone(90, 0.4, { vol: 0.6, to: 35 }); for (let i = 0; i < 4; i++) tone(900 + Math.random() * 1500, 0.18, { type: 'triangle', vol: 0.06, at: 0.05 + i * 0.07 }); },
  /** p: 0 to 1, how hard. Bang, then tearing metal, then bits landing. */
  impact: (p = 1) => { tone(74, 0.5 + p * 0.4, { vol: 0.5 + p * 0.4, to: 24, atk: 0.002 }); tone(148, 0.16, { type: 'square', vol: 0.16 * p, to: 40, atk: 0.002 }); hiss(0.09, { f: 3400, vol: 0.9 * p, q: 0.3 }); hiss(0.7 + p * 0.5, { f: 1100, to: 140, vol: 0.55 + p * 0.45, q: 0.4 }); for (let i = 0; i < 5 + p * 9; i++) { const at = 0.02 + Math.random() * 0.55 * (0.5 + p); hiss(0.05 + Math.random() * 0.12, { f: 500 + Math.random() * 2600, vol: 0.4 * p + 0.1, q: 3 + Math.random() * 5, at }); tone(190 + Math.random() * 520, 0.09, { type: 'sawtooth', vol: 0.045 * p, to: 120, at }); } },
  glass: (n = 14) => { hiss(0.22, { f: 5200, vol: 0.35, q: 0.7 }); for (let i = 0; i < n; i++) tone(2300 + Math.random() * 4200, 0.05 + Math.random() * 0.16, { type: 'triangle', vol: 0.035, at: 0.03 + Math.random() ** 2 * 1.1 }); },
  meat: (p = 1) => { if (!prefs.gore) { S.boing(); return; } tone(92, 0.3, { vol: 0.75 * p, to: 30, atk: 0.002 }); hiss(0.16, { f: 340, to: 120, vol: 0.8 * p, q: 0.5 }); hiss(0.1, { f: 1500, vol: 0.3 * p, q: 1.2, at: 0.02 }); tone(230, 0.08, { type: 'square', vol: 0.06, to: 90, at: 0.015 }); },
  screech: (d = 1) => { for (const [f, k] of [[820, 0.05], [1190, 0.035], [1010, 0.03]]) tone(f * (0.95 + Math.random() * 0.1), d, { type: 'sawtooth', vol: k, to: f * 0.62, atk: 0.03 }); hiss(d, { f: 1500, to: 850, vol: 0.28, q: 3 }); },
  scrape: (d = 0.5) => { hiss(d, { f: 2300, to: 1300, vol: 0.4, q: 5 }); hiss(d, { f: 760, to: 420, vol: 0.35, q: 4 }); }, steam: () => hiss(2.6, { f: 5200, to: 3000, vol: 0.13, q: 0.5 }), stuck: () => ctx && honk([392, 494], { vol: 0.09 })(ctx.currentTime + 2.6),
  alarm: () => { for (const [f, at] of [[1180, 0], [880, 0.3]]) tone(f, 0.26, { type: 'square', vol: 0.03, at }); },
  woof: () => { for (const at of [0, 0.2]) { tone(330, 0.11, { type: 'sawtooth', vol: 0.09, to: 170, at }); hiss(0.08, { f: 900, vol: 0.12 }); } }, bell: () => { for (const at of [0, 0.13]) tone(2100, 0.25, { type: 'triangle', vol: 0.07, at }); }, splosh: () => { hiss(0.7, { f: 900, to: 180, vol: 0.55 }); tone(150, 0.3, { vol: 0.4, to: 50 }); },
  thud: () => { tone(110, 0.22, { vol: 0.5, to: 45 }); hiss(0.14, { f: 500, vol: 0.35 }); }, boing: () => { tone(160, 0.16, { type: 'triangle', vol: 0.3, to: 520 }); tone(520, 0.35, { type: 'triangle', vol: 0.2, to: 190, at: 0.14 }); }, whoosh: () => hiss(0.8, { f: 300, to: 1400, vol: 0.4, q: 0.5 }), radio: () => { hiss(0.12, { f: 2600, vol: 0.12 }); tone(1300, 0.06, { type: 'square', vol: 0.03, at: 0.1 }); },
  pie: () => [523, 659, 784].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.18, at: i * 0.07 })), camera: () => { hiss(0.05, { f: 4000, vol: 0.5 }); tone(1800, 0.05, { vol: 0.1, at: 0.05 }); }, ratchet: () => { for (let i = 0; i < 7; i++) hiss(0.03, { f: 1800, vol: 0.25, at: i * 0.07 }); }, beep: () => tone(980, 0.08, { type: 'square', vol: 0.035 }),
  laugh: () => { for (let i = 0; i < 5; i++) tone(230 - i * 14, 0.12, { type: 'sawtooth', vol: 0.05, at: i * 0.15, to: 150 }); }, cheer: () => { hiss(1.3, { f: 900, to: 1500, vol: 0.22, q: 0.4 }); [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.12, at: i * 0.1 })); },
  kooka: () => { for (let i = 0; i < 11; i++) { const k = i < 3 ? 420 : 640; tone(k + (i % 2) * 130, 0.1, { type: 'triangle', vol: 0.05, at: i * 0.105, to: k * 1.35 }); } }, galah: () => { for (let i = 0; i < 4; i++) tone(1500, 0.12, { type: 'sawtooth', vol: 0.03, at: i * 0.1, to: 900 }); },
  sad: () => [392, 370, 349, 262].forEach((f, i) => tone(f, 0.32, { type: 'triangle', vol: 0.15, at: i * 0.24 })),
};
/** An easy-going plucked road tune, rendered once and looped. */
async function tune() {
  const bpm = 104, beat = 60 / bpm, bars = 8, len = bars * 4 * beat, sr = 22050, OC = window.OfflineAudioContext; if (!OC) return; const n = Math.floor(len * sr), out = new Float32Array(n);
  const pluck = (f, t, dur, vol, bright = 0.5) => { const p = Math.max(2, Math.round(sr / f)), b = new Float32Array(p); for (let i = 0; i < p; i++) b[i] = (Math.random() * 2 - 1); let a = Math.floor(t * sr), last = 0; const N = Math.floor(dur * sr); for (let i = 0; i < N; i++) { const k = i % p, v = b[k]; last = b[k] = (v * bright + last * (1 - bright)) * 0.5 + (v + b[(k + 1) % p]) * 0.249; out[(a + i) % n] += v * vol * Math.min(1, (N - i) / 900); } };
  const chord = { G: [98, 196, 247, 294, 392], C: [131, 196, 262, 330, 392], D: [147, 220, 294, 370, 440], E: [82, 165, 247, 330, 392] }, prog = ['G', 'G', 'C', 'G', 'E', 'C', 'D', 'G'];
  const lead = [[0, 494], [1, 587], [1.5, 494], [2.5, 440], [3, 392], [8, 659], [9, 587], [10, 494], [11, 392], [16, 494], [17, 587], [17.5, 659], [19, 587], [20, 659], [21, 587], [22, 440], [24, 440], [25, 494], [26, 440], [27, 370], [28, 392]];
  prog.forEach((c, b) => { const N = chord[c], t0 = b * 4 * beat; for (const k of [0, 2]) pluck(k ? N[0] * 1.5 : N[0], t0 + k * beat, beat * 1.8, 0.3, 0.3); for (const k of [1, 1.5, 3, 3.5]) N.slice(1).forEach((f, i) => pluck(f, t0 + k * beat + i * 0.012, beat * 0.9, 0.07, 0.6)); });
  lead.forEach(([t, f]) => pluck(f, t * beat, beat * 1.6, 0.17, 0.75)); for (let i = 0; i < bars * 8; i++) { const a = Math.floor(i * beat / 2 * sr); for (let j = 0; j < 700; j++) out[(a + j) % n] += (Math.random() * 2 - 1) * 0.022 * (i % 2 ? 1 : 0.45) * (1 - j / 700); }
  const buf = ctx.createBuffer(1, n, sr); buf.copyToChannel(out, 0); const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(music); s.start();
}
