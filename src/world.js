// Sky, light and the road north.
import { THREE, lerp, clamp, smooth, rng, tex, std } from './lib.js';
import * as P from './models/props.js';
import { LANDMARKS } from './models/landmarks.js';

/** Outdoor reflection probe: blue sky, bright horizon, warm ground. */
export function envMap(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; void main(){ float h=normalize(p).y;
      vec3 c = h>0. ? mix(vec3(.95,.97,1.0), vec3(.22,.42,.85), pow(h,.45)) : mix(vec3(.55,.42,.3), vec3(.16,.11,.08), pow(-h,.4));
      c += vec3(9.,8.,6.5)*pow(max(dot(normalize(p), normalize(vec3(.6,.75,-.35))),0.), 220.);
      gl_FragColor=vec4(c,1.); }` })));
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.01).texture; g.dispose(); return t;
}

/** Times of day: [sky top, horizon, sun colour, sun strength, ambient, sun elevation, sun azimuth] */
const TOD = {
  dawn: [0x4a7cc0, 0xffd9ae, 0xffdcb4, 3.0, 1.0, 0.5, 1.1], morning: [0x2f78c8, 0xcfe4ee, 0xfff0d6, 3.0, 0.9, 0.85, 1.0],
  noon: [0x1f6cc6, 0xc4dff0, 0xfff8ea, 3.3, 1.0, 1.1, 0.3], arvo: [0x2f72bd, 0xe6dcc6, 0xffe6bd, 3.0, 0.85, 0.7, -0.8],
  golden: [0x4a6fae, 0xffbd7c, 0xffcb8e, 3.1, 0.9, 0.42, -1.1], dusk: [0x44559a, 0xff9c68, 0xffae72, 2.7, 0.85, 0.3, -1.2],
};
export class Sky {
  constructor(scene, renderer, { shadow = 16, far = 460 } = {}) {
    this.scene = scene; scene.fog = new THREE.Fog(0xffffff, far * 0.35, far);
    scene.environment = envMap(renderer);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 90 }); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.04;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xb08a60, 0.5); scene.add(this.sun, this.sun.target, this.hemi);
    this.u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() },
      clouds: { value: tex(512, 256, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const r = rng(12); for (let i = 0; i < 46; i++) { const x = r() * w, y = h * (0.2 + r() * 0.7), n = 5 + r() * 9; for (let j = 0; j < n; j++) { const ox = (r() - 0.5) * 70, Y = y + (r() - 0.5) * 9, R = 7 + r() * 15; for (const wrap of [-w, 0, w]) { const X = x + ox + wrap, g = c.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(X - R, Y - R, R * 2, R * 2); } } } }, { repeat: [1, 1], srgb: false }) } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 p; void main(){ p=position; vec4 q=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=q.xyww; }',
      fragmentShader: `uniform vec3 top,hor,sunDir,sunCol; uniform sampler2D clouds; varying vec3 p;
        void main(){ vec3 d=normalize(p); float h=max(d.y,0.); vec3 c=mix(hor,top,pow(h,.55));
          float s=max(dot(d,sunDir),0.); c+=sunCol*(pow(s,900.)*4.+pow(s,24.)*.22+pow(s,4.)*.1);
          float k=texture2D(clouds, vec2(atan(d.x,d.z)/6.2831853*2., clamp(h*1.5,0.,1.))).r*smoothstep(.02,.16,h)*(1.-smoothstep(.45,.66,h));
          c=mix(c, mix(vec3(1.),sunCol,.35)*1.02, k*.8); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 10; /* last, so only the sky you can see gets drawn */ scene.add(this.dome);
    this.off = new THREE.Vector3(); this.set('morning');
  }
  set(a, b = a, t = 0) {
    const A = TOD[a], B = TOD[b], C = i => new THREE.Color(A[i]).lerp(new THREE.Color(B[i]), t), N = i => lerp(A[i], B[i], t);
    this.u.top.value.copy(C(0)); const hor = C(1); this.u.hor.value.copy(hor); this.scene.fog.color.copy(hor);
    this.u.sunCol.value.copy(C(2)); this.sun.color.copy(C(2)); this.sun.intensity = N(3); this.scene.environmentIntensity = N(4) * 0.62; this.hemi.intensity = N(4) * 0.75; this.hemi.color.copy(C(0)).lerp(new THREE.Color(1, 1, 1), 0.6);
    const el = N(5), az = N(6); this.off.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * 0.35).normalize(); this.u.sunDir.value.copy(this.off);
  }
  follow(p, cam) { this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(this.off, 45); this.dome.position.copy(cam.position); }
}

