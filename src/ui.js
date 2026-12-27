// DOM overlay helpers and touch controls.
import { prefs } from './prefs.js';
export const $ = s => document.querySelector(s);
export const el = (tag, cls = '', html = '', parent) => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; parent && parent.append(e); return e; };
export const hud = () => $('#hud');
export function clearHud() { hud().innerHTML = ''; hud().classList.remove('ended'); }
export function onTap(e, f) { e.addEventListener('click', ev => { ev.stopPropagation(); f(ev); }); return e; }
export const vibrate = ms => { try { prefs.buzz && navigator.vibrate && navigator.vibrate(ms); } catch { /* unsupported */ } };

export const input = { steer: 0, go: false, brake: false, keys: {}, target: 0, pad: null, words: t => t, wantBrake: false, wantGo: false };
addEventListener('keydown', e => { input.keys[e.key] = true; input.onKey && !e.repeat && input.onKey(e.key); if (/^Arrow| /.test(e.key) && document.activeElement?.tagName !== 'BUTTON') e.preventDefault(); });
addEventListener('keyup', e => { input.keys[e.key] = false; });
addEventListener('blur', () => { input.keys = {}; input.go = input.brake = false; input.target = 0; });

/** Steering wheel pad (left thumb) plus two pedals (right thumb). */
export function controls({ go = 'GO', brake = 'BRAKE' } = {}) {
  input.steer = input.target = 0; input.go = input.brake = false;
  const pad = el('div', 'steer', `<svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="50" fill="none" stroke="#17130f" stroke-width="13"/><circle r="50" fill="none" stroke="#e9dfbd" stroke-width="3" opacity=".55"/><path d="M-46 -6 Q0 -16 46 -6 L46 8 Q18 6 12 46 L-12 46 Q-18 6 -46 8Z" fill="#17130f"/><circle r="13" fill="#ec6a1c"/></svg><i></i>`, hud());
  const wheel = pad.querySelector('svg'); let id = null, x0 = 0;
  pad.addEventListener('pointerdown', e => { id = e.pointerId; x0 = e.clientX; pad.setPointerCapture(id); pad.classList.add('on'); });
  pad.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const w = Math.min(120, innerWidth * 0.13); input.target = Math.max(-1, Math.min(1, (e.clientX - x0) / w)); });
  const up = e => { if (e.pointerId === id) { id = null; input.target = 0; pad.classList.remove('on'); } }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  const pedal = (cls, label, key) => { const b = el('button', 'pedal ' + cls, `<span>${label}</span>`, hud()); const s = v => e => { e.preventDefault(); input[key] = v; b.classList.toggle('on', v); }; b.addEventListener('pointerdown', e => { try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } s(true)(e); }); b.addEventListener('pointerup', s(false)); b.addEventListener('pointercancel', s(false)); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
  const B = pedal('brake', brake, 'brake'), G = pedal('go', go, 'go');
  return { pad, G, B, tick(dt, rate = 6) { const k = input.keys; let t = input.target; if (k.ArrowLeft || k.a) t = -1; if (k.ArrowRight || k.d) t = 1; const p = input.pad; if (p?.steer) t = p.steer; input.steer += (t - input.steer) * Math.min(1, dt * rate); wheel.style.transform = `rotate(${input.steer * 110}deg)`; input.wantGo = input.go || !!(k.ArrowUp || k.w || p?.go); input.wantBrake = input.brake || !!(k.ArrowDown || k.s || p?.brake); return { steer: input.steer, go: input.wantGo, brake: input.wantBrake, gas: p?.go && !input.go ? p.gas : undefined }; } }; // gas: 0 to 1 from a controller's trigger; none from a button, which is all or nothing
}
let flashT; export function flash(text, cls = '', ms = 1300) { let f = $('#flash'); f.className = 'show ' + cls; f.innerHTML = input.words(text); clearTimeout(flashT); flashT = setTimeout(() => { f.className = ''; }, ms); }
/** Full-screen card. buttons: [[label, fn, primary]] */
export function card(html, buttons = [], cls = '') { const m = $('#modal'); m.className = 'open ' + cls; m.innerHTML = ''; const c = el('div', 'card', input.words(html), m), row = el('div', 'row', '', c); for (const [t, f, p] of buttons) onTap(el('button', 'btn' + (p ? ' primary' : ''), t, row), f); return c; }
export function closeCard() { const m = $('#modal'); m.className = ''; m.innerHTML = ''; }
export const stripes = '<div class="stripes"><i></i><i></i><i></i></div>';
