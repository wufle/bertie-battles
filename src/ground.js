// Things that lie flat on the ground: roads, kerbs, paths, painted lines. They sit a centimetre or so apart, which is too close for many
// phones and tablets to tell which is on top from far away, so they'd flash. Here they're painted in order instead, straight after the grass.
import { THREE } from './lib.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Call once a scene's ground is built. Joins flat bits made of the same stuff and fixes the order they're drawn in. */
export function layGround(scene) {
  const box = new THREE.Box3(), flat = [], paint = new Map(); scene.updateMatrixWorld(true);
  for (const m of [...scene.children]) { if (!m.isMesh || m.isInstancedMesh || m.children.length || m.material.type !== 'MeshStandardMaterial') continue; m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); if (box.max.y - box.min.y > 0.06 || box.max.y > 0.08 || box.min.y < -0.02) continue; flat.push({ m, y: Math.round(box.max.y * 2000) / 2000 }); }
  flat.sort((a, b) => a.y - b.y || a.m.material.id - b.m.material.id); let order = -90, last = null;
  const stuff = q => { if (!paint.has(q)) { const c = q.clone(); c.depthTest = c.depthWrite = false; if (q.transparent) { c.transparent = false; c.blending = THREE.CustomBlending; } paint.set(q, c); } return paint.get(q); };
  const close = () => { if (!last) return; const { L, q } = last, g = L.length > 1 ? mergeGeometries(L.map(m => { const c = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); return c.applyMatrix4(m.matrixWorld); }), false) : null, o = g ? new THREE.Mesh(g, stuff(q)) : L[0]; if (g) { for (const m of L) { scene.remove(m); m.geometry.dispose(); } scene.add(o); } o.material = stuff(q); o.receiveShadow = true; o.castShadow = false; o.renderOrder = order++; last = null; };
  for (const { m, y } of flat) {
    if (y < 0.002) { m.renderOrder = -100; continue; } // the grass itself: everything else is measured against it
    const kinds = Object.keys(m.geometry.attributes).sort().join(); if (last && last.q === m.material && last.kinds === kinds && y - last.y < 0.006) last.L.push(m); else { close(); last = { q: m.material, L: [m], y, kinds }; }
  }
  close();
}