// ---------------------------------------------------------------- the trip
// len: metres driven in the game. km: distance shown from Perth. sea: how far left (west) the water starts.
const NORTH = [
  { id: 0, name: 'Perth', blurb: 'Northern suburbs. Mind the school zones.', len: 900, km: 0, g: [0x9a9a5c, 0xb09a6a], hill: 0.3, tod: 'dawn', veg: [['gum', 4, 13, 60, 0.9, 1.5], ['scrub', 6, 9, 40, 0.7, 1.2], ['norfolk', 1, 18, 50, 0.7, 1]], town: 1 },
  { id: 1, name: 'Lancelin', blurb: 'Big white dunes and a sea breeze.', len: 1250, km: 45, g: [0xd8c79c, 0xa9a374], hill: 0.7, tod: 'morning', sea: 120, veg: [['dune', 2, 55, 95, 0.6, 1.5, -1], ['scrub', 18, 9, 60, 0.6, 1.2], ['balga', 4, 11, 40, 0.8, 1.2], ['spinifex', 12, 8, 30, 0.8, 1.4]] },
  { id: 2, name: 'The Pinnacles', blurb: 'Cervantes. Crayfish, and rocks that watch you.', len: 1100, km: 150, g: [0xe3b765, 0xd6a654], hill: 0.4, tod: 'morning', veg: [['pinnacle', 26, 10, 110, 0.5, 1.6], ['spinifex', 6, 9, 40, 0.7, 1.2]] },
  { id: 3, name: 'Jurien Bay', blurb: 'Coast road. Emus have right of way.', len: 1200, km: 222, g: [0xbfae7c, 0x98996a], hill: 0.8, tod: 'noon', sea: 85, veg: [['scrub', 22, 9, 70, 0.7, 1.4], ['wattle', 7, 10, 50, 0.7, 1.3], ['balga', 5, 11, 50, 0.8, 1.3], ['dune', 1, 70, 150, 0.4, 0.9, -1]] },
  { id: 4, name: 'Greenough', blurb: 'The wind bends the trees. It bends caravans too.', len: 1200, km: 380, g: [0xd9bd72, 0xc7a95c], hill: 0.5, tod: 'noon', windy: 1, veg: [['leaning', 5, 13, 80, 0.8, 1.4], ['spinifex', 20, 8, 40, 0.8, 1.4], ['scrub', 4, 12, 60, 0.6, 1]], turbines: 1 },
  { id: 5, name: 'Geraldton', blurb: 'Gero. Last big shops before Kalbarri.', len: 750, km: 420, g: [0xbfa878, 0xa7a06a], hill: 0.3, tod: 'arvo', sea: 95, veg: [['norfolk', 3, 14, 40, 0.7, 1.1], ['scrub', 7, 10, 50, 0.7, 1.1]], town: 1, lighthouse: 1 },
  { id: 6, name: 'Northampton', blurb: 'Canola country. Cows optional, but likely.', len: 1200, km: 472, g: [0xd8c23a, 0xa5a043], hill: 1.25, tod: 'arvo', veg: [['canola', 60, 10, 70, 0.9, 1.4], ['gum', 3, 14, 90, 0.9, 1.5], ['salmon', 2, 16, 90, 0.8, 1.2]] },
  { id: 7, name: 'Hutt Lagoon', blurb: 'Yes, the lake is really pink.', len: 1100, km: 515, g: [0xd9c8a4, 0xb0a674], hill: 0.5, tod: 'golden', sea: 34, pink: 1, veg: [['scrub', 13, 9, 60, 0.6, 1.1], ['spinifex', 12, 8, 40, 0.8, 1.3], ['wattle', 4, 11, 60, 0.7, 1.2]] },
  { id: 8, name: 'Kalbarri', blurb: 'Red cliffs, low sun, and every roo in the shire.', len: 1500, km: 545, g: [0xb5552f, 0xa8683c], hill: 0.9, tod: 'dusk', sea: 60, veg: [['redrock', 7, 14, 70, 0.6, 1.7], ['spinifex', 14, 8, 50, 0.8, 1.4], ['scrub', 10, 10, 70, 0.7, 1.2], ['balga', 3, 11, 50, 0.8, 1.2]] },
];
// Kalbarri back down to Dongara: the same country the other way round, so the sea and everything on the coast swaps sides. km counts from Kalbarri.
const leg = (id, len, km, tod, blurb, more = {}) => ({ ...NORTH[id], len, km, tod, blurb, veg: NORTH[id].veg.map(v => v[6] ? [...v.slice(0, 6), -v[6]] : v), ...more });
const SOUTH = [
  leg(8, 620, 0, 'dawn', 'Heading home, sort of. Mind the early roos.'), leg(7, 560, 40, 'morning', 'Still pink.'), leg(6, 700, 70, 'morning', 'Canola on both sides. Cows on the road.'),
  leg(5, 640, 113, 'morning', 'Fuel up. Dongara\'s an hour off.'), leg(4, 720, 165, 'noon', 'Crosswind. Hang on to Bertie.'),
  { ...NORTH[3], id: 3, name: 'Dongara', blurb: 'Nearly there. The blokes have beaten you to it.', len: 460, km: 205, tod: 'noon', sea: 90, veg: NORTH[3].veg.filter(v => v[0] !== 'dune').concat([['norfolk', 2, 16, 50, 0.7, 1.1]]) },
];
const ROUTES = { north: { legs: NORTH, km: 585, to: 'Kalbarri', side: -1, hard: 0 }, south: { legs: SOUTH, km: 220, to: 'Dongara', side: 1, hard: 0.35 } };
for (const r of Object.values(ROUTES)) { let acc = 0; for (const l of r.legs) { l.s0 = acc; acc += l.len; } r.trip = acc; }
/** The road being driven. ROUTE.side is which side the sea is on: -1 left, 1 right. useRoute() swaps all of these over. */
export let ROUTE = ROUTES.north, LEGS = NORTH, TRIP = ROUTE.trip, KM_TOTAL = ROUTE.km;
export const legAt = s => { let i = LEGS.length - 1; while (i > 0 && LEGS[i].s0 > s) i--; return i; };
export const kmAt = s => { const i = legAt(s), l = LEGS[i], n = LEGS[i + 1]; return lerp(l.km, n ? n.km : KM_TOTAL, clamp((s - l.s0) / l.len, 0, 1)); };

