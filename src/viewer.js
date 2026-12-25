import { THREE } from './lib.js';
import { makeShark } from './models/shark.js';
import { envMap } from './world.js';
import * as All from './models/index.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.style.margin = 0; document.body.append(r.domElement);
r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const sc = new THREE.Scene(); sc.background = new THREE.Color(0xbfd4e2); sc.environment = envMap(r); sc.environmentIntensity = 0.7;
const sun = new THREE.DirectionalLight(0xfff0d8, 2.6); sun.position.set(6, 9, -5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sc.add(sun);
const gnd = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshStandardMaterial({ color: 0xa08a68, roughness: 1 })); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; sc.add(gnd);
const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
window.backdrop = (sky, ground) => { sc.background.set(sky); gnd.material.color.set(ground); gnd.scale.setScalar(5); };
/** Contact sheet: views = [[camX,camY,camZ, tx,ty,tz], ...] */
window.sheet = (make, views, cols = 2, arg) => {
  const o = All[make](arg); sc.add(o); window.obj = o; const W = innerWidth / cols, rows = Math.ceil(views.length / cols), H = innerHeight / rows;
  r.setScissorTest(true); cam.aspect = W / H; cam.updateProjectionMatrix();
  views.forEach((v, i) => { const x = (i % cols) * W, y = innerHeight - (Math.floor(i / cols) + 1) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); cam.position.set(v[0], v[1], v[2]); cam.lookAt(v[3] || 0, v[4] ?? 0.9, v[5] || 0); r.render(sc, cam); });
  return JSON.stringify({ calls: r.info.render.calls, tris: r.info.render.triangles });
};
