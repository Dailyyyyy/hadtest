// A light in everything that can be clicked: it swells and fades slowly, and stays on while the object is pointed at.
import * as THREE from 'three';
import { V } from './scene.js';

const BEAT = 4.4, M = .17; // seconds from one swell to the next; how far the light reaches past the edge, in metres
// distance to the outline: a rectangle, or one with a round top (r wide, k high)
const outline = `varying vec2 q; uniform vec2 size, half_, mid, arch; uniform float on;
float edge(vec2 p){ float c = half_.y - arch.y; if (arch.x > 0. && p.y > c) return length(vec2(p.x, (p.y - c) * arch.x / arch.y)) - arch.x; vec2 d = abs(p) - half_; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }`;
const vertexShader = 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
// the object itself gets brighter, in its own colours
const inner = `${outline} void main(){ float d = edge((q - mid) * size); gl_FragColor = vec4(vec3(1., .9, .68) * on * .52 * smoothstep(.006, -.012, d), 1.); }`;
// and a golden light comes out from behind its edge
const outer = `${outline} uniform float fill; void main(){ float d = edge((q - mid) * size); vec2 b = size * (.5 - abs(q - .5)); float a = d > 0. ? exp(-d / .05) : max(exp(d / .014), fill);
  gl_FragColor = vec4(1., .85, .42, min(1., a * on * .95) * smoothstep(0., .05, min(b.x, b.y))); }`;

// a rounded thing, such as a cushion: brighter in its own colour, with gold along its rim
const roundVertex = 'varying vec3 n, e; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }';
const roundInner = 'uniform float on; void main(){ gl_FragColor = vec4(vec3(1., .9, .68) * on * .8, 1.); }';
const roundOuter = 'varying vec3 n, e; uniform float on; void main(){ float r = 1. - abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(1., .8, .38, on * (.1 + .8 * r * r)); }';

// around Cookie: gold on the floor, and his own fur a little brighter
const floorLight = 'varying vec2 q; uniform float on; void main(){ vec2 p = (q - .5) * vec2(.8, 1.05); float d = length(p / vec2(.17, .29)) - 1.; float a = d > 0. ? exp(-d * 3.2) : 1.; vec2 b = vec2(.4, .525) - abs(p); gl_FragColor = vec4(1., .82, .38, a * on * .9 * smoothstep(0., .1, min(b.x, b.y))); }';

export function createGlow({ scene, S, still, dog }) {
  const list = [];
  function light(target, w, h, { arch = [0, 0], fill = 0, k = 1, geometry, size = [w + 2 * M, h + 2 * M], mid = [.5, .5], side = THREE.FrontSide, parts, most = 1 }) {
    const uniforms = { size: { value: new THREE.Vector2(...size) }, mid: { value: new THREE.Vector2(...mid) }, half_: { value: new THREE.Vector2(w / 2, h / 2) }, arch: { value: new THREE.Vector2(...arch) }, on: { value: 0 }, fill: { value: fill } };
    const base = { uniforms, vertexShader, side, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const o = new THREE.Group(), dst = { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor };
    if (parts) for (const q of parts) for (const m of [{ fragmentShader: roundInner, ...dst }, { fragmentShader: roundOuter }]) { const c = new THREE.Mesh(q.geometry.clone(), new THREE.ShaderMaterial({ ...base, vertexShader: roundVertex, ...m })); c.position.copy(q.position); c.quaternion.copy(q.quaternion); o.add(c); }
    const g = parts ? null : geometry || new THREE.PlaneGeometry(...size);
    if (g) o.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, fragmentShader: inner, ...dst })), new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, fragmentShader: outer })));
    o.children.forEach((m, i) => { m.renderOrder = 5 + i; }); o.visible = false; list.push({ target, o, on: uniforms.on, k, most }); return o;
  }
  const hang = (target, w, h, out, o, a = target) => { const m = light(target, w, h, o); m.position.copy(V(...a.at)).add(new THREE.Vector3(a.n[0], 0, -a.n[1]).multiplyScalar(out)); m.rotation.y = Math.atan2(a.n[0], -a.n[1]); scene.add(m); };
  for (const c of S.cases) hang(c, c.w, c.hh, .032, { arch: [c.w / 2, Math.min(c.hh * .5, c.w * .53)] });
  for (const a of S.arts) {
    if (a.mesh) { const m = light(a, a.w * .96, a.hh, { arch: [a.w * .48, a.w * .42], geometry: a.mesh.geometry.clone(), size: a.size, mid: a.mid, side: THREE.DoubleSide, fill: .12 }); m.position.copy(a.mesh.position); scene.add(m); } // carved in the curved wall
    else if (a.flat) { const f = a.flat, m = light(a, a.w, f.depth, { arch: [a.w / 2, f.r], fill: 0, k: .3, most: .45 }), b = a.sign; m.position.copy(V(a.at[0], f.h + .006, a.at[2])); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); scene.add(m); hang(a, b.w, b.hh, .012, { fill: .05 }, { at: b.at, n: a.n }); } // lying down, with its sign on the wall
    else hang(a, a.w, a.hh, .006, { fill: a.book ? .2 : .05 });
  }
  for (const p of S.photos) hang(p, p.w, p.hh, .006, { fill: .05 });
  { const [w, h] = S.door.leaf, m = light('door', w, h, { side: THREE.DoubleSide, fill: .1, k: .8 }); m.position.set(w / 2, h / 2, 0); S.door.group.add(m); }
  { const o = S.nook, h = o.h1 - o.h0; hang('nook', o.w, h, .012, { arch: [o.w / 2, o.r], fill: .1, k: .8 }, { at: [o.x, o.h0 + h / 2, o.d], n: [-1, 0] }); }

  for (const s of S.seats) { s.body = light(s, 1, 1, { parts: s.parts }); scene.add(s.body); s.body.updateMatrixWorld(true); }

  { const e = S.eight, ball = new THREE.Mesh(new THREE.SphereGeometry(e.s / 2, 40, 28)); ball.position.copy(V(...e.at)); scene.add(light('eight', 1, 1, { parts: [ball], k: .8 })); }

  { const on = { value: 0 }, m = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.05), new THREE.ShaderMaterial({ uniforms: { on }, vertexShader, fragmentShader: floorLight, transparent: true, depthWrite: false, toneMapped: false })), o = new THREE.Group(), c = S.cookie;
    m.rotation.x = -Math.PI / 2; m.position.z = -.04; m.renderOrder = -.5; o.add(m); o.position.copy(V(c.x, .01, c.d)); o.rotation.y = c.turn; o.visible = false; scene.add(o); list.push({ target: 'cookie', o, on, k: .8, also: v => dog.shine(v) }); }

  let t = 0;
  return {
    list, BEAT,
    // hot: what is pointed at. quiet: nothing swells, such as while one object is looked at closely. off: says what cannot be clicked from here
    update(dt, hot, quiet, off) {
      t += dt; const s = .5 - .5 * Math.cos(t / BEAT * 2 * Math.PI), swell = quiet ? 0 : still ? .4 : .62 * s * s * (3 - 2 * s);
      for (const l of list) {
        const want = off(l.target) ? 0 : l.target === hot ? l.most ?? 1 : swell * l.k;
        l.on.value = still ? want : l.on.value + (want - l.on.value) * (1 - Math.exp(-dt * 7)); l.o.visible = l.on.value > .004; l.also?.(l.on.value);
      }
    },
  };
}