/** Road distance in the game for a real distance from Perth. */
export const sAt = km => { let i = LEGS.length - 1; while (i > 0 && LEGS[i].km > km) i--; const l = LEGS[i], n = LEGS[i + 1]; return l.s0 + l.len * clamp((km - l.km) / ((n ? n.km : KM_TOTAL) - l.km), 0, 1); };
export let SPOTS = [], SERVOS = []; let PADS = [];
const clear = (s, d, pad = 0) => !PADS.some(p => Math.hypot(s - p.s, d - p.d) < p.r + pad);

/** Petrol stops, on the left. s: where the pumps are. The slip lane runs from s - SLIP to s + 46. */
const stops = { north: [[3, 'Shaz\'s Pies & Fuel', 2.05], [4, 'The Thirsty Emu', 2.19], [5, 'Dazza\'s Servo', 1.89], [6, 'Canola Corner Fuel', 2.12]], south: [[3, 'Sharon\'s Fuel & Bait', 1.93]] };
export const SLIP = 110, BAY = -7;
const lot = s => { for (const v of SERVOS) if (s > v.s - SLIP && s < v.s + 46) return smooth(v.s - SLIP, v.s - SLIP + 36, s) * (1 - smooth(v.s + 20, v.s + 46, s)); return 0; };
/** True on the sealed part of a servo's slip lane. */
export const sealed = (s, d) => d < 0 && d > -4 - 5.2 * lot(s) && lot(s) > 0;

// brown tourist signs, a couple of hundred metres back and clear of the other signs
const signs = () => { const taken = [...LEGS.flatMap(l => { const c0 = o => Math.ceil((l.s0 + o) / 80) * 80; return [c0(0) + 70, c0(320) + 30, c0(480) + 20]; }), ...SERVOS.flatMap(v => [v.s - 330, v.s - 200, v.s - 34])]; for (const l of SPOTS) if (l.sign) { let at = l.s - 190; while (taken.some(t => Math.abs(t - at) < 24) || lot(at) > 0) at -= 6; taken.push(l.at = at); } };

