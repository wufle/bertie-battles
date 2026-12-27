// Bertie 1.5: retro pop-top, measured off Russell's photo.
// Local space: metres, origin at the tow coupling, forward -Z, right (driver's side) +X.
import { THREE, tidy, Builder, grid, rbox, box, cyl, sph, tube, extrude, roundPoly, rectPts, lerp, clamp, std, tex, canvas, rr, M, shape, xf, outward, tess } from '../lib.js';
import { wheelGeo } from './shark.js';

const L = 4.9, H = 1.72, Y0 = 0.50, W = 2.12, NOSE = 1.28;      // body length, height, floor height, width, coupling-to-body
const R = 0.335, AXLE = 0.50;                                    // wheel radius, axle position as a fraction from the rear
const zOf = u => NOSE + (1 - u) * L;                             // u: 0 rear .. 1 front (left-to-right in the photo)
const yOf = v => Y0 + (1 - v) * H;                               // v: 0 top .. 1 bottom
export const BERTIE = { axleZ: zOf(AXLE), rearZ: zOf(0), frontZ: NOSE, width: W, length: L, top: Y0 + H, r: R };

const C = { white: '#fbf9f3', yellow: '#f6c544', orange: '#ec6a1c', lime: '#a9bd45', trim: '#4a3d38', ink: '#2c3238' };
const BAND = { yellow: 0.475, orange: 0.565, lime: 0.645 };
// silhouette in (u, v), clockwise from top rear
const OUT = [[0.028, 0], [0.945, 0], [1, 0.60], [0.930, 1], [0.082, 1], [0, 0.78], [0, 0.55]];
const RAD = [0.034, 0.05, 0.004, 0.012, 0.012, 0.01, 0.01];
const px = 2048, py = Math.round(px * H / L);

