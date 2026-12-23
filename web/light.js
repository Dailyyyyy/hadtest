// Applies the pre-computed (path-traced) light to every surface as vertex colours.
// light.json holds base64 of 3 bytes per vertex, sqrt-encoded, in scene traversal order.
import * as THREE from 'three';
export function applyLight(root, bytes) {
  let k = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.material.userData.bake || o.material.userData.thin || o.userData.mirror) return;
    const n = o.geometry.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) { const b = bytes ? bytes[k++] / 255 : .8; c[i] = b * b * 1.5; }
    o.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
  });
  if (bytes && k !== bytes.length) console.error('light.json does not match the scene: re-run the bake', k, bytes.length);
}

// Joins the hundreds of small static meshes into a handful of draw calls.
export function mergeStatic(root, keep) {
  root.updateMatrixWorld(true);
  const groups = new Map(), gone = [];
  root.traverse(o => {
    if (!o.isMesh || o.userData.mirror || !o.material.userData.bake || o.material.userData.thin) return;
    for (let p = o; p; p = p.parent) if (keep.includes(p)) return;
    const m = o.material, key = m.map ? m.uuid : m.side === THREE.DoubleSide ? 'plain' : 'plain1';
    if (!groups.has(key)) groups.set(key, { m, list: [] });
    groups.get(key).list.push(o); gone.push(o);
  });
  for (const { m, list } of groups.values()) {
    let nv = 0, ni = 0; for (const o of list) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = m.map ? new Float32Array(nv * 2) : null, I = new Uint32Array(ni), v = new THREE.Vector3(); let a = 0, b = 0;
    for (const o of list) {
      const g = o.geometry, p = g.attributes.position, c = g.attributes.color, u = g.attributes.uv, k = m.map ? { r: 1, g: 1, b: 1 } : o.material.color;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, (a + i) * 3); C[(a + i) * 3] = c.getX(i) * k.r; C[(a + i) * 3 + 1] = c.getY(i) * k.g; C[(a + i) * 3 + 2] = c.getZ(i) * k.b; if (U) { U[(a + i) * 2] = u.getX(i); U[(a + i) * 2 + 1] = u.getY(i); } }
      const n = g.index ? g.index.count : p.count; for (let i = 0; i < n; i++) I[b++] = a + (g.index ? g.index.getX(i) : i); a += p.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const mm = m.map ? m : new THREE.MeshBasicMaterial({ vertexColors: true, side: m.side }); root.add(new THREE.Mesh(g, mm));
  }
  for (const o of gone) { o.removeFromParent(); o.geometry.dispose(); }
}