/** Switch between the drive up ('north') and the drive back down ('south'). Build a new Road afterwards. */
export function useRoute(k) {
  ROUTE = ROUTES[k]; LEGS = ROUTE.legs; TRIP = ROUTE.trip; KM_TOTAL = ROUTE.km; N = Math.ceil((TRIP + 1400) / STEP) + 60;
  SPOTS = (k === 'north' ? LANDMARKS.map(l => ({ ...l, base: l })) : LANDMARKS.filter(l => l.back).map(l => ({ ...l, base: l, km: l.back, d: -l.d, yaw: -l.yaw }))).map(l => ({ ...l, s: sAt(l.km) })); PADS = SPOTS.filter(l => l.r || l.pad).map(l => ({ s: l.s, d: l.d, r: l.r || l.pad }));
  SERVOS = stops[k].map(([i, name, price]) => ({ s: LEGS[i].s0 + 260, name, price, town: LEGS[i].name })); signs();
}
const STEP = 4, OFFSET = 600; let N = 0; useRoute('north'); // samples start 600 m before the line, so there's something to see out the back
const mixLeg = (s, f) => { const i = legAt(s), l = LEGS[i], n = LEGS[i + 1]; if (!n) return f(l); const t = smooth(l.s0 + l.len - 90, l.s0 + l.len + 1, s) ; return t ? lerp(f(l), f(n), t) : f(l); };
const noise = (() => { const r = rng(77), g = Array.from({ length: 4096 }, () => r()); const at = (x, y) => g[(((x * 73) ^ (y * 151)) >>> 0) % 4096]; return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = smooth(0, 1, x - X), v = smooth(0, 1, y - Y); return lerp(lerp(at(X + 999, Y + 999), at(X + 1000, Y + 999), u), lerp(at(X + 999, Y + 1000), at(X + 1000, Y + 1000), u), v); }; })();