function bands(c, w, h) {
  const f = (a, b, col) => { c.fillStyle = col; c.fillRect(0, a * h, w, (b - a) * h + 1); };
  f(0, BAND.yellow, C.white); f(BAND.yellow, BAND.orange, C.yellow); f(BAND.orange, BAND.lime, C.orange); f(BAND.lime, 1, C.lime);
}
function ribs(c, w, h, a = 1) {
  const n = 19;
  for (let i = 1; i < n; i++) { const y = i / n * h;
    c.fillStyle = `rgba(40,30,20,${0.17 * a})`; c.fillRect(0, y, w, h * 0.0045); c.fillStyle = `rgba(255,255,255,${0.35 * a})`; c.fillRect(0, y + h * 0.0045, w, h * 0.004);
    c.fillStyle = `rgba(40,30,20,${0.045 * a})`; c.fillRect(0, y - h * 0.012, w, h * 0.012); }
}
function grime(c, w, h, seed = 7) {
  let a = seed; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const g = c.createLinearGradient(0, h * 0.72, 0, h); g.addColorStop(0, 'rgba(150,84,40,0)'); g.addColorStop(1, 'rgba(150,84,40,.26)'); c.fillStyle = g; c.fillRect(0, h * 0.7, w, h * 0.3);
  for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(90,70,50,${r() * 0.07})`; c.fillRect(r() * w, r() * h * 0.5, 2 + r() * 2, r() * h * 0.16); }
}
const bumpTex = () => tex(16, 1024, (c, w, h) => { c.fillStyle = '#999'; c.fillRect(0, 0, w, h);
  for (let i = 1; i < 19; i++) { const y = i / 19 * h, g = c.createLinearGradient(0, y - 12, 0, y + 9); g.addColorStop(0, '#999'); g.addColorStop(0.55, '#fff'); g.addColorStop(0.75, '#222'); g.addColorStop(1, '#999'); c.fillStyle = g; c.fillRect(0, y - 12, w, 21); } }, { srgb: false });

function sideTexture(door) {
  return tex(px, py, (c, w, h) => {
    bands(c, w, h); ribs(c, w, h, 0.62); grime(c, w, h, door ? 11 : 7);
    c.fillStyle = C.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    // On the kerb side the texture runs front-to-rear, so the name still sits up at the nose.
    const name = door ? 'Bertie' : 'Bertie 1.5'; c.save(); c.translate((door ? 0.476 : 0.897) * w, (door ? 0.46 : 0.462) * h); c.font = `${h * 0.105}px "Spicy Rice"`; const k = (door ? 0.086 : 0.112) * w / c.measureText(name).width; c.scale(k, 1); c.fillText(name, 0, 0); c.restore();
    if (door) { // sunburst rising off the yellow band, then the little beach scene by the door
      c.save(); c.translate(0.768 * w, BAND.yellow * h); c.fillStyle = '#edc531'; c.beginPath(); c.arc(0, 0, 0.115 * h, Math.PI, 0); c.fill(); for (let i = 0; i < 13; i++) { c.save(); c.rotate((i - 6) * 0.232); const L0 = (i % 2 ? 0.27 : 0.32) * h; c.beginPath(); c.moveTo(-0.011 * h, -0.14 * h); c.lineTo(0.011 * h, -0.14 * h); c.lineTo(0.019 * h, -L0); c.lineTo(-0.019 * h, -L0); c.fill(); c.restore(); } c.restore(); decals(c, 0.082 * w, 0.47 * h, h * 0.085); }
    c.strokeStyle = 'rgba(70,80,20,.35)'; c.lineWidth = 3;
    if (!door) { rr(c, 0.66 * w, 0.70 * h, 0.11 * w, 0.13 * h, 8); c.stroke(); rr(c, 0.17 * w, 0.75 * h, 0.08 * w, 0.1 * h, 8); c.stroke(); }
  });
}
/** Caravan, setting sun and beach umbrella, as on the real van. */
function decals(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = c.strokeStyle = C.ink; c.lineWidth = 0.05; rr(c, 0, -0.72, 1.15, 0.58, 0.2); c.fill(); c.fillStyle = '#fbf9f3'; c.fillRect(0.14, -0.58, 0.28, 0.2); c.fillRect(0.72, -0.58, 0.28, 0.2); c.fillStyle = C.ink; c.beginPath(); c.arc(0.55, -0.12, 0.12, 0, 7); c.fill(); c.fillRect(-0.25, -0.2, 0.3, 0.05);
  c.beginPath(); c.arc(1.95, -0.05, 0.3, Math.PI, 0); c.fill(); for (let i = 0; i < 7; i++) { const a = Math.PI + i * Math.PI / 6; c.beginPath(); c.moveTo(1.95 + Math.cos(a) * 0.38, -0.05 + Math.sin(a) * 0.38); c.lineTo(1.95 + Math.cos(a) * 0.52, -0.05 + Math.sin(a) * 0.52); c.stroke(); } c.beginPath(); c.arc(3.0, -0.42, 0.36, Math.PI, 0); c.fill(); c.beginPath(); c.moveTo(3, -0.5); c.lineTo(3.08, 0); c.stroke(); c.restore();
}
function endTexture(front) {
  return tex(1024, 1024, (c, w, h) => {
    bands(c, w, h); ribs(c, w, h, 0.62);
    if (front) { // alloy checker plate across the bottom, name badge across the top
      const y0 = 0.66 * h; c.fillStyle = '#aeb2b4'; c.fillRect(0, y0, w, h - y0); for (let j = 0; j < 22; j++) for (let i = 0; i < 44; i++) { c.save(); c.translate((i + 0.5) * w / 44, y0 + (j + 0.5) * (h - y0) / 22); c.rotate((i + j) % 2 ? 0.7 : -0.7); c.fillStyle = '#d9dcdd'; c.fillRect(-9, -2.6, 18, 5.2); c.fillStyle = 'rgba(40,45,50,.45)'; c.fillRect(-9, 2.6, 18, 2); c.restore(); }
      c.save(); c.translate(w / 2, 0.088 * h); c.transform(1.5, 0, -0.22, 1, 0, 0); c.fillStyle = '#2a4152'; c.font = '700 66px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('VISCOUNT', 0, 0); c.restore(); }
    grime(c, w, h, front ? 23 : 31);
    if (!front) { c.fillStyle = C.ink; c.textAlign = 'center';
      c.save(); c.translate(w / 2, 0.772 * h); c.font = `${h * 0.125}px "Spicy Rice"`; c.scale(1.2, 1); c.fillText('Bertie 1.5', 0, 0); c.restore();
      c.font = `italic 600 ${h * 0.04}px "Barlow Condensed"`; c.fillText('KALBARRI OR BUST', w / 2, 0.828 * h);
      // travel stickers
      const st = (x, y, r, bg, t, fg = '#fff', rot = 0) => { c.save(); c.translate(x * w, y * h); c.rotate(rot); c.fillStyle = bg; c.beginPath(); c.arc(0, 0, r * w, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); c.fillStyle = fg; c.font = `700 ${r * w * 0.56}px "Barlow Condensed"`; c.fillText(t, 0, r * w * 0.2); c.restore(); };
      st(0.115, 0.13, 0.05, '#c8452c', 'WAVE', '#fff', -0.2); st(0.105, 0.26, 0.042, '#1c6f7d', 'UHF 40', '#fff', 0.15); st(0.89, 0.14, 0.05, '#1d5c37', 'ROOS', '#ffd75a', 0.2); }
  });
}
const curtainTex = () => tex(512, 256, (c, w, h) => {
  c.fillStyle = '#39424a'; c.fillRect(0, 0, w, h);
  for (const [a, b] of [[0.0, 0.47], [0.53, 1.0]]) { for (let x = a * w; x < b * w; x++) { const k = (x / w - a) / (b - a), f = Math.sin(k * 34 + Math.sin(k * 9) * 1.6) * 0.5 + 0.5; const v = 168 + f * 72; c.fillStyle = `rgb(${v},${v},${v + 5})`; const flare = 0; c.fillRect(x, flare, 1.5, h); } }
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(150,185,215,.34)'); g.addColorStop(0.45, 'rgba(160,190,215,.02)'); g.addColorStop(0.55, 'rgba(255,255,255,.22)'); g.addColorStop(0.7, 'rgba(120,150,180,.05)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
});

/** @returns group with setPop(0..1), setLegs(0..1), setJockey(0..1), setStep(0..1), roll(dist) */
export function makeBertie() {
  const b = new Builder(), trim = std(0x4a3d38, 0.5, 0.2), bump = bumpTex();
  const skin = map => new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.8 });
  const curtain = new THREE.MeshStandardMaterial({ map: curtainTex(), roughness: 0.08, metalness: 0.15, envMapIntensity: 1.1 });
  const poly = roundPoly(OUT.map(([u, v]) => [u * L, v * H]), RAD.map(r => r * L), 8);        // metres along / down
  const P = poly.map(([x, d]) => [x / L, d / H]);

  // ---- side skins. +X shows the photo's side; the door side is mirrored with its own artwork.
  const X = W / 2;
  // notch the skirt for the wheel
  const arch = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; arch.push([AXLE + Math.cos(a) * 0.43 / L, 1 - (0.01 + Math.sin(a) * 0.21) / H]); }
  const cut = []; for (let i = 0; i < P.length; i++) { cut.push(P[i]); const n = P[(i + 1) % P.length];
    if (P[i][1] > 0.99 && n[1] > 0.99 && P[i][0] > AXLE && n[0] < AXLE) cut.push([arch[0][0], 1], ...arch, [arch[14][0], 1]); }
  const sideGeo = (sx) => { const g = new THREE.ShapeGeometry(shape(cut.map(([u, v]) => [u * L, -v * H])), 4); const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / L, v = -p.getY(i) / H; p.setXYZ(i, sx * X, yOf(v), zOf(u)); uv.setXY(i, sx > 0 ? u : 1 - u, 1 - v); }
    return tess(outward(g, 0, [sx, 0, 0])); };
  b.add(sideGeo(1), skin(sideTexture(false))).add(sideGeo(-1), skin(sideTexture(true)));

  // ---- skin that wraps rear, roof and nose
  const strip = (from, to, mat, dir) => { const pts = P.slice(from, to + 1); const uvs = [];
    const g = grid(pts.length, 2, (i, j) => { const x = (j ? 1 : -1) * X; uvs.push([dir * x / W + 0.5, 1 - pts[i][1]]); return [x, yOf(pts[i][1]), zOf(pts[i][0])]; });
    uvs.forEach((q, i) => g.attributes.uv.setXY(i, ...q)); b.add(tess(outward(g.toNonIndexed(), [0, 1.3, zOf(0.5)])), mat); };
  const n = P.length, isTop = p => p[1] < 0.002;
  const topA = P.findIndex(p => isTop(p)), topB = P.findIndex((p, i) => i > topA && !isTop(p)) - 1;
  const botA = P.findIndex(p => p[1] > 0.998), botB = n - 1 - [...P].reverse().findIndex(p => p[1] > 0.998);
  strip(topA, topB, std(0xe8e6df, 0.5));
  strip(topB, botA, skin(endTexture(true)), -1);
  strip(botA, botB, M.dark);
  { const wrap = P.slice(botB).concat(P.slice(0, topA + 1)); P.push(...wrap); strip(n, n + wrap.length - 1, skin(endTexture(false)), 1); P.length = n; }
  // dark brown edge moulding with screws
  const loop = P.map(([u, v]) => [X, yOf(v), zOf(u)]);
  const mould = []; let k0 = 0; for (let i = 0; i < n; i++) if (P[i][1] > 0.99 && P[(i + 1) % n][1] > 0.99 && P[i][0] > AXLE && P[(i + 1) % n][0] < AXLE) k0 = i + 1;
  const end = e => [X, yOf(1), zOf(AXLE + e * 0.43 / L)]; mould.push(end(-1)); for (let i = 0; i < n; i++) mould.push(loop[(k0 + i) % n]); mould.push(end(1));
  b.both(tube(mould, 0.021, n * 4, 6, false, true), trim);
  for (let i = 0; i < 26; i++) { const u = lerp(0.06, 0.93, i / 25); b.both(sph(0.006, 5, 4), M.galv, { p: [X + 0.018, yOf(0.002), zOf(u)] }); }

  // ---- windows: rubber frame, slider bar, curtained glass
  const win = (u0, v0, u1, v1, sx, mid = 0.5) => { // on a side wall
    const w = (u1 - u0) * L, h = (v1 - v0) * H, r = 0.075, cz = zOf((u0 + u1) / 2), cy = yOf((v0 + v1) / 2), rot = [0, sx * Math.PI / 2, 0];
    b.add(extrude(roundPoly(rectPts(-w / 2, -h / 2, w / 2, h / 2), r), 0.022, { bevel: 0.008, holes: [roundPoly(rectPts(-w / 2 + 0.045, -h / 2 + 0.045, w / 2 - 0.045, h / 2 - 0.045), r * 0.75)] }), trim, { r: rot, p: [sx * X, cy, cz] });
    pane(w - 0.07, h - 0.07, rot, [sx * (X + 0.008), cy, cz]);
    b.add(box(0.035, h - 0.06, 0.02), trim, { r: rot, p: [sx * (X + 0.016), cy, cz + (mid - 0.5) * w] });
    b.add(rbox(w * 0.98, 0.014, 0.05, 0.005), trim, { r: rot, p: [sx * (X + 0.03), cy + h / 2 + 0.02, cz] });
  };
  const pane = (w, h, r, p) => b.add(new THREE.PlaneGeometry(w, h), curtain, { r, p });
  win(0.155, 0.045, 0.435, 0.625, 1); win(0.525, 0.125, 0.835, 0.465, 1);
  // the door side has vents instead of windows
  const vent = (u, v, w, h) => { b.add(rbox(0.018, h, w, 0.006), M.white, { p: [-X - 0.006, yOf(v), zOf(u)] }); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) b.add(box(0.012, h * 0.07, w * 0.42), std(0xbdb9ae, 0.7), { p: [-X - 0.012, yOf(v) + (i - 2) * h * 0.17, zOf(u) + e * w * 0.235] }); };
  vent(0.645, 0.16, 0.38, 0.20); vent(0.47, 0.055, 0.34, 0.10);
  // nose and tail windows follow the lean of the panel
  const endWin = (uA, vA, uB, vB, w, sgn) => { const A = [zOf(uA), yOf(vA)], B = [zOf(uB), yOf(vB)], h = Math.hypot(A[0] - B[0], A[1] - B[1]), tilt = Math.atan2(B[0] - A[0], B[1] - A[1]);
    const cz = (A[0] + B[0]) / 2, cy = (A[1] + B[1]) / 2;
    const t = (g, o, x = 0) => { if (sgn < 0) xf(g, { r: [0, Math.PI, 0] }); return xf(xf(g, { p: [x, 0, sgn * o] }), { r: [tilt, 0, 0], p: [0, cy, cz] }); };
    b.add(t(extrude(roundPoly(rectPts(-w / 2, -h / 2, w / 2, h / 2), 0.08), 0.022, { bevel: 0.008, holes: [roundPoly(rectPts(-w / 2 + 0.05, -h / 2 + 0.05, w / 2 - 0.05, h / 2 - 0.05), 0.055)] }), 0), trim);
    b.add(t(new THREE.PlaneGeometry(w - 0.08, h - 0.08), 0.008), curtain); b.add(t(box(0.03, h - 0.07, 0.02), 0.016), trim); };
  const edge = (v, front) => front ? 0.945 + (1 - 0.945) * v / 0.60 : 0.028 * (1 - v / 0.55);
  { // striped cover over the front window, hinged at the top
    const A = [zOf(edge(0.475, 1)), yOf(0.475)], B = [zOf(edge(0.115, 1)), yOf(0.115)], hh = Math.hypot(A[0] - B[0], A[1] - B[1]), tilt = Math.atan2(B[0] - A[0], B[1] - A[1]), cw = 1.86;
    const art = new THREE.MeshStandardMaterial({ roughness: 0.45, map: tex(1024, 340, (c, w, h) => { c.fillStyle = C.white; c.fillRect(0, 0, w, h); for (const [y, k, col] of [[0.22, 0.17, C.yellow], [0.39, 0.12, C.orange], [0.51, 0.15, '#8d9b3f'], [0.80, 0.05, '#e3e0d6']]) { c.fillStyle = col; c.fillRect(0, y * h, w, k * h); } decals(c, 0.05 * w, 0.40 * h, h * 0.13); decals(c, 0.80 * w, 0.40 * h, h * 0.13); grime(c, w, h, 5); }) });
    const t = (g, o) => xf(xf(xf(g, { r: [0, Math.PI, 0] }), { p: [0, 0, -o] }), { r: [tilt, 0, 0], p: [0, (A[1] + B[1]) / 2, (A[0] + B[0]) / 2] });
    b.add(t(rbox(cw + 0.05, hh + 0.05, 0.05, 0.02), 0.02), trim).add(t(new THREE.PlaneGeometry(cw, hh), 0.0465), art).add(t(rbox(cw + 0.05, 0.035, 0.05, 0.01), 0.045).translate(0, -hh / 2 * Math.cos(tilt) - 0.01, -hh / 2 * Math.sin(tilt)), M.galv); } endWin(edge(0.44, 0), 0.44, edge(0.08, 0), 0.08, 1.34, 1);

  // ---- door on the kerb side
  { const u0 = 0.705, u1 = 0.833, v0 = 0.035, v1 = 1.055, w = (u1 - u0) * L, h = (v1 - v0) * H, cz = zOf((u0 + u1) / 2), cy = yOf((v0 + v1) / 2), rot = [0, -Math.PI / 2, 0];
    const br = std(0x2f211c, 0.5, 0.15); b.add(extrude(roundPoly(rectPts(-w / 2, -h / 2, w / 2, h / 2), [0.03, 0.03, 0.2, 0.2], 8), 0.03, { bevel: 0.01, holes: [roundPoly(rectPts(-w / 2 + 0.06, -h / 2 + 0.06, w / 2 - 0.06, h / 2 - 0.06), [0.02, 0.02, 0.15, 0.15], 8)] }), br, { r: rot, p: [-X, cy, cz] });
    b.add(box(0.012, 0.16, w - 0.1), std(0xa9bd45, 0.5), { p: [-X - 0.002, cy - h / 2 + 0.10, cz] }).add(box(0.02, 0.035, w - 0.1), br, { p: [-X - 0.012, cy + 0.04, cz] });
    b.add(extrude(roundPoly(rectPts(-w * 0.36, 0.09, w * 0.36, h * 0.445), [0.03, 0.03, 0.11, 0.11], 6), 0.012, { bevel: 0.006 }), br, { r: rot, p: [-X, cy, cz] });
    b.add(new THREE.PlaneGeometry(w * 0.6, h * 0.29), std(0x30223c, 0.12, 0.3), { r: rot, p: [-X - 0.021, cy + 0.075 + h * 0.19, cz] });
    b.add(rbox(0.035, 0.12, 0.05, 0.012), M.chrome, { p: [-X - 0.02, cy - 0.05, cz + w * 0.38] });
    for (const k of [-0.35, 0, 0.35]) b.add(rbox(0.02, 0.09, 0.03, 0.006), M.galv, { p: [-X - 0.012, cy + k * h, cz - w * 0.48] }); }

  // ---- trims seen in the photo: belt rail, awning hooks, roof latches, markers, power inlet
  for (const e of [1, -1]) b.add(tube([[e * (X + 0.012), yOf(0.79), zOf(0.03)], [e * (X + 0.012), yOf(0.79), zOf(AXLE - 0.115)]], 0.011, 2, 6), std(0xa1b53e, 0.4)).add(tube([[e * (X + 0.012), yOf(0.79), zOf(AXLE + 0.115)], [e * (X + 0.012), yOf(0.79), zOf(0.965)]], 0.011, 2, 6), std(0xa1b53e, 0.4));
  for (const u of [0.105, 0.485, 0.885, 0.945]) b.both(rbox(0.035, 0.11, 0.05, 0.015), M.cream, { p: [X + 0.018, yOf(0.07), zOf(u)] }).both(rbox(0.05, 0.03, 0.04, 0.012), M.cream, { p: [X + 0.03, yOf(0.095), zOf(u)] });
  for (const u of [0.07, 0.93]) b.both(rbox(0.02, 0.13, 0.035, 0.006), M.chrome, { p: [X + 0.014, yOf(0.045), zOf(u)] }).both(rbox(0.018, 0.045, 0.055, 0.006), M.chrome, { p: [X + 0.026, yOf(0.075), zOf(u)] });
  for (const u of [0.022, 0.972]) { b.both(rbox(0.035, 0.065, 0.13, 0.015), M.black, { p: [X + 0.012, yOf(0.605), zOf(u)] });
    b.both(rbox(0.04, 0.055, 0.058, 0.014), M.amber, { p: [X + 0.026, yOf(0.605), zOf(u) - 0.03] }).both(rbox(0.04, 0.055, 0.058, 0.014), M.tail, { p: [X + 0.026, yOf(0.605), zOf(u) + 0.03] }); }
  b.add(rbox(0.05, 0.12, 0.11, 0.02), M.white, { p: [X + 0.015, yOf(0.09), zOf(0.525)] });
  // awning rail along the kerb side
  b.add(rbox(0.05, 0.05, L * 0.9, 0.02), M.galv, { p: [-X - 0.015, yOf(0.004), zOf(0.49)] });
  { const bag = std(0x1b1d22, 0.9), zc = zOf(0.30), len = L * 0.56; b.add(rbox(0.25, 0.19, len, 0.06, 3), bag, { p: [-X - 0.13, yOf(-0.005), zc] }).add(box(0.012, 0.012, len * 0.97), std(0x8d9096, 0.6), { p: [-X - 0.258, yOf(-0.025), zc] });
    const tag = new THREE.MeshStandardMaterial({ roughness: 0.8, map: tex(256, 80, (c, w, h) => { c.fillStyle = '#1b1d22'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#e9e9ea'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); c.font = 'italic 700 54px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('KINGS', w / 2, 59); }) }); b.add(new THREE.PlaneGeometry(0.25, 0.08), tag, { r: [0, -Math.PI / 2, 0], p: [-X - 0.262, yOf(0.012), zc - len / 2 + 0.24] });
    for (const u of [0.075, 0.895]) b.add(rbox(0.035, 1.42, 0.035, 0.008), M.galv, { p: [-X - 0.03, 1.38, zOf(u)] }); }

  // ---- tail: lamps, bumper, plate, spare wheel
  const zr = zOf(0) + 0.0;
  for (const e of [-1, 1]) { b.add(rbox(0.13, 0.30, 0.04, 0.02), M.black, { p: [e * (X - 0.12), yOf(0.655), zr + 0.012] });
    b.add(rbox(0.105, 0.085, 0.04, 0.015), M.amber, { p: [e * (X - 0.12), yOf(0.655) + 0.09, zr + 0.026] }).add(rbox(0.105, 0.085, 0.04, 0.015), M.tail, { p: [e * (X - 0.12), yOf(0.655), zr + 0.026] }).add(rbox(0.105, 0.075, 0.04, 0.015), M.white, { p: [e * (X - 0.12), yOf(0.655) - 0.088, zr + 0.026] }); }
  b.add(rbox(W * 0.94, 0.10, 0.07, 0.02), M.white, { p: [0, 0.42, zr - 0.1] }); b.both(box(0.05, 0.07, 0.6), M.galv, { p: [0.55, 0.45, zr - 0.4] });
  const plate = new THREE.MeshStandardMaterial({ roughness: 0.4, map: tex(256, 80, (c, w, h) => { c.fillStyle = '#f4d23c'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#17233f'; c.lineWidth = 5; rr(c, 4, 4, w - 8, h - 8, 8); c.stroke(); c.font = '700 54px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('BERT 15', w / 2, 59); }) });
  b.add(box(0.36, 0.115, 0.01), M.black, { p: [0, 0.42, zr - 0.062] }).add(new THREE.PlaneGeometry(0.35, 0.108), plate, { p: [0, 0.42, zr - 0.055] });

  // ---- chassis, drawbar and everything bolted to it
  b.both(box(0.05, 0.10, L * 0.92), M.galv, { p: [0.5, 0.45, zOf(0.5)] });
  b.both(tube([[0.62, 0.45, NOSE + 0.55], [0.045, 0.45, 0.16]], 0.036, 2, 4), M.galv);
  b.add(rbox(0.13, 0.05, 0.30, 0.02), M.galv, { p: [0, 0.465, 0.2] }).add(rbox(0.085, 0.075, 0.20, 0.03), M.white, { p: [0, 0.49, 0.045] });
  b.add(tube([[0, 0.51, 0.1], [0, 0.60, 0.2], [0, 0.62, 0.33]], 0.013, 10, 6), M.white).add(sph(0.022, 8, 6), M.black, { p: [0, 0.62, 0.34] });
  b.add(tube([[0.09, 0.5, 0.35], [0.09, 0.64, 0.30], [0.09, 0.80, 0.24]], 0.013, 8, 6), M.black).add(cyl(0.02, 0.02, 0.1, 8), M.red, { p: [0.09, 0.83, 0.225], r: [-0.3, 0, 0] });
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) b.add(new THREE.TorusGeometry(0.018, 0.005, 5, 8), M.galv, { r: [0, i % 2 ? 1.57 : 0, 0], p: [e * (0.06 + i * 0.004), 0.42 - Math.sin(i / 6 * 3.14) * 0.075, 0.30 - i * 0.045] });
  // alloy toolbox on the drawbar; the gas bottle rides on the back bumper
  { const al = std(0x9da2a5, 0.45, 0.55); b.add(rbox(1.12, 0.36, 0.42, 0.015), al, { p: [0, 0.70, NOSE - 0.12] }).add(rbox(1.16, 0.035, 0.46, 0.01), al, { p: [0, 0.89, NOSE - 0.12] }); for (const e of [-0.36, 0.36]) b.add(rbox(0.06, 0.09, 0.02, 0.006), M.black, { p: [e, 0.83, NOSE - 0.34] }); b.add(rbox(0.96, 0.03, 0.36, 0.01), M.galv, { p: [0, 0.50, NOSE - 0.12] }); }
  { const x = -0.62, z = zr + 0.02; b.add(cyl(0.15, 0.15, 0.24, 20), M.white, { p: [x, 0.66, z + 0.13] }).add(sph(0.15, 20, 10), M.white, { p: [x, 0.78, z + 0.13], s: [1, 0.5, 1] }).add(sph(0.15, 20, 10), M.white, { p: [x, 0.54, z + 0.13], s: [1, 0.4, 1] }).add(cyl(0.085, 0.085, 0.10, 14, true), M.white, { p: [x, 0.88, z + 0.13] }).add(cyl(0.02, 0.02, 0.08, 8), M.chrome, { p: [x, 0.87, z + 0.13] }).add(new THREE.TorusGeometry(0.17, 0.012, 6, 20), M.galv, { r: [1.571, 0, 0], p: [x, 0.62, z + 0.13] }).add(box(0.05, 0.05, 0.3), M.galv, { p: [x, 0.47, z] }); }
  b.add(cyl(0.095, 0.095, W * 0.93, 20), M.white, { r: [0, 0, Math.PI / 2], p: [0, 0.545, zOf(0.965)] });
  b.add(cyl(0.03, 0.03, W * 0.8, 8), M.black, { r: [0, 0, Math.PI / 2], p: [0, R, zOf(AXLE)] });
  for (const e of [1, -1]) { b.add(outward(grid(16, 2, (i, j) => { const a = Math.PI * i / 15; return [e * (j ? X : X - 0.36), yOf(1) + 0.01 + Math.sin(a) * 0.21, zOf(AXLE) + Math.cos(a) * 0.43]; }), 0, [0, -1, 0]), M.dark);
    b.add(tube(Array.from({ length: 15 }, (_, i) => { const a = Math.PI * i / 14; return [e * (X + 0.008), yOf(1) + 0.01 + Math.sin(a) * 0.215, zOf(AXLE) + Math.cos(a) * 0.435]; }), 0.018, 30, 6), trim);
    b.add(rbox(0.02, 0.22, 0.26, 0.006), M.rubber, { p: [e * (X - 0.16), 0.36, zOf(AXLE) + 0.52] }); }
  const van = b.build({ receive: true }); for (const m of van.children) m.castShadow = !!m.material.map || [M.white, M.galv, M.cream].includes(m.material); tidy(van);

  // ---- pop-top: canvas skirt scales, lid lifts
  const top = new THREE.Group(); van.add(top); const lidZ = zOf(0.485), LW = W * 0.93, LL = L * 0.875, POP = 0.50, yT = Y0 + H;
  const canvasMat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide, map: tex(1024, 128, (c, w, h) => { c.fillStyle = '#e4d9bd'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const x = (i * 197) % w; const g = c.createLinearGradient(x - 14, 0, x + 14, 0); g.addColorStop(0, 'rgba(110,90,60,0)'); g.addColorStop(0.5, 'rgba(110,90,60,.07)'); g.addColorStop(0.7, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - 14, 0, 28, h); }
    c.beginPath(); c.moveTo(w * 0.36, h * 0.94); c.lineTo(w * 0.36, h * 0.4); c.quadraticCurveTo(w * 0.37, h * 0.12, w * 0.43, h * 0.1); c.lineTo(w * 0.60, h * 0.1); c.quadraticCurveTo(w * 0.66, h * 0.12, w * 0.67, h * 0.4); c.lineTo(w * 0.67, h * 0.94); c.closePath(); c.fillStyle = '#8d8877'; c.fill(); c.strokeStyle = '#bcb193'; c.lineWidth = 6; c.stroke(); }) });
  const sk = new Builder(), sw = LW - 0.10, sl = LL - 0.16;
  for (const e of [1, -1]) sk.add(new THREE.PlaneGeometry(sl, 1), canvasMat, { r: [0, e * Math.PI / 2, 0], p: [e * sw / 2, 0.5, 0] }).add(new THREE.PlaneGeometry(sw, 1), canvasMat, { r: [0, e > 0 ? 0 : Math.PI, 0], p: [0, 0.5, e * sl / 2] });
  const skirt = tidy(sk.build()); skirt.position.set(0, yT, lidZ); top.add(skirt);
  const lb = new Builder();
  lb.add(rbox(LW, 0.085, LL, 0.03, 3), M.white, { p: [0, 0.055, 0] }).add(rbox(LW + 0.05, 0.03, LL + 0.05, 0.012), M.galv, { p: [0, 0.02, 0] });
  for (let i = -5; i <= 5; i++) lb.add(rbox(0.03, 0.014, LL * 0.93, 0.006, 1), std(0xe2dfd6, 0.6), { p: [i * 0.165, 0.10, 0] });
  lb.add(rbox(0.42, 0.07, 0.42, 0.03), M.cream, { p: [0, 0.125, -0.7] }).add(rbox(0.3, 0.05, 0.3, 0.02), M.cream, { p: [0.4, 0.115, 1.2] });
  lb.both(rbox(0.05, 0.05, 0.05, 0.01), M.amber, { p: [LW / 2 - 0.02, 0.06, LL / 2] });
  const lid = tidy(lb.build()); lid.position.set(0, yT, lidZ); top.add(lid); van.lid = lid;
  // scissor struts on both sides
  const struts = []; for (const e of [1, -1]) for (const d of [1, -1]) { const m = new THREE.Mesh(rbox(0.012, 1, 0.03, 0.004, 1), M.galv); top.add(m); struts.push([m, e, d]); }
  van.setPop = t => { const h = t * POP; lid.position.y = yT + h; skirt.scale.y = Math.max(h + 0.02, 0.001); skirt.visible = t > 0.02;
    for (const [m, e, d] of struts) { const run = 0.72, len = Math.hypot(run, h); m.visible = t > 0.02; m.scale.y = len; m.position.set(e * (sw / 2 + 0.03), yT + h / 2, zOf(0.53)); m.rotation.x = d * Math.atan2(run, h); } };

  // ---- corner legs
  const legs = [[1, 0.14], [1, 0.85], [-1, 0.14], [-1, 0.85]].map(([e, u]) => { const g = new THREE.Group(); g.position.set(e * 0.84, 0.47, zOf(u)); const q = new Builder();
    q.add(box(0.055, 0.42, 0.055), M.galv, { p: [0, -0.21, 0] }).add(rbox(0.17, 0.02, 0.13, 0.008), M.black, { p: [0, -0.445, 0] }).add(cyl(0.012, 0.012, 0.05, 6), M.galv, { p: [0, -0.43, 0] }).add(box(0.09, 0.1, 0.09), M.galv, { p: [0, -0.03, 0] }).add(new THREE.TorusGeometry(0.036, 0.011, 6, 12), M.red, { p: [0.055 * e, -0.06, 0], r: [0, 1.57, 0] });
    g.add(tidy(q.build())); van.add(g); return [g, u > 0.5 ? 1 : -1]; });
  van.setLegs = t => { for (const [g, d] of legs) g.rotation.x = -d * (1 - t) * 1.5; };
  // ---- jockey wheel
  const jk = new THREE.Group(), q = new Builder(); jk.position.set(-0.17, 0.47, 0.62);
  q.add(cyl(0.026, 0.026, 0.62, 10), M.galv, { p: [0, 0.08, 0] }).add(cyl(0.02, 0.02, 0.2, 8), M.galv, { p: [0, -0.27, 0] }).add(tube([[0, 0.40, 0], [0, 0.42, 0], [0.09, 0.42, 0], [0.09, 0.48, 0]], 0.009, 14, 5), M.galv)
    .add(cyl(0.1, 0.1, 0.06, 18), M.rubber, { r: [0, 0, 1.571], p: [0, -0.37, 0.04] }).add(cyl(0.06, 0.06, 0.066, 12), M.alloy, { r: [0, 0, 1.571], p: [0, -0.37, 0.04] }).both(box(0.008, 0.14, 0.04), M.galv, { p: [0.04, -0.33, 0.02] });
  jk.add(tidy(q.build())); van.add(jk);
  van.setJockey = t => { jk.position.y = 0.47 + (1 - t) * 0.16; jk.rotation.z = (1 - t) * 1.45; };
  // ---- fold-out step
  const step = new THREE.Group(); step.position.set(-X + 0.12, 0.42, zOf(0.769)); const sb = new Builder();
  sb.add(rbox(0.3, 0.025, 0.5, 0.01), M.galv, { p: [-0.25, -0.12, 0] }).add(rbox(0.26, 0.006, 0.44, 0.002), M.black, { p: [-0.25, -0.105, 0] }).add(box(0.2, 0.02, 0.03), M.galv, { p: [-0.05, -0.06, 0.2], r: [0, 0, 0.6] }).add(box(0.2, 0.02, 0.03), M.galv, { p: [-0.05, -0.06, -0.2], r: [0, 0, 0.6] });
  step.add(tidy(sb.build())); van.add(step); van.setStep = t => { step.position.x = -X + lerp(0.42, 0.12, t); };

  // ---- wheels
  const wb = new Builder(), cream = std(0xc4c4c0, 0.4, 0.5); wheelGeo(wb, { r: R, w: 0.21, rim: 0.205, style: 'steel', road: true, matRim: cream, matFace: cream }, [0, 0, 0]);
  van.rims = [cream]; const proto = tidy(wb.build(), van.rims); van.wheels = [];
  for (const e of [1, -1]) { const p = new THREE.Group(), w = proto.clone(); p.position.set(e * (X - 0.15), R, zOf(AXLE)); if (e < 0) p.scale.x = -1; p.add(w); van.add(p); van.wheels.push(w); }
  van.roll = d => { for (const w of van.wheels) w.rotation.x -= d / R; };
  van.setCamp = t => { van.setPop(t); van.setLegs(t); van.setJockey(t); van.setStep(t); };
  van.setCamp(0);
  return van;
}
