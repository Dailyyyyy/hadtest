// The walk all the way round: HaYehudim Street to the right of the front door, the square by the Hurva, the covered
// passage, the stairs at Gate 4, the Cardo below the studio, the tunnel, the open Cardo, and the stairs back up.
// Measured and painted from the owner's videos (dev/walk). Each stretch loads when a visitor comes near it, and leaves
// the graphics memory when they are far away.
import * as THREE from 'three';
import { V } from './scene.js';
import { ground as lane } from './street.js';

let W = null; const NEAR = 4.5, AWAY = 8; const { min, max, floor, hypot } = Math;
// height of the ground: the measured net for each floor; the lane by the front door keeps its own
export function ground(x, d, lv = 0) {
  if (!lv && (d > -5.25 && x > -6.5 && x < 2.6 || !W || x < W.join[0] && x > -13.7)) return lane(x, d); const n = W.ground[lv], u = max(0, min(n.w - 1.001, (x - n.x0) / n.c)), v = max(0, min(n.h - 1.001, (d - n.d0) / n.c)), i = floor(u), j = floor(v), a = u - i, b = v - j, q = (i, j) => n.z[j * n.w + i] / 1000;
  const h = (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; if (lv || x > W.join[1] || x < -13.7) return h; const t = (x - W.join[0]) / (W.join[1] - W.join[0]); return lane(x, d) * (1 - t) + h * t;
}

// Close up, the grain of the stone goes on where the picture ends: fine pits and speckle from one small repeating picture, gone a few steps away
const GRAIN = { vert: ['#include <common>', '#include <common>\nattribute float rough; varying float vRough; varying vec3 vAt, vSee;', '#include <project_vertex>', '#include <project_vertex>\nvRough = rough; vAt = position; vSee = mvPosition.xyz;'],
  frag: ['#include <common>', '#include <common>\nuniform sampler2D grain; varying float vRough; varying vec3 vAt, vSee;', '#include <map_fragment>', `#include <map_fragment>
  { vec3 n = abs(normalize(cross(dFdx(vAt), dFdy(vAt)))); vec2 q = n.y > .6 ? vAt.xz : n.x > n.z ? vAt.zy : vAt.xy; float k = vRough * (1. - smoothstep(1.2, 9., length(vSee)));
    float a = texture2D(grain, q * 1.7).g - .5, b = texture2D(grain, q.yx * .61 + .37).g - .5; if (k > .001) diffuseColor.rgb *= max(.35, 1. + k * (a * .85 + b * .55)); }`] };
// The columns stay large, so that they do not change as one walks up to them. Every other picture holds what stands close together (dev/cardo/pack.py). It is large only while a visitor is near what is on it, and small further off, so the whole walk fits in the memory of a phone
const small = matchMedia('(pointer: coarse)').matches, SIZE = small ? [.26, .8] : [.4, navigator.deviceMemory >= 8 ? 1 : .85];
const fit = async (t, k) => { const i = t.image; if (!i) return t; await i.decode?.().catch(() => 0); const c = document.createElement('canvas'), q = Math.min(1, i.width < 700 ? Math.max(k, .5) : k); c.width = Math.max(1, Math.round(i.width * q)); c.height = Math.max(1, Math.round(i.height * q)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; return t; };
const lin = q => q < .04045 ? q / 12.92 : ((q + .055) / 1.055) ** 2.4;
export async function createWalk({ loadTex, renderer }) {
  W = await fetch('walk/walk.json').then(r => { if (!r.ok) throw new Error('walk'); return r.json(); });
  const g = new THREE.Group(); g.name = 'walk'; const Z = W.zones.map(z => ({ ...z, d1: z.box[3], state: 0, g: null }));
  const grain = await new Promise(ok => { const t = loadTex('walk/grain.jpg', () => ok(t), () => ok(t)); }); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.anisotropy = 4;
  const stony = m => { m.onBeforeCompile = q => { q.uniforms.grain = { value: grain }; const [a, b, c, d] = GRAIN.vert, [e, f, g, h] = GRAIN.frag; q.vertexShader = q.vertexShader.replace(a, b).replace(c, d); q.fragmentShader = q.fragmentShader.replace(e, f).replace(g, h); }; m.customProgramCacheKey = () => 'stony'; return m; };
  const mat = o => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, ...o }); m.userData.thin = 1; return m; };
  // one picture at the size wanted now; once the graphics card has it, the copy in the page's own memory is let go
  const picture = async (u, k) => { const t = await new Promise(ok => { const t = loadTex('walk/' + u, () => ok(t), () => ok(t)); }); await fit(t, SIZE[k]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; renderer.initTexture(t); if (t.image?.getContext) t.image.width = t.image.height = 1; return t; };
  // a visitor comes closer or leaves: the same picture again, larger or smaller
  async function resize(z, m, k) { const o = z.g, t = await picture(m.userData.pic, k); if (z.g !== o || !t.image) { t.dispose(); if (z.g === o) m.userData.wait = performance.now() + 8000; return; } const old = m.material.map; m.material.map = t; m.userData.size = k; old?.dispose(); }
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
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (m.s) geo.setAttribute('rough', new THREE.BufferAttribute(Float32Array.from(m.s, q => q / 100), 1)); if (m.c) geo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(m.c, q => lin(q / 255)), 3)); geo.setIndex(n > 65535 ? new THREE.BufferAttribute(Uint32Array.from(m.i), 1) : new THREE.BufferAttribute(Uint16Array.from(m.i), 1));
        geo.computeBoundingBox(); const B = geo.boundingBox, at = [B.min.x, B.max.x, -B.max.z, -B.min.z], size = +(!!m.t && !m.a && (!!m.k || seen(z, at) < NEAR));
        const t = !m.t ? null : m.a ? await new Promise(ok => { const t = loadTex('walk/' + m.t, () => ok(t), () => ok(t)); }) : await picture(m.t, size); if (t && m.a) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; }
        const k = new THREE.Mesh(geo, (m.s ? stony : q => q)(mat({ ...(t ? { map: t } : {}), ...(m.a ? { alphaTest: .3, alphaToCoverage: true } : {}), ...(m.c ? { vertexColors: true } : {}) }))); k.matrixAutoUpdate = false; o.add(k); if (t && m.a) renderer.initTexture(t); else if (t) Object.assign(k.userData, { pic: m.t, at, size, keep: m.k });
      }
      z.g = o; g.add(o); z.state = 2;
    } catch (e) { console.warn('walk', e); z.state = 0; z.wait = performance.now() + 8000; }
  }
  const drop = z => { z.b = null; g.remove(z.g); z.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); z.g = null; z.state = 0; };
  renderer.domElement.addEventListener('webglcontextrestored', () => { for (const z of Z) if (z.state === 2) drop(z); });
  let busy = false, who = [], look = 0; const far = (z, x, d, lv, b = z.box) =>  hypot(max(b[0] - x, 0, x - b[1]), max(b[2] - d, 0, d - b[3])) + (z.on === undefined || z.on === lv ? 0 : 7); const seen = (z, b) => min(99, ...who.map(p => far(z, p.x, p.d, p.lv || 0, b) + p.more));
  const pics = function* () { for (const z of Z) if (z.state === 2) for (const m of z.g.children) if (m.userData.pic) yield [z, m, seen(z, m.userData.at)]; };
  return {
    group: g, ground, settled: () => !busy && !Z.some(z => !z.state && z.f < W.reach || z.state === 2 && z.g.children.some(m => m.userData.pic && !m.userData.size && seen(z, m.userData.at) < NEAR)), data: W, zones: Z, area: W.area, gates: W.gates, solids: W.solids.map(l => l.map(s => { const q = s.slice(0, 4); if (s[4]) q.low = 1; return q; })),
    // near ones first, one at a time; the farthest leave when there are too many for a phone
    update(me, out, extra = []) {
      const v = W.see; who = [{ x: me.x, d: me.d, lv: me.lv, more: 0 }, ...extra.map(p => ({ x: p.x, d: p.d, lv: p.lv, more: 3 }))]; for (const z of Z) { z.f = min(far(z, me.x, me.d, me.lv), ...extra.map(p => far(z, p.x, p.d, p.lv || 0) + 3)); if (z.g) { z.g.visible = out(z) && far(z, me.x, me.d, me.lv) < v; for (const s of z.b || []) s.rotation.y = Math.atan2(me.x - s.position.x, -me.d - s.position.z); } }
      if (busy) return; const near = Z.filter(z => !z.state && z.f < W.reach && !(z.wait > performance.now())).sort((a, b) => a.f - b.f)[0];
      if (near) { busy = true; load(near).finally(() => { busy = false; }); return; }
      if (performance.now() > look) { look = performance.now() + 120; let w = null, best = 1e9; for (const [z, m, f] of pics()) { const u = m.userData, k = u.size ? f > AWAY && !u.keep ? -f : 1e9 : f < NEAR && !(u.wait > performance.now()) ? f : 1e9; if (k < best) best = k, w = [z, m, u.size ? 0 : 1]; } if (w) { busy = true; look = 0; resize(...w).finally(() => { busy = false; }); return; } }
      const on = Z.filter(z => z.state === 2 && z.f > W.reach + 10); if (on.length && Z.filter(z => z.state === 2).length > W.keep) drop(on.sort((a, b) => b.f - a.f)[0]);
    },
    ready: (x, d, lv) => Z.every(z => z.state === 2 || far(z, x, d, lv) > 6),
  };
}