const postGeo = new THREE.BoxGeometry(0.1, 1, 0.04).translate(0, 0.5, 0), reflGeo = new THREE.BoxGeometry(0.104, 0.12, 0.05).translate(0, 0.85, 0), postMat = std(0xf0efe9, 0.6), reflMat = std(0xe04a22, 0.3, 0, { emissive: 0xc02a10, emissiveIntensity: 0.5 });
/** A landmark, built once for each direction and kept. */
export const ready = l => (l.base.built ||= {})[ROUTE.to] ||= l.make();
const DULL = new THREE.Color().setRGB(0.86, 0.82, 0.86);
/** The same look as a rough standard material for a fraction of the work: sky and ground light as two colours instead of a reflection. */
export const plain = (m, amb) => {
  let map = m.map; if (map) { map = map.clone(); map.anisotropy = 2; map.needsUpdate = true; } const q = new THREE.MeshLambertMaterial({ vertexColors: m.vertexColors, map, side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, blending: m.blending, depthTest: m.depthTest, depthWrite: m.depthWrite, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity }); q.color.copy(m.color); if (m.vertexColors) q.color.multiply(DULL);
  q.onBeforeCompile = s => { s.uniforms.amb = amb; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float amb;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += PI * ' + m.envMapIntensity.toFixed(3) + ' * amb * mix(vec3(.225,.162,.117), vec3(.41,.57,.92), .5 + .5 * inverseTransformDirection(normal, viewMatrix).y);'); }; q.customProgramCacheKey = () => 'plain' + m.envMapIntensity.toFixed(3); return q;
};
export class Road {
  constructor(scene) {
    this.scene = scene; this.X = new Float32Array(N); this.Zc = new Float32Array(N); this.H = new Float32Array(N); this.A = new Float32Array(N);
    let x = 0, z = OFFSET, a = 0;
    for (let i = 0; i < N; i++) {
      const s = i * STEP - OFFSET; const damp = smooth(0, 160, s) ;
      const k = damp * (Math.sin(s / 173) * 0.55 + Math.sin(s / 91 + 2) * 0.35 + Math.sin(s / 310 + 1) * 0.6) / 480; // curvature
      this.X[i] = x; this.Zc[i] = z; this.A[i] = a; a += k * STEP; a *= 0.9985; x += Math.sin(a) * STEP; z -= Math.cos(a) * STEP;
      const hill = mixLeg(clamp(s, 0, TRIP - 1), l => l.hill); this.H[i] = damp * hill * (Math.sin(s / 88) * 1.9 + Math.sin(s / 57 + 1.3) * 0.9 + Math.sin(s / 211) * 1.6);
    }
    this.chunks = new Map(); this.CH = 80;
    this.roadMat = new THREE.MeshStandardMaterial({ roughness: 0.92, map: tex(512, 512, (c, w, h) => {
      const r = rng(8), M = 9.6, X = d => (d + M / 2) / M * w; c.fillStyle = '#b0663f'; c.fillRect(0, 0, w, h); // red gravel shoulder
      for (let i = 0; i < 5200; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '235,190,150' : '70,35,20'},${r() * 0.28})`; c.fillRect(r() * w, r() * h, 2, 2); }
      c.fillStyle = '#54524f'; c.fillRect(X(-3.75), 0, X(3.75) - X(-3.75), h); for (let i = 0; i < 9000; i++) { const v = r() > 0.5 ? 190 : 15; c.fillStyle = `rgba(${v},${v},${v},${r() * 0.16})`; c.fillRect(X(-3.75) + r() * (X(3.75) - X(-3.75)), r() * h, 2, 2); }
      for (const d of [-2.7, -1.05, 1.05, 2.7]) { const g = c.createLinearGradient(X(d - 0.4), 0, X(d + 0.4), 0); g.addColorStop(0, 'rgba(20,20,22,0)'); g.addColorStop(0.5, 'rgba(20,20,22,.3)'); g.addColorStop(1, 'rgba(20,20,22,0)'); c.fillStyle = g; c.fillRect(X(d - 0.4), 0, X(d + 0.4) - X(d - 0.4), h); }
      c.strokeStyle = 'rgba(18,18,20,.55)'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); let px = X(-3 + r() * 6); c.moveTo(px, 0); for (let y = 0; y <= h; y += 32) c.lineTo(px + (y === h ? 0 : (r() - 0.5) * 16), y); c.stroke(); }
      c.fillStyle = '#efece2'; c.fillRect(X(-3.6), 0, X(-3.46) - X(-3.6), h); c.fillRect(X(3.46), 0, X(3.6) - X(3.46), h); c.fillRect(X(-0.07), 0, X(0.07) - X(-0.07), h * 0.42);
    }, { repeat: [1, 1] }) });
    this.landMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: tex(256, 256, (c, w, h) => { const r = rng(3); c.fillStyle = '#e9e9e9'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = r() > 0.5 ? 255 : 120; c.fillStyle = `rgba(${v},${v},${v},${r() * 0.3})`; const q = 1 + r() * 3; c.fillRect(r() * w, r() * h, q, q); } }, { repeat: [1, 1] }) });
    this.vegMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1f8fb0, roughness: 0.18, metalness: 0.1, envMapIntensity: 0.9 })); this.sea.rotation.x = -Math.PI / 2; this.sea.position.y = -5.6; this.sea.renderOrder = 6; scene.add(this.sea);
    this.dull = false; this.fine = [this.landMat, this.roadMat, this.vegMat]; this.flat = null;
    this.seaBlue = new THREE.Color(0x1b8db5); this.seaPink = new THREE.Color(0xf47fa2);
  }
  /** World position at distance s, offset d to the right of the centreline. */
  at(s, d = 0, out = {}) {
    const f = clamp((s + OFFSET) / STEP, 0, N - 2), i = Math.floor(f), t = f - i, a = lerp(this.A[i], this.A[i + 1], t);
    out.a = a; out.x = lerp(this.X[i], this.X[i + 1], t) + Math.cos(a) * d; out.z = lerp(this.Zc[i], this.Zc[i + 1], t) + Math.sin(a) * d; out.y = lerp(this.H[i], this.H[i + 1], t);
    const H = this.H, p = H[i + 1] - H[Math.max(0, i - 1)], q = H[Math.min(N - 1, i + 2)] - H[i]; out.pitch = Math.atan(lerp(p, q, t) / (2 * STEP)); // eased, or the rig nods every 4 m
    out.k = (this.A[i + 1] - this.A[i]) / STEP; return out;
  }
  /** Ground height beside the road, levelled off under the landmarks. */
  land(s, d) {
    let y = this.ground(s, d); if (Math.abs(d) > 7) for (const p of PADS) { const q = Math.hypot(s - p.s, d - p.d); if (q < p.r + 24) y = lerp(y, Math.max(p.y ??= this.ground(p.s, p.d), -4.6), (1 - smooth(p.r, p.r + 24, q)) * smooth(7, 11, Math.abs(d))); } return y;
  }
  ground(s, d) {
    const o = this.at(s, 0, this._o ||= {}), e = Math.abs(d), sc = clamp(s, 0, TRIP - 1); let y = o.y - 0.07; if (e < 5) return y; const flat = d < 0 ? lot(s) * (1 - smooth(34, 60, e)) : 0; if (flat > 0) y -= flat * 0.05;
    y -= 0.35 * smooth(5, 8, e) - 0.3 * smooth(8, 14, e);
    const seaward = d * ROUTE.side > 0, shore = seaward ? mixLeg(sc, l => l.sea ? 1 : 0) : 0, hill = mixLeg(sc, l => l.hill) * (1 - shore * 0.85), amp = smooth(10, 120, e) * (1 - shore * 0.7); y += amp * (hill * 13 * (noise(s / 70, d / 55) - 0.32) + 2.5 * noise(s / 24, d / 24)) + smooth(150, 420, e) * hill * 16 * noise(s / 160 + 7, d / 130);
    y -= shore * 2.2 * smooth(12, 45, e); y = Math.max(y, -5.1); const i = legAt(sc), l = LEGS[i], n = LEGS[i + 1]; let w = 0;
    const wet = q => q.sea && seaward ? smooth(q.sea * 0.72, q.sea * 1.25, e + noise(s / 40, 3) * 14) : 0; w = wet(l) * smooth(l.s0, l.s0 + 130, sc) ; if (n) w *= 1 - smooth(l.s0 + l.len - 130, l.s0 + l.len, sc);
    return lerp(lerp(y, -15, w), o.y - 0.12, flat);
  }
  /** on: ground, road and bushes with plain light, for slower devices. thin: fewer bushes a long way off. */
  simple(on, thin) {
    this.thin = thin; if (on === this.dull) return; this.dull = on; this.flat ||= this.fine.map(m => plain(m, this.amb ||= { value: 0 })); [this.landMat, this.roadMat, this.vegMat] = on ? this.flat : this.fine;
    const swap = c => c.traverse(o => { if (!o.isMesh) return; const i = (on ? this.fine : this.flat).indexOf(o.material); if (i >= 0) o.material = (on ? this.flat : this.fine)[i]; }); for (const c of this.chunks.values()) swap(c); if (this.job) swap(this.job.g);
  }
  update(S) {
    const c0 = Math.floor((S - 60) / this.CH), cb = Math.max(-6, Math.floor((S - 440) / this.CH)), /* kept, for looking behind */ c1 = Math.floor((S + 470) / this.CH), c2 = Math.floor((S + 570) / this.CH); if (this.amb) this.amb.value = this.scene.environmentIntensity;
    if (this.job && (this.job.k < cb || this.job.k > c2)) { this.chunks.set(this.job.k, this.job.g); this.job = null; }
    for (const [k, c] of this.chunks) if (k < cb || k > c2) { this.scene.remove(c); c.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh) o.geometry.dispose(); }); this.chunks.delete(k); }
    for (let k = this.warm ? c0 : cb; k <= c1; k++) if (!this.chunks.has(k)) { this.build(k); if (this.warm) break; }
    // the next stretch goes up a little each frame, out past the haze, so there's never a hiccup
    if (this.warm) { if (!this.job) for (let k = c1 + 1; k <= c2; k++) if (!this.chunks.has(k)) { this.start(k); break; } if (this.job) { const t = performance.now(); while (this.job && performance.now() - t < 1.5) this.more(); } }
    for (const [k, c] of this.chunks) { c.visible = k <= c1 && (k >= c0 || !!this.behind); if (k === c1 || c.userData.far !== (this.thin && k * this.CH > S + 200)) { const far = c.userData.far = !!this.thin && k * this.CH > S + 200; for (const im of c.userData.veg) im.count = far ? Math.ceil(im.userData.n * 0.45) : im.userData.n; } }
    this.warm = true; const o = this.at(S); this.sea.position.x = o.x; this.sea.position.z = o.z;
    const pink = clamp(mixLeg(clamp(S + 60, 0, TRIP - 1), l => l.pink ? 1 : 0), 0, 1); this.sea.material.color.copy(this.seaBlue).lerp(this.seaPink, pink);
  }
  tick(t) { for (const c of this.chunks.values()) if (c.visible) for (const f of c.userData.tick) f(t); }
  /** The slip lane and concrete apron, laid just over the ground. */
  forecourt(V) {
    const pos = [], idx = [], col = [], uv = [], O = {}, C = new THREE.Color(), n = 39; let row = 0;
    for (let i = 0; i <= n; i++) { const s = V.s - SLIP + (SLIP + 46) * i / n, w = lot(s), near = Math.abs(s - V.s) < 13; [-3.7, -4 - 5.4 * w, -4 - 5.4 * w - (near ? 8 : 0)].forEach((d, j) => { this.at(s, d, O); pos.push(O.x, O.y + (j ? 0.012 : 0.02), O.z); uv.push(d / 7, s / 7); C.set(near && j ? 0xa7a39a : 0x5d5b58); col.push(C.r, C.g, C.b); }); if (i) for (let j = 0; j < 2; j++) { const a = row - 3 + j, b = row + j; idx.push(a, b, a + 1, a + 1, b, b + 1); } row += 3; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.landMat2 ||= Object.assign(this.landMat.clone(), { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; return m;
  }
  start(k) { const g = new THREE.Group(); g.userData = { tick: [], veg: [] }; this.job = { k, g, it: this.parts(k, g) }; }
  more() { const j = this.job; if (!j.it.next().done) return; this.job = null; this.chunks.set(j.k, j.g); this.scene.add(j.g); }
  /** Finish stretch k right now. */
  build(k) { if (this.job?.k !== k) { if (this.job) { const j = this.job; this.job = null; this.start(k); while (this.job) this.more(); this.job = j; return; } this.start(k); } while (this.job) this.more(); }
  /** One 80 m stretch of country, a bit at a time. */
  *parts(k, g) {
    const s0 = k * this.CH, r = rng(k * 7919 + 13), mid = clamp(s0 + this.CH / 2, 0, TRIP - 1), li = legAt(mid), leg = LEGS[li]; const O = {};
    const ND = [-520, -300, -190, -125, -80, -50, -30, -17, -10, -6.6, -4.6, 4.6, 6.6, 10, 17, 30, 50, 80, 125, 190, 300, 520], NS = 11, pos = [], col = [], uv = [], idx = [], ca = new THREE.Color(), cb = new THREE.Color();
    for (let i = 0; i < NS; i++) { const s = s0 + i / (NS - 1) * this.CH, sc = clamp(s, 0, TRIP - 1), j = legAt(sc), A = LEGS[j], B = LEGS[j + 1] || A, t = smooth(A.s0 + A.len - 90, A.s0 + A.len, sc);
      for (const d of ND) { this.at(s, d, O); const y = this.land(s, d); pos.push(O.x, y, O.z); uv.push(O.x / 7, O.z / 7); const n = noise(s / 33, d / 33); ca.set(A.g[0]).lerp(cb.set(A.g[1]), n); const cc = ca.clone(); ca.set(B.g[0]).lerp(cb.set(B.g[1]), n); cc.lerp(ca, t); if (Math.abs(d) < 9) cc.lerp(cb.set(0xb0683f), 0.62); if (y < -5.3) cc.lerp(cb.set(0xf0e2c0), 0.6); col.push(cc.r, cc.g, cc.b); } yield; }
    for (let i = 0; i < NS - 1; i++) for (let j = 0; j < ND.length - 1; j++) { const a = i * ND.length + j, b = a + ND.length; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const land = new THREE.BufferGeometry(); land.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); land.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); land.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); land.setIndex(idx); land.computeVertexNormals();
    const L = new THREE.Mesh(land, this.landMat); L.receiveShadow = true; L.renderOrder = 5; g.add(L);
    const rp = [], ru = [], ri = [], RS = 21; for (let i = 0; i < RS; i++) { const s = s0 + i / (RS - 1) * this.CH; for (const e of [-1, 1]) { this.at(s, e * 4.8, O); rp.push(O.x, O.y, O.z); ru.push(e / 2 + 0.5, s / 10); } if (i) { const a = i * 2; ri.push(a - 2, a - 1, a, a, a - 1, a + 1); } }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); rg.setIndex(ri); rg.computeVertexNormals(); const R = new THREE.Mesh(rg, this.roadMat); R.receiveShadow = true; R.renderOrder = 4; g.add(R); yield;
    // vegetation
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sv = new THREE.Vector3();
    for (const [kind, n, d0, d1, a, b, side] of leg.veg) { const cnt = n * 2, im = new THREE.InstancedMesh(P.bush[kind](), this.vegMat, cnt); let c = 0; yield;
      for (let i = 0; i < cnt; i++) { if (i % 12 === 11) yield; const sgn = side || (i % 2 ? 1 : -1), d = sgn * (d0 + (d1 - d0) * r() ** 1.5), s = s0 + r() * this.CH, y = this.land(s, d); if (y < -5.2 || (d < 0 && d > -46 && lot(s) > 0) || !clear(s, d, kind === 'dune' ? 30 : 2)) continue; this.at(s, d, O); const k2 = a + (b - a) * r();
        e.set((r() - 0.5) * 0.12, kind === 'leaning' ? -O.a - 0.3 + r() * 0.6 : r() * 6.28, (r() - 0.5) * 0.12); im.setMatrixAt(c++, m.compose(v.set(O.x, y - 0.1, O.z), q.setFromEuler(e), sv.set(k2, k2 * (0.85 + r() * 0.3), k2))); }
      im.count = c; im.castShadow = kind !== 'dune' && kind !== 'spinifex' && kind !== 'canola'; im.receiveShadow = false; im.userData.n = c; if (c) { im.computeBoundingSphere(); im.material = this.vegMat; g.add(im); g.userData.veg.push(im); } else im.dispose(); yield; }
    // furniture
    const put = (o, s, d, yaw = 0, dy = 0) => { this.at(s, d, O); o.position.set(O.x, this.land(s, d) + dy, O.z); o.rotation.y = -O.a + yaw; g.add(o); if (o.tick) g.userData.tick.push(o.tick); return o; };
    if (s0 >= 0 && s0 < TRIP) {
      for (const [mat, w] of [[postMat, 0.1], [reflMat, 0.104]]) { const im = new THREE.InstancedMesh(w === 0.1 ? postGeo : reflGeo, mat, 8); let c = 0; for (let i = 0; i < 4; i++) for (const sg of [-1, 1]) { const s = s0 + i * 20, d = sg * 5.3; if (sg < 0 && lot(s) > 0) continue; this.at(s, d, O); im.setMatrixAt(c++, m.compose(v.set(O.x, this.land(s, d), O.z), q.setFromEuler(e.set(0, -O.a, 0)), sv.set(1, 1, 1))); } im.computeBoundingSphere(); g.add(im); yield; }
      if (leg.town) for (let i = 0; i < 4; i++) { const sg = i % 2 ? 1 : -1; if ((sg === ROUTE.side && leg.sea) || (sg < 0 && lot(s0 + 12 + i * 18) > 0) || !clear(s0 + 12 + i * 18, sg * 25, 9)) continue; put(P.makeHouse([0xe2d8c4, 0xb8795a, 0xd3c6a8, 0xc9cfc8][Math.floor(r() * 4)], [0x7a3b2e, 0x4d5a5c, 0x8f938f][Math.floor(r() * 3)]), s0 + 12 + i * 18, sg * (22 + r() * 5), sg > 0 ? -Math.PI / 2 : Math.PI / 2); yield; }
      if (leg.turbines && k % 2 === 0) put(P.makeTurbine(), s0 + 40, (k % 4 ? 1 : -1) * (120 + r() * 60), 0.4);
      if (!leg.town && !leg.sea && k % 5 === 2) put(P.makeWindpump(), s0 + 50, 34 + r() * 14); yield;
      const into = s0 - leg.s0; if (leg.lighthouse && into > 200 && into <= 200 + this.CH) put(P.makeLighthouse(), s0 + 40, 46 * ROUTE.side);
      if (into >= 0 && into < this.CH && li && k) put(P.makeSign(leg.name.toUpperCase(), { w: 3.6, h: 1.0, bg: leg.pink ? '#c33a6b' : '#0c6b3d' }), s0 + 70, -7.4);
      if (into >= 320 && into < 320 + this.CH) { const n1 = LEGS[li + 1]; const t = [n1 ? `${n1.name}  ${Math.round(n1.km - kmAt(s0 + 30))}` : 'Caravan Park  9', `${ROUTE.to}  ${Math.max(9, Math.round(KM_TOTAL - kmAt(s0 + 30)))}`]; put(P.makeSign([...new Set(t)].join('\n'), { w: 3.6, h: 1.7 }), s0 + 30, -7.6); yield; }
      if (into >= 480 && into < 480 + this.CH) put(P.makeWarnSign(leg.id === 6 ? 'COWS|NEXT|24 KM' : leg.id === 3 ? 'emu' : 'roo'), s0 + 20, -6.6); yield;
      for (const l of SPOTS) {
        if (l.sign && l.at >= s0 && l.at < s0 + this.CH) put(P.makeSign(l.sign, { w: 3.6, h: 1.35, bg: '#6b3f22' }), l.at, -7.5); yield;
        if (l.s >= s0 && l.s < s0 + this.CH) { const o = put(ready(l), l.s, l.d, l.yaw); if (l.sea) o.position.y = l.deck ? Math.max(-3.4, this.land(l.s, l.d - 44 * ROUTE.side) + 0.35) : -5.6; }
      }
      for (const V of SERVOS) {
        for (const [back, txt] of [[330, 'FUEL  500 m'], [200, "FUEL  NEXT LEFT"]]) if (V.s - back >= s0 && V.s - back < s0 + this.CH) put(P.makeSign(txt, { w: 3.6, h: 0.95, bg: '#1b4f9c' }), V.s - back, -7.4); yield;
        if (V.s >= s0 && V.s < s0 + this.CH) { put(P.makeServo(V.name.toUpperCase()), V.s, -20, Math.PI / 2, 0.06); put(P.makePriceBoard(V.price), V.s - 34, -12.5, 0, 0); g.add(this.forecourt(V)); }
      }
    }
  }
}
