// The walk all the way round: HaYehudim Street to the right of the front door, the square by the Hurva, the covered
// passage, the stairs at Gate 4, the Cardo below the studio, the tunnel, the open Cardo, and the stairs back up.
// Measured and painted from the owner's videos (dev/walk). Each stretch loads when a visitor comes near it, and leaves
// the graphics memory when they are far away.
import * as THREE from 'three';
import { V } from './scene.js';
import { ground as lane } from './street.js';

let W = null; const { min, max, floor, hypot } = Math;
// height of the ground: the measured net for each floor; the lane by the front door keeps its own
export function ground(x, d, lv = 0) {
  if (!lv && (d > -5.25 && x > -6.5 && x < 2.6 || !W || x < W.join[0] && x > -13.7)) return lane(x, d); const n = W.ground[lv], u = max(0, min(n.w - 1.001, (x - n.x0) / n.c)), v = max(0, min(n.h - 1.001, (d - n.d0) / n.c)), i = floor(u), j = floor(v), a = u - i, b = v - j, q = (i, j) => n.z[j * n.w + i] / 1000;
  const h = (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; if (lv || x > W.join[1] || x < -13.7) return h; const t = (x - W.join[0]) / (W.join[1] - W.join[0]); return lane(x, d) * (1 - t) + h * t;
}

const lin = q => q < .04045 ? q / 12.92 : ((q + .055) / 1.055) ** 2.4;
export async function createWalk({ loadTex, renderer }) {
  W = await fetch('walk/walk.json').then(r => { if (!r.ok) throw new Error('walk'); return r.json(); });
  const g = new THREE.Group(); g.name = 'walk'; const Z = W.zones.map(z => ({ ...z, d1: z.box[3], state: 0, g: null }));
  const mat = o => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, ...o }); m.userData.thin = 1; return m; };
  async function load(z) {
    z.state = 1;
    try {
      const data = await fetch(`walk/${z.id}.json`).then(r => { if (!r.ok) throw new Error(z.id); return r.json(); }), o = new THREE.Group(); o.name = 'walk ' + z.id;
      for (const m of data.m) {
        if (m.b) { // crowns of trees: pictures that turn to the visitor
          const t = await new Promise(ok => { const t = loadTex('walk/' + m.t, () => ok(t), () => ok(t)); }), k = mat({ map: t, alphaTest: .35, alphaToCoverage: true }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
          for (const b of m.b) { const q = new THREE.PlaneGeometry(b.w, b.w * b.k), [u0, v0, u1, v1] = b.u; q.attributes.uv.array.set([u0, v1, u1, v1, u0, v0, u1, v0]); const s = new THREE.Mesh(q, k); s.position.copy(V(b.x, b.h, b.d)); s.name = 'crown'; o.add(s); (z.b ||= []).push(s); } continue;
        }
        const n = m.p.length / 3, P = new Float32Array(n * 3), U = new Float32Array(n * 2); for (let i = 0; i < n; i++) { P[3 * i] = m.p[3 * i] / 1000; P[3 * i + 1] = m.p[3 * i + 1] / 1000; P[3 * i + 2] = -m.p[3 * i + 2] / 1000; if (m.u) U[2 * i] = m.u[2 * i] / 8192, U[2 * i + 1] = m.u[2 * i + 1] / 8192; }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (m.c) geo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(m.c, q => lin(q / 255)), 3)); geo.setIndex(n > 65535 ? new THREE.BufferAttribute(Uint32Array.from(m.i), 1) : new THREE.BufferAttribute(Uint16Array.from(m.i), 1));
        const t = m.t ? await new Promise(ok => { const t = loadTex('walk/' + m.t, () => ok(t), () => ok(t)); }) : null; if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (m.a) t.wrapS = THREE.RepeatWrapping; }
        const k = new THREE.Mesh(geo, mat({ ...(t ? { map: t } : {}), ...(m.a ? { alphaTest: .3, alphaToCoverage: true } : {}), ...(m.c ? { vertexColors: true } : {}) })); k.matrixAutoUpdate = false; o.add(k); if (t) renderer.initTexture(t);
      }
      z.g = o; g.add(o); z.state = 2;
    } catch (e) { console.warn('walk', e); z.state = 0; z.wait = performance.now() + 8000; }
  }
  const drop = z => { z.b = null; g.remove(z.g); z.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); z.g = null; z.state = 0; };
  let busy = false; const far = (z, x, d, lv) => { const b = z.box; return hypot(max(b[0] - x, 0, x - b[1]), max(b[2] - d, 0, d - b[3])) + (z.lv === undefined || z.lv === lv ? 0 : 7); };
  return {
    group: g, ground, settled: () => !busy && !Z.some(z => !z.state && z.f < W.reach), data: W, zones: Z, area: W.area, gates: W.gates, solids: W.solids.map(l => l.map(s => { const q = s.slice(0, 4); if (s[4]) q.low = 1; return q; })),
    // near ones first, one at a time; the farthest leave when there are too many for a phone
    update(me, out, extra = []) {
      const v = W.see; for (const z of Z) { z.f = min(far(z, me.x, me.d, me.lv), ...extra.map(p => far(z, p.x, p.d, p.lv || 0) + 3)); if (z.g) { z.g.visible = out(z) && far(z, me.x, me.d, me.lv) < v; for (const s of z.b || []) s.rotation.y = Math.atan2(me.x - s.position.x, -me.d - s.position.z); } }
      if (busy) return; const near = Z.filter(z => !z.state && z.f < W.reach && !(z.wait > performance.now())).sort((a, b) => a.f - b.f)[0];
      if (near) { busy = true; load(near).finally(() => { busy = false; }); return; }
      const on = Z.filter(z => z.state === 2 && z.f > W.reach + 10); if (on.length && Z.filter(z => z.state === 2).length > W.keep) drop(on.sort((a, b) => b.f - a.f)[0]);
    },
    ready: (x, d, lv) => Z.every(z => z.state === 2 || far(z, x, d, lv) > 6),
  };
}
