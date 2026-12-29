// Cookie, lying on the floor between the Zoola and Hadaya's Book. The model and its movements are in cookie/; it arrives after the room is up.
import * as THREE from 'three';
import { buildCookie } from './cookie/cookie.js';

const FRONT = 1, REST = 2; // layers: the eyes see one of the two, the mirror the other
export function createDog({ scene, renderer, cam, V, spot, mirror, still }) {
  let dog = null, twin = null, t = 0, turn = 0, here = false; const get = async (f, as) => { const r = await fetch('cookie/' + f); if (!r.ok) throw new Error(f); return r[as](); };
  const box = new THREE.Sphere(), view = new THREE.Frustum(), m4 = new THREE.Matrix4(), now = new THREE.Vector3(), sorted = new THREE.Vector3(9, 9, 9);
  // in the mirror he is seen from behind, so the same fur is drawn once more, in the order that suits that side
  function reflect() {
    const src = dog.mesh.material, n = dog.meta.count, data = dog.uniforms.data.value.image.data, geo = new THREE.InstancedBufferGeometry(), order = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
    geo.index = dog.mesh.geometry.index; geo.setAttribute('position', dog.mesh.geometry.attributes.position); geo.setAttribute('order', order); geo.instanceCount = n; geo.boundingSphere = dog.mesh.geometry.boundingSphere;
    const o = { glslVersion: THREE.GLSL3, vertexShader: src.vertexShader, fragmentShader: src.fragmentShader, uniforms: { ...dog.uniforms, viewport: { value: new THREE.Vector2(1024, 1536) }, linearOutput: { value: 1 } } };
    for (const k of ['transparent', 'depthWrite', 'depthTest', 'side', 'blending', 'blendSrc', 'blendDst', 'blendEquation']) o[k] = src[k];
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial(o)); dog.mesh.layers.set(FRONT); cam.layers.enable(FRONT); mesh.layers.set(REST); mirror.camera.layers.enable(REST); dog.group.add(mesh);
    const key = new Uint16Array(n), count = new Uint32Array(4097), last = new THREE.Vector3(9, 9, 9), now = new THREE.Vector3(), mv = new THREE.Matrix4();
    return { mesh, sort() {
      const e = mv.multiplyMatrices(mirror.camera.matrixWorldInverse, mesh.matrixWorld).elements; if (last.distanceToSquared(now.set(e[2], e[6], e[10])) < 4e-4) return false; last.copy(now);
      let lo = 1e9, hi = -1e9; const at = i => e[2] * data[i] + e[6] * data[i + 1] + e[10] * data[i + 2]; for (let i = 0; i < n; i++) { const v = at(i * 16); if (v < lo) lo = v; if (v > hi) hi = v; }
      const s = 4095 / (hi - lo || 1); count.fill(0); for (let i = 0; i < n; i++) { key[i] = (at(i * 16) - lo) * s; count[key[i] + 1]++; }; for (let i = 0; i < 4096; i++) count[i + 1] += count[i]; for (let i = 0; i < n; i++) order.array[count[key[i]]++] = i; order.needsUpdate = true; return true;
    } };
  }
  async function load() {
    const [meta, model] = await Promise.all([get('cookie.json', 'json'), get('cookie-data.json', 'json')]), raw = atob(model.data), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i);
    // the outermost fringe on his left is thin and comes apart when seen from his right: it fades out, sooner higher up and toward the tail. Opacity above 2 marks fur the camera never saw
    const f = new Float32Array(b.buffer); for (let i = 0; i < f.length; i += 16) { const edge = f[i + 2] > .02 ? .125 : .112 - .3 * Math.max(0, f[i + 1] - .05) - .7 * Math.max(0, -.125 - f[i + 2]), k = Math.min(1, Math.max(0, (f[i] - edge) / .018)), base = f[i + 3] > 1.5 ? 2 : 0; if (k) f[i + 3] = base + (f[i + 3] - base) * (1 - k); }
    dog = buildCookie(THREE, b.buffer, meta); dog.alive = dog.follow = !still; dog.group.position.copy(V(spot.x, .006, spot.d)); dog.group.rotation.y = spot.turn;
    const q = meta.shadow, shade = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.d), new THREE.MeshBasicMaterial({ map: await new THREE.TextureLoader().loadAsync('cookie/shadow.png'), transparent: true, depthWrite: false, toneMapped: false })); shade.material.map.colorSpace = THREE.SRGBColorSpace;
    shade.rotation.x = -Math.PI / 2; shade.position.set(q.x, .002, q.z); shade.renderOrder = -1; dog.group.add(shade); scene.add(dog.group); dog.group.updateMatrixWorld(true);
    if (mirror) twin = reflect(); dog.update(0, cam, renderer); dog.sort(cam, true); twin?.sort(); here = true;
  }
  // where a click on him lands: the distance along the ray, or nothing. A loose egg around his body, a little bigger from afar
  const line = new THREE.Ray(), egg = new THREE.Vector3();
  const hit = ray => { if (!here || !dog.group.visible) return 0; const far = ray.origin.distanceTo(dog.group.position); if (far > 5) return 0; const k = 1 + far * .06; line.copy(ray).applyMatrix4(m4.copy(dog.group.matrixWorld).invert()); line.origin.sub(egg.set(0, .1, -.03)); line.origin.divide(egg.set(.15 * k, .14 * k, .27 * k)); line.direction.divide(egg);
    const a = line.direction.lengthSq(), b = line.origin.dot(line.direction), q = b * b - a * (line.origin.lengthSq() - 1); return q < 0 ? 0 : (-b - Math.sqrt(q)) / a; };
  return { load, hit, get here() { return here; }, shine(v) { dog?.uniforms.tint.value.setRGB(1 + v * .9, 1 + v * .75, 1 + v * .45); }, get cookie() { return dog; },
    update(dt) {
      if (!here) return; t += dt; const p = dog.group.position; dog.group.visible = cam.position.distanceTo(p) < 9 && cam.position.z < 2.5; if (!dog.group.visible) return;
      box.copy(dog.mesh.geometry.boundingSphere).applyMatrix4(dog.mesh.matrixWorld); view.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      if (view.intersectsSphere(box)) {
        dog.update(t, cam, renderer); const e = cam.matrixWorldInverse.elements; now.set(e[2], e[6], e[10]); // his own sorter lets slow turns add up unnoticed
        if (sorted.distanceToSquared(now) > 2e-4) { sorted.copy(now); dog.sort(cam, true); }
      }
      if (twin && (twin.mesh.visible = cam.position.distanceTo(p) < 3.2) && ++turn % 3 === 0) twin.sort();
    } };
}
