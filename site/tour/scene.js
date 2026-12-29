// The Hadaya studio, modelled from the walkthrough video.
// Units are metres. Plan coordinates are (x, d): x runs left/right across the shop,
// d runs from the street (d < -5) through the corridor to the mirror wall (d = 4.7).
import * as THREE from 'three';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { Reflector } from './lib/Reflector.js';

export const V = (x, h, d) => new THREE.Vector3(x, h, -d);
const lerp = (a, b, t) => a + (b - a) * t, { sin, cos, PI, max, min, sqrt, ceil, hypot, abs } = Math;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);

// Plan of the room, measured from the reconstruction
export const ROOM = {
  door: { x0: -.86, x1: .56, d: -4.95, h: 2.42 },
  bigArch: { x0: -.98, x1: 1.85, front: x => 1.25 + (x + .95) * .3, back: x => 1.98 + (x + .95) * .178, h: 2.2 },
  back: x => 4.62 + (x + .85) * .06,
};
const A = ROOM.bigArch, D = ROOM.door;

export function buildStudio({ loadTex, onMirror = true }) {
  const root = new THREE.Group(); const solids = []; const cases = []; const updaters = []; const photos = [];
  const tex = (n, rep) => { const t = loadTex('tex/' + n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const canvas = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

  // ---------- materials (alb = mean albedo used by the light bake) ----------
  const mat = (color, o = {}) => { const m = new THREE.MeshBasicMaterial({ color, vertexColors: true, side: THREE.DoubleSide, ...o }); m.userData.bake = true; m.userData.alb = o.alb ? new THREE.Color(o.alb) : new THREE.Color(color); delete m.alb; return m; };
  const M2 = (color, o = {}) => { const { alb, ...r } = o; const m = mat(color, r); if (alb) m.userData.alb = new THREE.Color(alb); return m; };
  const glow = (color, k = 1, o = {}) => { const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false, ...o }); m.userData.emit = new THREE.Color(color).multiplyScalar(k); return m; };
  const plT = tex('plaster.jpg', 1); plT.repeat.set(1.36, 1.36); const stT = tex('stone.jpg', 1); stT.repeat.set(.586, .586);
  const plaster = M2(0xf3efec, { map: plT, alb: 0xcdbfac }), plWarm = M2(0xf6efe2, { map: plT, alb: 0xd2c0a2 }), plWhite = M2(0xfcfaff, { map: plT, alb: 0xdcd3c8 });
  const stone = M2(0xffffff, { map: stT, alb: 0xb7a78e });
  const skirt = M2(0xa89378), wood = M2(0x6a3324), woodD = M2(0x3a1f18), black = M2(0x17130f), steel = M2(0x9a9a98), steelD = M2(0x4b4a48), white = M2(0xe9e6df), frame = M2(0x2c2723);
  const cab = M2(0xcfc2a6), cabY = M2(0xceb16a), cabE = M2(0xa8966a), red = M2(0x821a33), redD = M2(0x74172d), green = M2(0x5c7050), greenD = M2(0x42563b), clay = M2(0xa98468), birch = M2(0xcbb89a), grey = M2(0x9b9c98);

  const add = (g, m, p) => { const o = new THREE.Mesh(g, m); if (p) o.position.copy(p); root.add(o); return o; };
  // parametric patch: f(u,v)->[x,h,d]; uv(u,v)->[s,t] in metres; faces towards `see` ([x,h,d])
  function patch(f, nu, nv, m, see, uv, us) {
    const pos = [], uvs = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = us ? us(i / nu) : i / nu, v = j / nv, p = f(u, v); pos.push(p[0], p[1], -p[2]); const q = uv ? uv(u, v, p) : [p[0], p[1]]; uvs.push(q[0] / 1.5, q[1] / 1.5); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; idx.push(a, b, e, a, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i) * (see[0] - pos[i * 3]) + n.getY(i) * (see[1] - pos[i * 3 + 1]) + n.getZ(i) * (-see[2] - pos[i * 3 + 2]);
    if (s < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    return add(g, m);
  }
  const CELL = .09, seg = l => max(1, ceil(l / CELL));
  // straight wall a->b with lower/upper edge functions of u
  function wall(a, b, lo, hi, m, see, o = {}) {
    const L = hypot(b[0] - a[0], b[1] - a[1]), fl = typeof lo == 'function' ? lo : () => lo, fh = typeof hi == 'function' ? hi : () => hi;
    let H = 0; for (let i = 0; i <= 20; i++) H = max(H, fh(i / 20) - fl(i / 20));
    if (o.solid !== false) solids.push([a[0], a[1], b[0], b[1]]);
    const off = (a[0] * (b[0] - a[0]) + a[1] * (b[1] - a[1])) / L; // keeps the texture continuous across neighbouring walls
    patch((u, v) => { const l = fl(u), h = max(l, fh(u)); return [lerp(a[0], b[0], u), lerp(l, h, v), lerp(a[1], b[1], u)]; }, o.nu || seg(L), seg(H), m, see, (u, v, p) => [u * L + off, p[1]], o.us);
    if (o.skirt) { // stone skirting
      const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], s = (see[0] - a[0]) * n[0] + (see[2] - a[1]) * n[1] > 0 ? .018 : -.018, q = [n[0] * s, n[1] * s];
      patch((u, v) => { const k = v < .75 ? 1 : 0, h = v < .75 ? v / .75 * .09 : .09; return [lerp(a[0], b[0], u) + q[0] * k, h, lerp(a[1], b[1], u) + q[1] * k]; }, seg(L), 4, skirt, see);
    }
  }
  function box(x, h, d, w, hh, dd, m, o = {}) { // centre x,d ; bottom h
    const s = o.s || .12, g = o.r ? new RoundedBoxGeometry(w, hh, dd, o.rs || 3, min(o.r, w / 2.01, hh / 2.01, dd / 2.01)) : new THREE.BoxGeometry(w, hh, dd, max(1, ceil(w / s)), max(1, ceil(hh / s)), max(1, ceil(dd / s)));
    const e = add(g, m, V(x, h + hh / 2, d)); if (o.ry) e.rotation.y = o.ry; if (o.solid) { const c = cos(o.ry || 0), q = sin(o.ry || 0), k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const X = i * w / 2, Z = j * dd / 2; return [x + X * c + Z * q, d - (-X * q + Z * c)]; }); k.forEach((p, i) => solids.push([...p, ...k[(i + 1) % 4]])); } return e;
  }
  const cyl = (r0, r1, h, m, p, n = 20, open) => add(new THREE.CylinderGeometry(r0, r1, h, n, max(1, ceil(h / .12)), !!open), m, p);
  function rod(a, b, r, m, r2 = r) { const v = b.clone().sub(a), o = add(new THREE.CylinderGeometry(r2, r, v.length(), 10, 2), m, a.clone().add(b).multiplyScalar(.5)); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return o; }
  // plane decal/picture on a wall; dir = direction it faces in plan (nx,nd)
  function plane(x, h, d, w, hh, m, n, off = .006, sg = 1) { const L = hypot(...n), o = add(new THREE.PlaneGeometry(w, hh, sg, sg), m, V(x + n[0] / L * off, h, d + n[1] / L * off)); o.rotation.y = Math.atan2(n[0], -n[1]); return o; }

  // ---------- floor: beige stone pavers in a random ashlar pattern ----------
  const grainImg = loadTex('tex/paver.jpg');
  const paverT = canvas(2048, 2048, (g, W) => {
    const N = 24, c = W / N, used = Array.from({ length: N }, () => Array(N).fill(0)); g.fillStyle = '#8f8070'; g.fillRect(0, 0, W, W);
    const sizes = [[3, 2], [2, 2], [2, 3], [2, 1], [1, 2], [3, 2], [2, 2], [1, 1]], tones = ['#cbbba6', '#c5b39d', '#d3c4b0', '#c0ae98', '#cfbdab', '#c9b9a3', '#d2c2b2', '#bcaa95'];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!used[j][i]) {
      let s = [1, 1]; for (let t = 0; t < 9; t++) { const q = sizes[(rnd() * sizes.length) | 0]; let ok = 1; for (let b = 0; b < q[1]; b++) for (let a = 0; a < q[0]; a++) if (used[(j + b) % N][(i + a) % N]) ok = 0; if (ok) { s = q; break; } }
      for (let b = 0; b < s[1]; b++) for (let a = 0; a < s[0]; a++) used[(j + b) % N][(i + a) % N] = 1;
      const tone = tones[(rnd() * tones.length) | 0], sp = Array.from({ length: 26 }, () => [rnd(), rnd(), rnd(), rnd()]);
      for (const ox of [0, -W]) for (const oy of [0, -W]) {
        const x = i * c + 1.5 + ox, y = j * c + 1.5 + oy, w = s[0] * c - 3, h = s[1] * c - 3; if (x + w < 0 || y + h < 0) continue;
        g.save(); g.beginPath(); g.roundRect(x, y, w, h, 5); g.clip(); g.fillStyle = tone; g.fillRect(x, y, w, h);
        for (const q of sp) { g.fillStyle = q[2] > .5 ? 'rgba(255,240,215,.07)' : 'rgba(80,55,30,.06)'; g.beginPath(); g.ellipse(x + q[0] * w, y + q[1] * h, 8 + q[3] * 60, 5 + q[2] * 26, q[3] * 3, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(80,62,44,.16)'; g.lineWidth = 4; g.strokeRect(x, y, w, h); g.restore();
      }
    }
  }, 1);
  const floorM = M2(0xffffff, { map: paverT, alb: 0xbfa98d });
  const floorUV = (u, v, p) => [p[0] * 1.5 / 3.9 , p[2] * 1.5 / 3.9];
  patch((u, v) => [lerp(-5.2, 1.95, u), 0, lerp(-4.95, 6.05, v)], 94, 122, floorM, [0, 2, 0], floorUV);
  const streetT = tex('street.jpg'); streetT.wrapS = streetT.wrapT = THREE.MirroredRepeatWrapping; const cobble = M2(0xffffff, { map: streetT, alb: 0x8f8a80 }); // the real paving, x -3.77..1.75
  patch((u, v) => [lerp(-9, 9, u), -.04, lerp(-8.6, -4.95, v)], 70, 18, cobble, [0, 2, -6], (u, v, p) => [(p[0] + 3.77) / 5.52 * 1.5, (p[2] + 8.1) / 2.8 * 1.5]);

  // ---------- street ----------
  const outArch = u => { const x = lerp(D.x0 - .04, D.x1 + .04, u), c = (D.x0 + D.x1) / 2, w = (D.x1 - D.x0) / 2 + .04; return 1.72 + .78 * sqrt(max(0, 1 - ((x - c) / w) ** 2)); };
  const cosU = t => .5 - .5 * cos(PI * t);
  const FR = { x0: -3, x1: 2.2, h0: -.04, h1: 3.8 }, front = M2(0xffffff, { map: tex('front.jpg'), alb: 0xb7a78e }), fuv = (u, v, p) => [(p[0] - FR.x0) / (FR.x1 - FR.x0) * 1.5, (p[1] - FR.h0) / (FR.h1 - FR.h0) * 1.5]; // the real street front
  wall([-9, -5.3], [FR.x0, -5.3], -.04, 5.6, stone, [-3, 2, -7]); const nEast = root.children.length; wall([FR.x1, -5.3], [9, -5.3], -.04, 5.6, stone, [3, 2, -7]); const east = root.children.slice(nEast); wall([FR.x0, -5.3], [FR.x1, -5.3], FR.h1, 5.6, stone, [0, 2, -7], { solid: false });
  for (const [a, b] of [[FR.x0, D.x0 - .04], [D.x1 + .04, FR.x1]]) { patch((u, v) => [lerp(a, b, u), lerp(FR.h0, FR.h1, v), -5.3], seg(b - a), 43, front, [0, 2, -7], fuv); solids.push([a, -5.3, b, -5.3]); }
  patch((u, v) => { const l = outArch(u); return [lerp(D.x0 - .04, D.x1 + .04, u), lerp(l, FR.h1, v), -5.3]; }, 40, 20, front, [0, 2, -7], fuv, cosU);
  // across the street: the arched recess with the bench and the barred windows, from the photos
  const OP = { x0: 1.55, x1: -5.7, h0: -.1, h1: 5 }, opp = M2(0xffffff, { map: tex('opp.jpg'), alb: 0x8d8172 });
  patch((u, v) => [lerp(OP.x0, OP.x1, u), lerp(-.04, OP.h1, v), -8.1], 48, 30, opp, [0, 2, -7], (u, v, p) => [(p[0] - OP.x0) / (OP.x1 - OP.x0) * 1.5, (p[1] - OP.h0) / (OP.h1 - OP.h0) * 1.5]);
  const stoneB = M2(0xb9ab98, { map: stT, alb: 0x8d8172 });
  wall([-9, -8.1], [OP.x1, -8.1], -.04, 6, stoneB, [0, 2, -7], { solid: false }); wall([OP.x0, -8.1], [9, -8.1], -.04, 6, stoneB, [0, 2, -7], { solid: false }); wall([OP.x1, -8.1], [OP.x0, -8.1], OP.h1, 6, stoneB, [0, 2, -7], { solid: false });
  solids.push([-9, -8.1, 9, -8.1], [-6.4, -8.1, -6.4, -5.3], [6.4, -8.1, 6.4, -5.3]);
  box(-2.1, 0, -8.04, .2, 5.6, .13, M2(0x2c2a2b), { s: .3 }); rod(V(-1.86, 3.1, -8.05), V(-1.86, 5.6, -8.05), .02, black);
  const ends = [];
  // the street running on both ways, and the upper floors. Shown as photographed, outside the light bake
  { const thin = (o) => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, ...o }); m.userData.thin = 1; return m; };
    for (const [x, f, ry] of [[9, 'endE.jpg', -PI / 2], [-9, 'endW.jpg', PI / 2]]) { const o = add(new THREE.PlaneGeometry(2.9, 9.3), thin({ map: tex(f) }), V(x, 4.35, -6.7)); o.rotation.y = ry; ends.push(o); }
    const up = stT.clone(); up.repeat.set(7, 1.35); up.needsUpdate = true; for (const [d, h0, c] of [[-5.3, 5.6, 0xd2c4ac], [-8.1, 6, 0xb5a792]]) { const o = add(new THREE.PlaneGeometry(18, 9 - h0), thin({ map: up, color: c }), V(0, (9 + h0) / 2, d)); ends.push(o); }
  }
  const revealArch = (x0, x1, d0, d1, m, top, spring, inset = 0) => { // soffit + jambs of an arched reveal
    const c = (x0 + x1) / 2, w = (x1 - x0) / 2; patch((u, v) => { const t = u * 3.2 - .1, a = PI * min(1, max(0, (u - .28) / .44)); const x = c - w * cos(a), h = u < .28 ? spring * u / .28 : u > .72 ? spring * (1 - u) / .28 : spring + (top - spring) * sin(a); return [x, h, lerp(d0, d1, v)]; }, 64, seg(d1 - d0), m, [c, 1.2, (d0 + d1) / 2], (u, v) => [v * (d1 - d0), u * 6]); };
  revealArch(D.x0 - .04, D.x1 + .04, -5.3, -4.95, stone, 2.5, 1.72);
  solids.push([D.x0, -5.3, D.x0, -4.9], [D.x1, -5.3, D.x1, -4.9]);

  // logo signs
  const logoA = loadTex('tex/logo.png');
  const logoMat = (c, bake) => { const m = bake ? M2(c, { alphaMap: null, map: logoA, transparent: true, alphaTest: .5 }) : new THREE.MeshBasicMaterial({ color: c, map: logoA, transparent: true, side: THREE.DoubleSide, depthWrite: false }); m.userData.thin = 1; return m; };
  const textT = (s, font, w = 512, h = 128) => canvas(w, h, g => { g.fillStyle = '#fff'; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2); });
  const text = (s, font, c, w, h) => { const m = new THREE.MeshBasicMaterial({ color: c, map: textT(s, font, w, h), transparent: true, side: THREE.DoubleSide, depthWrite: false }); m.userData.thin = 1; return m; };
  // hanging show room sign on its iron bracket, manhole cover
  { const x = -.2, d = -5.82; box(x, 3.2, d, .022, .6, .72, M2(0x39435a), { s: .15 }); const m = M2(0xffffff, { map: tex('hang.jpg'), alb: 0x56607a }); for (const n of [-1, 1]) plane(x + n * .011, 3.5, d, .72, .6, m, [n, 0], .002, 5);
    rod(V(x, 3.86, -5.3), V(x, 3.86, -6.24), .014, black); rod(V(x, 4.12, -5.3), V(x, 3.87, -5.62), .01, black); for (const q of [-5.56, -6.08]) rod(V(x, 3.79, q), V(x, 3.86, q), .006, black); for (const [r, h, q] of [[.045, 3.9, -5.36], [.028, 3.905, -6.25]]) { const o = add(new THREE.TorusGeometry(r, .009, 8, 20, 5), black, V(x, h, q)); o.rotation.y = PI / 2; } }
  // the neighbour's sign and arched door
  { const x = -2.95, d = -5.8, m = M2(0xffffff, { map: tex('sign2.jpg'), alb: 0xc9bd9a }); box(x, 3.27, d, .02, .5, .8, M2(0xc9bd9a), { s: .15 }); for (const n of [-1, 1]) plane(x + n * .01, 3.52, d, .8, .5, m, [n, 0], .002, 5); rod(V(x, 3.84, -5.3), V(x, 3.84, -6.26), .014, woodD); for (const q of [-5.5, -6.1]) rod(V(x, 3.77, q), V(x, 3.84, q), .006, black);
    const sh = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h); s.absellipse(0, h, w, w * .95, 0, PI); return new THREE.ShapeGeometry(s, 20); }; add(sh(.6, 1.7), M2(0x2c2723), V(-3.75, -.03, -5.306)).rotation.y = PI; add(sh(.54, 1.7), M2(0x67653f), V(-3.75, -.02, -5.309)).rotation.y = PI; for (const h of [.95, 1.7]) box(-3.75, h, -5.315, 1.1, .04, .02, frame); box(-3.75, 1.0, -5.313, .9, .5, .01, M2(0x5a3324)); }

  // ---------- entrance door (opens) ----------
  const doorG = new THREE.Group(); doorG.position.copy(V(D.x0 + .36, 0, D.d)); root.add(doorG); // hinge beside the narrow side light
  const bar = (x0, h0, x1, h1, g, t = .055) => { const o = new THREE.Mesh(new THREE.BoxGeometry(abs(x1 - x0) + (x1 == x0 ? t : 0), abs(h1 - h0) + (h1 == h0 ? t : 0), .06), frame); o.position.set((x0 + x1) / 2, (h0 + h1) / 2, 0); (g || root).add(o); if (!g) o.position.z = -D.d; return o; };
  const glass = new THREE.MeshBasicMaterial({ color: 0xd9e6ee, transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false }); glass.userData.thin = 1;
  const xL = D.x0 + .33, xR = D.x1 - .3, dc = (D.x0 + D.x1) / 2, dw = (D.x1 - D.x0) / 2, arcH = x => 1.72 + .72 * sqrt(max(0, 1 - ((x - dc) / dw) ** 2));
  const LW = xR - xL - .03, topH = arcH(xL) - .03;
  bar(.03, .03, .03, topH, doorG); bar(LW, .03, LW, topH, doorG); for (const h of [.12, .84, 1.12, topH - .02]) bar(0, h, LW, h, doorG, h == .12 ? .16 : .06);
  { const g = new THREE.Mesh(new THREE.PlaneGeometry(LW, topH), glass); g.position.set(LW / 2, topH / 2, 0); doorG.add(g); const l = new THREE.Mesh(new THREE.PlaneGeometry(.5, .44), logoMat(0x14110f)); l.position.set(LW / 2, 1.76, .034); doorG.add(l); const s = new THREE.Mesh(new THREE.PlaneGeometry(.17, .043), text('Since 1983', '600 74px "Open Sans",Arial', '#14110f')); s.position.set(LW / 2 + .17, 1.6, .034); doorG.add(s); const k = new THREE.Mesh(new THREE.BoxGeometry(.12, .018, .13), M2(0xb39150)); k.position.set(LW - .1, .98, 0); doorG.add(k); const pl = new THREE.Mesh(new THREE.BoxGeometry(.05, .24, .075), frame); pl.position.set(LW - .07, .96, 0); doorG.add(pl); const cl = new THREE.Mesh(new THREE.BoxGeometry(.24, .055, .05), black); cl.position.set(.3, topH - .09, .055); doorG.add(cl); }
  bar(xL, 0, xL, arcH(xL)); bar(xR, 0, xR, arcH(xR)); bar(D.x0 + .02, 0, D.x0 + .02, 1.75); bar(D.x1 - .02, 0, D.x1 - .02, 1.75); bar(xL, topH + .03, xR, topH + .03);
  for (const [a, b] of [[D.x0, xL], [xR, D.x1]]) for (const h of [.12, .84, 1.12]) bar(a, h, b, h, null, h == .12 ? .16 : .06);
  for (let i = 0; i < 24; i++) { const p = i / 24 * PI, q = (i + 1) / 24 * PI, a = V(dc - dw * cos(p), 1.72 + .74 * sin(p), D.d), b = V(dc - dw * cos(q), 1.72 + .74 * sin(q), D.d); rod(a, b, .03, frame); }
  { const s = new THREE.Shape(); s.moveTo(D.x0, 0); s.lineTo(D.x1, 0); s.lineTo(D.x1, 1.72); s.absellipse(dc, 1.72, dw, .74, 0, PI); const g = add(new THREE.ShapeGeometry(s, 24), glass, V(0, 0, D.d + .001)); g.visible = true; }
  solids.push([D.x0, D.d, xL, D.d], [xR, D.d, D.x1, D.d]); const door = { group: doorG, open: 0, target: 0, way: 1, solid: [xL, D.d, xR, D.d], at: [dc, 1.24, D.d], w: D.x1 - D.x0, h: 2.4, d: D.d, leaf: [LW, topH] }; // way: which side it swings to, 1 is into the shop

  // ---------- entrance hall + corridor ----------
  const b1 = { x0: -1.17, x1: 1.42, s: 1.88, t: 2.86 }, b2 = { x0: -1.45, x1: 1.86, s: 2.2, t: 3.05 };
  const vault = (b, x) => { const c = (b.x0 + b.x1) / 2, w = (b.x1 - b.x0) / 2; return b.s + (b.t - b.s) * sqrt(max(0, 1 - min(1, abs(x - c) / w) ** 2.2)); };
  const S1 = [.3, 1.4, -2.5], S2 = [.4, 1.4, .4], S3 = [.5, 1.4, 3.6], see0 = [dc, 1.2, -4.4];
  const DW = -3.82; // inner face of the thick street wall
  revealArch(D.x0 - .02, D.x1 + .02, D.d, DW, plaster, 2.47, 1.72); solids.push([D.x0 - .02, D.d, D.x0 - .02, DW], [D.x1 + .02, D.d, D.x1 + .02, DW]);
  { const x0 = D.x0 - .02, x1 = D.x1 + .02, c = (x0 + x1) / 2, w = (x1 - x0) / 2, lo = u => 1.72 + .75 * sqrt(max(0, 1 - ((lerp(x0, x1, u) - c) / w) ** 2));
    wall([x0, DW], [x1, DW], lo, u => max(lo(u), vault(b1, lerp(x0, x1, u))), plaster, S1, { solid: false, us: cosU, nu: 30 });
    wall([x1, DW], [b1.x1, DW], 0, u => vault(b1, lerp(x1, b1.x1, u)), plaster, S1, { skirt: 1, us: t => 1 - (1 - t) ** 2, nu: 14 });
    wall([b1.x0, DW], [x0, DW], 0, u => vault(b1, lerp(b1.x0, x0, u)), plaster, S1, { skirt: 1, nu: 6 }); }
  wall([b1.x1, DW], [1.36, -.47], 0, 1.89, plaster, S1, { skirt: 1 });              // right wall, three cases
  wall([-1.17, DW], [-1.2, -2.12], 0, 1.89, plaster, S1, { skirt: 1 });            // left wall behind the counter
  wall([-1.2, -2.12], [-.27, -1.84], 0, 1.84, plaster, S1, { skirt: 1 });          // pier, front
  wall([-.27, -1.84], [-.32, -.62], 0, 1.84, plaster, [.6, 1.4, -1.2], { skirt: 1 }); // pier, corridor side
  wall([-.32, -.62], [-.62, -.55], 0, 2.4, plaster, S2, { skirt: 1 });
  patch((u, v) => { const f = lerp(-1.84, -.6, v); return [lerp(-1.3, lerp(-.27, -.32, v), u), 1.84, f - (1 - u) * .28 * (1 - v)]; }, 12, 14, plaster, [0, 3, -1.2], (u, v, p) => [p[0], p[2]]); // shelf on top of the pier
  patch((u, v) => { const a = PI * u, c = (b1.x0 + b1.x1) / 2, w = (b1.x1 - b1.x0) / 2 + .02, x = c - w * cos(a); return [x, vault(b1, x), lerp(DW, -.47, v)]; }, 44, 38, plaster, S1, (u, v) => [v * 3.35, u * 4]);
  // rib between the two bays, stepping up to the taller vault
  patch((u, v) => { const x = lerp(b2.x0, b2.x1, u), l = x < b1.x0 ? 1.84 : x > b1.x1 ? 0 : vault(b1, x), h = vault(b2, x); return [x, lerp(l, max(l, h), v), -.47]; }, 60, 12, plaster, S2, (u, v, p) => [p[0], p[1]]);
  wall([1.36, -.47], [1.74, -.44], 0, 2.2, plaster, S2, { skirt: 1 });
  wall([1.74, -.44], [1.86, 2.02], 0, 2.24, plaster, S2, { skirt: 1 });            // right wall, second bay
  patch((u, v) => { const a = PI * u, c = (b2.x0 + b2.x1) / 2, w = (b2.x1 - b2.x0) / 2 + .02, x = c - w * cos(a); return [x, vault(b2, x), lerp(-.47, A.front(x), v)]; }, 48, 26, plaster, S2, (u, v) => [v * 2.2, u * 4.6]);
  // niche side (glass-fronted stone niche, fridge, dark window)
  wall([-.62, -.55], [-.95, -.5], 0, 2.4, plaster, S2, {}); wall([-1.42, .42], [-1.05, .4], 0, 2.4, plaster, [0, 1, -.2], { skirt: 1 }); wall([-1.05, .4], [-1.05, .47], 0, 2.4, plaster, S2);
  wall([-1.42, -.52], [-.95, -.5], 0, 2.4, plaster, [-1, 1, .1]); wall([-1.42, -.52], [-1.42, .42], 0, 2.6, plWhite, S2);
  wall([-1.05, .47], [-1.85, .5], 0, 2.4, plaster, [-1.2, 1, .8]); wall([-1.85, .5], [-1.85, 1.3], 0, 2.5, plaster, S2); wall([-1.85, 1.3], [-.98, 1.24], 0, 2.4, plaster, [-1.2, 1, .8]);
  patch((u, v) => [lerp(-1.9, -.95, u), 2.32 + .1 * sin(PI * v), lerp(-.55, 1.35, v)], 10, 20, plaster, [-1, 1, .4], (u, v, p) => [p[0], p[2]]);
  wall([-.97, -.5], [-.97, 1.25], u => 2.05 + .28 * sin(PI * u), 2.75, plaster, S2, { solid: false });

  // ---------- the big HADAYA arch ----------
  const ac = (A.x0 + A.x1) / 2, aw = (A.x1 - A.x0) / 2, arch = x => { const t = min(1, abs(x - ac) / aw); return A.h * (1 - t ** 2.2) ** (1 / 1.9); };
  const ax = t => ac - aw * cos(PI * t);
  patch((u, v) => { const x = ax(u), l = arch(x); return [x, lerp(l, max(l, vault(b2, x)), v), A.front(x)]; }, 64, 26, plaster, S2);
  patch((u, v) => { const x = lerp(A.x1, 1.88, u); return [x, v * vault(b2, x), A.front(x)]; }, 3, 26, plaster, S2);
  patch((u, v) => { const x = lerp(-1.45, A.x0, u); return [x, v * vault(b2, x) , A.front(x)]; }, 6, 26, plaster, S2);
  patch((u, v) => { const x = ax(u); return [x, arch(x), lerp(A.front(x), A.back(x), v)]; }, 72, 10, plaster, [ac, .6, 1.9], (u, v) => [v * .75, u * 5.5]);
  { // collision: where the arch is lower than a person
    const xr = 1.72; solids.push([xr, A.front(xr), xr, A.back(xr)]); }
  for (let i = 0; i < 6; i++) plane(.45, 2.55, A.front(.45), .7, .61, logoMat(i == 5 ? 0x5c5148 : 0x3a332d), [.3, -1], .012 + i * .004);
  plane(.68, 2.34, A.front(.68), .22, .055, text('Since 1983', '600 74px "Open Sans",Arial', '#4a4038'), [.3, -1], .03);

  // ---------- seating room ----------
  const BK = ROOM.back, WX = 1.86, CX = -1.32;
  const r3 = { x0: -1.34, x1: WX, s: 2.42, t: 2.86 };
  patch((u, v) => { const x = ax(u), l = arch(x); return [x, lerp(l, max(l, vault(r3, x)), v), A.back(x)]; }, 64, 20, plWarm, S3);
  patch((u, v) => { const x = lerp(A.x1, WX, u); return [x, v * vault(r3, x), A.back(x)]; }, 3, 26, plWarm, S3);
  patch((u, v) => { const x = lerp(r3.x0, r3.x1, u); return [x, vault(r3, x), lerp(A.back(x), BK(x), v)]; }, 40, 26, plWarm, S3, (u, v, p) => [p[0], p[2]], cosU);
  wall([CX, BK(CX)], [WX, BK(WX)], 0, u => vault(r3, lerp(CX, WX, u)), plWarm, S3, { skirt: 1, us: cosU, nu: 44 });
  wall([-.98, 1.24], [-.98, 2.72], 0, () => vault(r3, -.98), plWarm, S3, { skirt: 1 }); wall([-.98, 2.72], [CX, 2.78], 0, u => vault(r3, lerp(-.98, CX, u)), plWarm, S3, { skirt: 1 });            // damaged wall behind the armchairs
  { const y0 = 2.78, y1 = BK(CX); wall([CX, y0], [CX, y1], u => 1.5 + .85 * sqrt(max(0, 1 - (2 * u - 1) ** 2)), 2.44, plWarm, S3, { solid: false, us: cosU, nu: 30 }); }
  // right wall with the cushioned alcove
  // the Zoola: a cushioned nook under an arch, with a window on the Cardo (from the owner's photos)
  const zo = { d0: 2.5, d1: 4.36, s: .05, r: .95, x: 2.76 }, zc = (zo.d0 + zo.d1) / 2, zw = (zo.d1 - zo.d0) / 2;
  const zFront = d => zo.s + zo.r * sqrt(max(0, 1 - ((d - zc) / zw) ** 2));
  const wn = { d0: 2.8, d1: 4.24, t: 1.07, k: .46 }, wc = (wn.d0 + wn.d1) / 2, ww = (wn.d1 - wn.d0) / 2;
  const zBack = u => { const q = .17; if (u < q) return [wn.d0, lerp(zo.s, wn.k, u / q)]; if (u > 1 - q) return [wn.d1, lerp(zo.s, wn.k, (1 - u) / q)]; const a = PI * (u - q) / (1 - 2 * q); return [wc - ww * cos(a), wn.k + (wn.t - wn.k) * sin(a)]; };
  const loft = (u, v) => { const a = PI * u, b = zBack(u); return [lerp(WX, zo.x, v), lerp(zo.s + zo.r * sin(a), b[1], v), lerp(zc - zw * cos(a), b[0], v)]; };
  const smooth = M2(0xf1ece3, { alb: 0xd9d1c3 }); patch(loft, 56, 12, smooth, [2.3, .45, zc], (u, v) => [v * .9, u * 3]);
  // white panel around the nook, running down the right side as a band
  const wEnd = 4.43, zTop = d => { const o = d => zo.s + (zo.r + .13) * sqrt(max(0, 1 - ((d - zc) / (zw + .13)) ** 2)); return d > 3.36 ? 1.63 : d > 3.2 ? lerp(o(3.2), 1.63, (d - 3.2) / .16) : o(d); };
  const dW = u => u < .7 ? lerp(2.4, zc, sin(u / .7 * PI / 2) * .5 + u / .7 * .5) : lerp(zc, wEnd, (u - .7) / .3), dU = [2.4]; for (let d = 2.4; d < wEnd - .001;) { d = min(wEnd, d + (d < 2.62 || (d > 4.2 && d < 4.38) ? .02 : d > 3.18 && d < 3.38 ? .02 : .06)); for (const m of [zo.d0, zo.d1]) if (d > m && dU[dU.length - 1] < m) d = m + .0005; dU.push(d); }
  const dAt = u => dU[Math.round(u * (dU.length - 1))], zLo = d => d > zo.d0 && d < zo.d1 ? zFront(d) : 0;
  patch((u, v) => { const d = dAt(u); return [WX, lerp(zLo(d), max(zLo(d), zTop(d)), v), d]; }, dU.length - 1, 14, smooth, S3, (u, v, p) => [p[2], p[1]]);
  patch((u, v) => { const d = dAt(u); return [WX, lerp(max(zLo(d), zTop(d)), 2.44, v), d]; }, dU.length - 1, 14, plWarm, S3, (u, v, p) => [p[2], p[1]]);
  wall([WX, 2.0], [WX, 2.4], 0, 2.44, plWarm, S3); wall([WX, wEnd], [WX, BK(WX)], 0, 2.44, plWarm, S3, { skirt: 1 }); solids.push(Object.assign([WX, 2.4, WX, wEnd], { nook: 1 }));
  box(WX - .012, 1.63, (3.36 + wEnd) / 2 + .015, .03, .035, wEnd - 3.36 + .03, plWarm); box(WX - .012, 0, wEnd + .015, .03, 1.64, .03, plWarm); rod(V(WX - .006, 1.64, 3.36), V(WX - .006, zTop(3.2), 3.2), .013, plWarm);
  // oak floor, stone sill
  const oak = M2(0xcabfb8, { alb: 0x9a7c60, map: canvas(512, 1024, (g, w, h) => { for (let i = 0; i < 7; i++) { const x = i * w / 7; let y = -rnd() * h * .6; while (y < h) { const l = h * rr(.5, .9), t = rr(-10, 12); g.fillStyle = `rgb(${196 + t},${158 + t},${112 + t})`; g.fillRect(x, y, w / 7, l); g.save(); g.beginPath(); g.rect(x, y, w / 7, l); g.clip(); for (let k = 0; k < 26; k++) { const q = x + rnd() * w / 7, r = rr(-9, 9); g.strokeStyle = `rgba(120,80,42,${rr(.05, .22)})`; g.lineWidth = rr(.6, 2.4); g.beginPath(); g.moveTo(q, y); g.bezierCurveTo(q + r, y + l * .3, q - r, y + l * .6, q + r * .5, y + l); g.stroke(); } g.restore(); g.fillStyle = 'rgba(60,36,16,.55)'; g.fillRect(x, y, 1.6, l); g.fillRect(x, y, w / 7, 1.8); y += l; } } }) });
  patch((u, v) => [lerp(WX, zo.x, v), zo.s, lerp(lerp(zo.d0, zo.d1, u), lerp(wn.d0, wn.d1, u), v)], 22, 12, oak, [2.3, 1, zc], (u, v) => [u * 1.5, v * 1.5]);
  box(WX - .05, 0, zc, .13, .056, zo.d1 - zo.d0 + .1, M2(0xcdb488, { map: plT, alb: 0xbfa67c }), { s: .07 });
  // seat cushions and bolsters along both sides
  const seats = [];
  const seat = (a, b, side) => { const v = b.clone().sub(a), L = v.length(), ry = Math.atan2(v.x, v.z), g = new RoundedBoxGeometry(.37, .125, L, 4, .035), o = add(g, red, a.clone().add(b).multiplyScalar(.5)); o.position.y = .115; o.rotation.y = ry;
    const n = new THREE.Vector3(cos(ry), 0, -sin(ry)).multiplyScalar(side), c = add(new THREE.CapsuleGeometry(.082, L - .16, 6, 18), redD, o.position.clone().addScaledVector(n, .115)); c.position.y = .25; c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return [o, c]; };
  { const f = (x, d) => V(x, 0, d), sd = (a, b, o) => { const v = b.clone().sub(a), n = new THREE.Vector3(cos(Math.atan2(v.x, v.z)), 0, -sin(Math.atan2(v.x, v.z))); return n.z * o > 0 ? 1 : -1; };
    const a = f(1.93, 4.11), b = f(2.7, 4.03), c = f(1.93, 2.76), d = f(2.7, 3.0); 
    // where a visitor sits on each, and what they look at: into the studio, or out of the window
    seats.push({ id: 'left', parts: seat(a, b, sd(a, b, -1)), at: [2.5, .24, 3.96], x: 2.36, d: 3.94, studio: [-.6, .86, 2.9], window: [2.9, .66, 3.3] }, { id: 'right', parts: seat(c, d, sd(c, d, 1)), at: [2.5, .24, 3.08], x: 2.36, d: 3.0, studio: [-.6, .86, 4.0], window: [2.9, .66, 3.68] }); }
  // window: dark frame, lettering that reads from outside, daylight
  for (let i = 0; i < 40; i++) { const a = zBack(i / 40), b = zBack((i + 1) / 40); rod(V(zo.x - .015, a[1], a[0]), V(zo.x - .015, b[1], b[0]), .024, frame); } box(zo.x - .01, zo.s, wc, .05, .045, wn.d1 - wn.d0, frame);
  { const s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const p = zBack(i / 40); i ? s.lineTo(p[0] - wc, p[1]) : s.moveTo(p[0] - wc, p[1]); } const o = add(new THREE.ShapeGeometry(s), glass, V(zo.x, 0, wc)); o.rotation.y = PI / 2;
    plane(zo.x - .012, .57, 3.5, .76, .67, logoMat(0x0b0a0a), [1, 0], .002); plane(zo.x - .012, .385, 3.77, .2, .05, text('Since 1983', '600 74px "Open Sans",Arial', '#0b0a0a'), [1, 0], .002);
    for (const [d, h] of [[3.1, .3], [3.52, .3], [3.94, .3], [3.1, .68], [3.52, .8], [3.94, .68]]) { const m = glow(0xf2f6ff, .75); m.visible = false; const q = add(new THREE.PlaneGeometry(.36, .36), m, V(zo.x + .03, h, d)); q.rotation.y = -PI / 2; } }
  // art: the painting on top, the drawing and the photograph below
  const framed = (d, h, w, hh, f, m, t = .02) => { box(WX - .012, h - hh / 2 - t / 2, d, .028, hh + t, w + t, m, { s: .2 }); plane(WX - .027, h, d, w, hh, M2(0xffffff, { map: tex(f), alb: 0x8a7550 }), [-1, 0], .003, 5); };
  photos.push({ at: [WX - .03, 1.35, 3.64], n: [-1, 0], w: .29, hh: .39, src: 'tex/photo-big.jpg' }, { at: [WX - .03, 1.27, 4.1], n: [-1, 0], w: .46, hh: .58, src: 'tex/draw-big.jpg' });
  framed(4.11, 1.99, .86, .51, 'painting.jpg', black, .012); framed(4.1, 1.27, .45, .57, 'draw.jpg', woodD, .008); framed(3.64, 1.35, .27, .37, 'photo.jpg', M2(0x8a7142), .006);
  { const m = new THREE.MeshBasicMaterial({ color: 0x2b1f1a, map: tex('zoola.png'), transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.userData.thin = 1;
    const c = [2.94, 1.0], th = .2, T = .17; patch((u, v) => { const d = lerp(3.17, 2.7, u); return [WX - .004, zFront(d) + .004 + v * T, d + (v - .5) * -.05]; }, 16, 2, m, S3, (u, v) => [u * 1.5, v * 1.5]); }
  // the Cardo outside the window, and HaYehudim street running on above it: placed and textured from the owner's photos. Not part of the light bake
  const east2 = new THREE.Group(); root.add(east2); ends.push(east2); east2.settle = () => { for (const o of east) east2.add(o); }; // once lit, the wall right of the front door can be put aside too
  const cardo = new THREE.Group(); root.add(cardo); cardo.name = 'cardo';
  { const first = root.children.length, O = (c, map) => { const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, ...(map ? { map } : {}) }); m.userData.thin = 1; return m; }, P = f => { const m = O(0xffffff, tex(f)); m.toneMapped = false; return m; }, G = -2.3, T = -.1, WD = -2.8;
    // a, b, c, d: bottom left, bottom right, top right, top left. r: the part of the picture it shows, left, bottom, right, top
    const quad = (a, b, c, d, m, r = [0, 0, 1, 1]) => { const g = new THREE.BufferGeometry().setFromPoints([a, b, c, d].map(p => V(...p))); g.setAttribute('uv', new THREE.Float32BufferAttribute([r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return add(g, m); };
    const st2 = tex('stone.jpg', 1), st3 = O(0xf6e6cc, st2), st4 = O(0xe9cf9c, st2), dark = O(0x2a2725), iron = O(0x34363a);
    // paving: slabs, and near the shop the old cobbles with a lit kerb along the mosaics
    quad([2.9, G, WD], [36, G, WD], [36, G, 13], [2.9, G, 13], O(0xfdf3e4, paverT), [0, 0, 8, 4]);
    const gT = P('cardo-g.jpg'), GK = 1 - 84 / 576; for (const [x0, x1, u0, u1] of [[15.8, 7.3, 0, 1], [7.3, 2.9, 1, .48]]) quad([x0, G + .012, -2.2], [x1, G + .012, -2.2], [x1, G + .012, WD], [x0, G + .012, WD], gT, [u0, GK + .004, u1, 1]);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x1 = 14.2 - i * 5.65, d0 = -2.2 + j * 2.32; quad([x1, G + .01, d0 + 2.32], [x1 - 5.65, G + .01, d0 + 2.32], [x1 - 5.65, G + .01, d0], [x1, G + .01, d0], gT, [0, .003, 1, GK - .004]); }
    // the four mosaics under the street, each between two pillars
    const mos = P('cardo-m.jpg'), pil = P('cardo-p.jpg'), bay = (x0, x1, k, m = mos) => quad([x0, G, WD], [x1, G, WD], [x1, T, WD], [x0, T, WD], m, [.004, 1 - (k + .995) / 4, .996, 1 - (k + .008) / 4]);
    bay(6.03, 3.0, 0); bay(9.3, 6.45, 1); bay(12.68, 9.7, 2); bay(16.3, 13.1, 3); bay(19.6, 16.8, 1); bay(22.9, 20.1, 2); quad([23.4, G, WD], [36, G, WD], [36, T, WD], [23.4, T, WD], st4, [0, 0, 5, 1]);
    const PF = -2.6, top = 3.2; for (const [x0, x1] of [[5.99, 6.45], [9.27, 9.7], [12.66, 13.1], [16.3, 16.8], [19.6, 20.1], [22.9, 23.4]]) { quad([x1, G, PF], [x0, G, PF], [x0, top, PF], [x1, top, PF], pil, [.002, 0, .664, 1]); for (const x of [x0, x1]) quad([x, G, PF], [x, G, PF - .4], [x, top, PF - .4], [x, top, PF], pil, [.672, 0, .998, 1]); }
    // the railing, with its row of pointed arches
    for (const [x0, x1] of [[3, 5.99], [6.45, 9.27], [9.7, 12.66], [13.1, 16.3], [16.8, 19.6], [20.1, 22.9]]) { const d = WD - .06, n = Math.round((x1 - x0) / .135), s = (x1 - x0) / n; for (const [h, r] of [[.82, .022], [.69, .011], [.02, .011]]) rod(V(x0, h, d), V(x1, h, d), r, iron); for (const x of [x0 + .08, (x0 + x1) / 2, x1 - .08]) rod(V(x, T, d), V(x, .82, d), .024, iron);
      for (let i = 1; i < n; i++) rod(V(x0 + i * s, 0, d), V(x0 + i * s, i % 3 ? .69 : .74, d), .007, iron); for (let i = 1; i + 2 < n; i += 3) { const a = x0 + i * s, b = a + 2 * s, m = (a + b) / 2; rod(V(a, .56, d), V(m, .76, d), .007, iron); rod(V(b, .56, d), V(m, .76, d), .007, iron); } }
    // HaYehudim street above: its paving and the buildings across it
    const up2 = O(0xe8e2da, streetT); quad([2.3, -.05, WD], [36, -.05, WD], [36, -.05, -8.1], [2.3, -.05, -8.1], up2, [0, 0, 6, 1.9]);
    quad([32, T, -8], [6, T, -8], [6, 5.4, -8], [32, 5.4, -8], P('cardo-f.jpg')); quad([6, T, -8], [2.3, T, -8], [2.3, 5.4, -8], [6, 5.4, -8], st3, [0, 0, 1.6, 2.2]); quad([36, T, -8], [32, T, -8], [32, 5.4, -8], [36, 5.4, -8], st3, [0, 0, 1.6, 2.2]);
    // the end wall with the big painting and its lamps, the far side, the ceiling over the columns
    quad([35, G, 13], [35, G, -8.1], [35, 5.4, -8.1], [35, 5.4, 13], st4, [0, 0, 8, 3]); quad([2.9, G, 13], [36, G, 13], [36, 5.4, 13], [2.9, 5.4, 13], O(0xb9ab93, st2), [0, 0, 13, 3]);
    quad([34.8, G + .02, 7.67], [34.8, G + .02, 2.2], [34.8, 1.25, 2.2], [34.8, 1.25, 7.67], P('cardo-w.jpg'));
    quad([7, 2.5, 1.7], [36, 2.5, 1.7], [36, 2.5, 13], [7, 2.5, 13], O(0x6d6459)); quad([7, 2.5, 1.7], [36, 2.5, 1.7], [36, 3.2, 1.7], [7, 3.2, 1.7], O(0x8f8b85)); quad([7, 2.5, 1.7], [7, 2.5, 13], [7, 3.2, 13], [7, 3.2, 1.7], O(0x9b968d));
    for (const d of [3.0, 4.75, 6.5]) { box(33.2, 1.72, d, .3, .26, .6, dark, { s: 1 }); rod(V(33.2, 1.9, d), V(33.2, 2.5, d), .02, dark); }
    // Roman columns on their kerb: tall ones near, broken ones further on
    const colT = O(0xffffff, canvas(256, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, 0); for (const [a, c] of [[0, '#8f8371'], [.25, '#d9cdb8'], [.5, '#e6dcc9'], [.75, '#a99c88'], [1, '#8f8371']]) q.addColorStop(a, c); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,74,54,${rr(.03, .14)})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rr(1, 9), rr(1, 5), 0, 0, 7); g.fill(); } }));
    quad([7.6, G + .16, 5.0], [34.8, G + .16, 5.0], [34.8, G + .16, 5.9], [7.6, G + .16, 5.9], O(0xcfc0a8)); quad([7.6, G, 5.0], [34.8, G, 5.0], [34.8, G + .16, 5.0], [7.6, G + .16, 5.0], O(0xa89a84)); quad([7.6, G, 5.0], [7.6, G, 5.9], [7.6, G + .16, 5.9], [7.6, G + .16, 5.0], O(0xb9ab94));
    for (const [x, h] of [[8.6, 1.35], [11.35, 1.35], [14.1, 1.35], [16.9, 1.35], [19.6, -.58], [22.2, -.45], [25, -.7], [28.2, -.9]]) { const b = G + .16, L = h - b; cyl(.25, .28, L, colT, V(x, b + L / 2, 5.45), 22); cyl(.33, .36, .1, colT, V(x, b + .05, 5.45), 22); cyl(.29, .32, .1, colT, V(x, b + .15, 5.45), 22); if (h > 1) { cyl(.38, .27, .26, colT, V(x, h - .13, 5.45), 22); } }
    quad([7, 1.35, 5.1], [18, 1.35, 5.1], [18, 2.5, 5.1], [7, 2.5, 5.1], O(0x857a6b)); quad([7, 1.35, 5.1], [18, 1.35, 5.1], [18, 1.35, 5.8], [7, 1.35, 5.8], O(0x5f574d)); quad([18, 1.35, 5.1], [18, 1.35, 5.8], [18, 2.5, 5.8], [18, 2.5, 5.1], O(0x857a6b)); quad([7, 1.35, 5.1], [7, 1.35, 5.8], [7, 2.5, 5.8], [7, 2.5, 5.1], O(0x857a6b));
    // the row of steel posts
    for (const [x, d, w] of [[5.1, 2.47, .38], [8.4, 2.2, .4], [11.3, 2.15, .4], [16.2, 2.0, .4], [20, 2.0, .4], [24, 2.0, .4], [28.8, 2.0, .4]]) { const t = x > 6 ? 2.5 : 5; for (const [a, b, c] of [[[x, d - w / 2], [x, d + w / 2], 0x37322f], [[x, d - w / 2], [x + w, d - w / 2], 0x231f1e], [[x, d + w / 2], [x + w, d + w / 2], 0x46403c]]) quad([a[0], G, a[1]], [b[0], G, b[1]], [b[0], t, b[1]], [a[0], t, a[1]], O(c)); }
    for (const d of [5.2, 5.75]) quad([4.1, G + .47, d - .24], [6.9, G + .47, d - .24], [6.9, G + .47, d + .24], [4.1, G + .47, d + .24], O(0x6f7276)); quad([4.1, G, 4.96], [4.1, G, 5.99], [4.1, G + .47, 5.99], [4.1, G + .47, 4.96], O(0x3c3b3a));
    // street names, one on each street
    const sign = (he, en) => { const m = O(0xffffff, canvas(640, 400, (g, w, h) => { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f4f8f'; g.lineWidth = 16; g.strokeRect(16, 16, w - 32, h - 32); g.lineWidth = 4; g.strokeRect(34, 34, w - 68, h - 68); g.fillStyle = '#173a6b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.font = '700 112px "Open Sans",Arial'; g.fillText(he, w / 2, 142, w - 110); g.direction = 'ltr'; g.font = '700 68px "Open Sans",Arial'; g.fillText(en, w / 2, 272, w - 110); })); m.toneMapped = false; return m; };
    const S1 = sign('\u05d4\u05e7\u05e8\u05d3\u05d5', 'The Cardo'), S2 = sign('\u05e8\u05d7\u05d5\u05d1 \u05d4\u05d9\u05d4\u05d5\u05d3\u05d9\u05dd', 'HaYehudim St.');
    quad([9.67, .42, PF + .012], [9.3, .42, PF + .012], [9.3, .651, PF + .012], [9.67, .651, PF + .012], S1); quad([5.075, .62, 2.62], [5.075, .62, 2.32], [5.075, .808, 2.32], [5.075, .808, 2.62], S1);
    quad([7.35, 1.95, -7.98], [6.25, 1.95, -7.98], [6.25, 2.64, -7.98], [7.35, 2.64, -7.98], S2);
    for (const o of root.children.slice(first)) cardo.add(o);
    quad([.98, 2.62, -5.33], [1.62, 2.62, -5.33], [1.62, 3.02, -5.33], [.98, 3.02, -5.33], S2); // by the front door, on HaYehudim street
  }

  // ---------- jewellery cases (textures are the real ones, straightened from the video) ----------
  function kase(id, x, h, d, w, hh, n, lit, label) { // h = bottom edge
    const L = hypot(...n), ry = Math.atan2(n[0], -n[1]), r = w / 2, k = min(hh * .5, r * 1.06), g = new THREE.Group(); g.position.copy(V(x, h, d)); g.rotation.y = ry; root.add(g);
    const sh = (e) => { const s = new THREE.Shape(); s.moveTo(-r - e, -e); s.lineTo(r + e, -e); s.lineTo(r + e, hh - k); s.absellipse(0, hh - k, r + e, k + e, 0, PI); s.lineTo(-r - e, -e); return s; };
    const uvFix = q => { const p = q.attributes.position, u = q.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + r) / w, p.getY(i) / hh); return q; };
    const add2 = (q, m, z) => { const o = new THREE.Mesh(q, m); o.position.z = z; g.add(o); return o; };
    const t = tex(id + '.jpg'); const pm = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: lit ? 0xffffff : 0xd8d2ca }); if (lit) pm.userData.emit = new THREE.Color(.62, .66, .5).multiplyScalar(lit);
    add2(uvFix(new THREE.ShapeGeometry(sh(-.004), 24)), pm, .028);
    add2(new THREE.ExtrudeGeometry(sh(0), { depth: .024, bevelEnabled: false, curveSegments: 24 }), lit ? glow(0xeee5a4, .9) : white, .002);
    if (lit) { const hs = Math.max(w, hh) * 2, m = new THREE.MeshBasicMaterial({ map: haloT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: 0x3d3622 }); m.userData.thin = 1; const o = add2(new THREE.PlaneGeometry(w * 2.1, hh * 1.75), m, .004); o.position.y = hh * .5; }
    const nn = [n[0] / L, n[1] / L]; cases.push({ id, label, at: [x, h + hh / 2, d], n: nn, w, hh, group: g }); return g;
  }
  const haloT = canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 20, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.45, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const wx = d => lerp(1.42, 1.36, (d - DW) / (-.47 - DW)), wx2 = d => lerp(1.74, 1.86, (d + .44) / 2.46);
  const nA = [-1, -.018], nB = [-1, .049];
  kase('R3', wx(-3.28), .98, -3.28, .58, .77, nA, 0, 'Tags, bars and pendants'); kase('R2', wx(-2.5), .98, -2.5, .58, .77, nA, 1, 'Cuffs and bangles'); kase('R1', wx(-1.76), .99, -1.76, .55, .73, nA, 1, 'New designs');
  kase('D1', 1.06, 1.0, DW, .48, .77, [0, 1], 1, 'Special carving designs, limited edition');
  kase('L1', -1.18, 1.0, -3.52, .56, .75, [1, .018], 0, 'Beaded necklaces'); kase('L2', -1.19, .98, -2.78, .54, .72, [1, .018], 1, 'Silver cups and a butterfly');
  kase('P1', -.66, .99, -1.957, .54, .72, [.28, -.93], 0, 'Silver cups'); kase('P2', -.296, .97, -1.2, .54, .72, [1, .041], 1, 'Rings, bracelets and necklaces');
  kase('W3', wx2(.02), .98, .02, .55, .73, nB, 1, 'Handmade pendants'); kase('W2', wx2(.8), .98, .8, .54, .72, nB, 1, 'Pendants and rings'); kase('W1', wx2(1.55), .77, 1.55, .35, .98, nB, 1, 'Rings, bracelets and necklaces');

  // ---------- floor lights ----------
  export_lights: for (const [x, d] of [[.23, -3.0], [-.62, -3.3], [.23, -1.33], [.94, -1.32], [.02, .42], [1.02, 1.1], [.98, 2.25], [1.1, 3.98], [-.42, 3.95], [.2, 2.0]]) {
    const o = add(new THREE.CircleGeometry(.075, 24), glow(0xfff6e4, 9), V(x, .006, d)); o.rotation.x = -PI / 2; const q = add(new THREE.RingGeometry(.075, .1, 28), steel, V(x, .005, d)); q.rotation.x = -PI / 2;
    const m = new THREE.MeshBasicMaterial({ map: haloT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x5a5044, toneMapped: false }); m.userData.thin = 1; const h = add(new THREE.CircleGeometry(.34, 24), m, V(x, .008, d)); h.rotation.x = -PI / 2;
  }
  // ---------- entrance hall furniture ----------
  box(-.86, 0, -2.95, .56, .82, 1.5, cab, { solid: 1 }); box(-.85, .82, -2.95, .62, .035, 1.56, cabE); // counter
  for (const d of [-3.48, -2.98, -2.46]) { box(-.575, .06, d, .008, .74, .46, cabE); rod(V(-.55, .42, d + .15), V(-.55, .62, d + .15), .007, steel); }
  // terracotta pots + trailing plants on the pier
  const lathe = (pts, m, p, n = 28) => add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), n), m, p);
  lathe([[.001, 0], [.12, .01], [.17, .1], [.19, .22], [.17, .25], [.15, .24]], clay, V(-.75, 1.84, -1.62)); lathe([[.001, 0], [.09, .01], [.14, .1], [.12, .2], [.06, .26], [.075, .3]], clay, V(-1.02, 1.84, -1.75));
  function vine(x, h, d, len, n, m, m2, out = [0, 0], sp = .07) {
    const k = 2, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .5, .35, .08, 0, 1, 0, -.5, .35, .08], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const P = [], I = [], base = geo.attributes.position, q = new THREE.Quaternion(), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const t = rnd(), s = rr(.022, .042), a = rr(0, 6.28), spread = sp * (1 - t * .55); q.setFromEuler(new THREE.Euler(rr(1.8, 3.6), a, rr(-.6, .6))); const o = V(x + cos(a) * spread * rnd() + out[0] * (1 - t) * .05, h - t * len * rr(.8, 1), d + sin(a) * spread * rnd() + out[1] * .05), b = P.length / 3; for (let j = 0; j < 4; j++) { v.fromBufferAttribute(base, j).multiplyScalar(s).applyQuaternion(q).add(o); P.push(v.x, v.y, v.z); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); add(g, m); rod(V(x, h, d), V(x, h - len * .9, d), .004, m2);
  }
  vine(-1.04, 2.12, -2.16, 1.2, 620, green, greenD, [0, -1], .09); vine(-1.1, 1.8, -2.22, .85, 260, greenD, greenD); vine(-.3, 2.05, -.74, .75, 300, green, greenD, [1, 0], .07);
  for (const [x, d] of [[-.45, -1.6], [.1, -3.6], [.35, -3.6]]) { const c = d < -3; const p = c ? V(x, 2.42, d) : V(x, 1.92, d); const s = cyl(.035, .045, .09, black, p, 14); s.rotation.x = c ? 2.4 : .8; const e = add(new THREE.CircleGeometry(.036, 16), glow(0xffe2ac, 14), p.clone().add(new THREE.Vector3(0, c ? -.05 : .05, 0))); e.rotation.x = c ? PI / 2 : -PI / 2; }
  const carved = []; // the two carvings, for the light in them
  // blind niche beside the door, switches, framed certificate, camera
  { const xm = (D.x0 + D.x1) / 2, hw = (D.x1 - D.x0) / 2 + .02; // follows the jamb and the start of the arch above it
    for (const [f, sx, u0, u1, v0, v1] of [['rel1', -1, -.24, 1.3, -.55, 1.12], ['rel2', 1, -.25, 1.22, -.6, 1.12]]) {
      const a = loadTex(`tex/${f}_a.png`), m = M2(0xf3efec, { map: tex(f + '.jpg'), alphaMap: a, transparent: true, depthWrite: false, alb: 0xcdbfac }); m.userData.thin = 0;
      carved.push({ size: [(u1 - u0) * .48, (v1 - v0) * .74], mid: [(.5 - u0) / (u1 - u0), (v1 - .5) / (v1 - v0)], mesh: patch((u, v) => { const h = .98 + .74 * (1 - lerp(v1, v0, v)), t = max(0, (h - 1.72) / .75), w = hw * sqrt(max(0, 1 - t * t)) - .004; return [xm + sx * w, h, -4.4 + (lerp(u0, u1, u) - .5) * .48 * (sx < 0 ? 1 : -1)]; }, 14, 24, m, [xm, 1.2, -4.4], (u, v) => [u * 1.5, v * 1.5]) }); } }
  for (const h of [1.18, 1.3]) { plane(D.x1 + .13, h, DW, .13, .085, white, [0, 1], .012); plane(D.x1 + .13, h, DW, .07, .05, M2(0xd8d5cc), [0, 1], .018); }
  box(wx(-1.12) - .008, 1.42, -1.12, .02, .44, .25, steelD); plane(wx(-1.12) - .02, 1.64, -1.12, .25, .44, M2(0xffffff, { map: tex('text.jpg'), alb: 0xb5b2ab }), [-1, 0], .004, 4);
  // the framed story is a group of its own: on its side it has the shape of a video, so it turns and becomes the screen
  const story = new THREE.Group(); story.position.copy(V(wx(-1.12), 1.64, -1.12)); for (const o of root.children.slice(-2)) { o.position.sub(story.position); story.add(o); } root.add(story);
  const storyDark = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, toneMapped: false }); storyDark.userData.thin = 1;
  { const o = new THREE.Mesh(new THREE.PlaneGeometry(.224, .414), storyDark); o.rotation.y = -PI / 2; o.position.x = -.028; o.visible = false; story.add(o); }
  // it moves, so its shadow is not part of the baked light: a soft one hangs behind it and turns too, always falling the same way
  const storyShadow = add(new THREE.PlaneGeometry(.4, .59), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvas(200, 295, g => { g.shadowColor = 'rgba(38,26,14,.62)'; g.shadowBlur = 34; g.shadowOffsetX = 400; g.fillStyle = '#000'; g.fillRect(-400 + 38, 38, 124, 219); }) }), V(wx(-1.12) - .006, 1.625, -1.13));
  storyShadow.material.userData.thin = 1; storyShadow.rotation.set(0, -PI / 2, 0, 'XYZ');

  // ---------- desk / bookshelf ----------
  const DX = 1.4, dD = -.42;
  const hx = [1.1, 1.72]; // x-range
  box(DX, 0, dD + .01, .62, 1.17, .03, cab, { solid: 1 }); box(1.105, 0, dD + .17, .022, 1.17, .34, cab, { solid: 1 }); box(1.71, 0, dD + .17, .022, 1.17, .34, cab); box(DX, 1.15, dD + .17, .64, .03, .36, cab); box(DX, 1.03, dD + .335, .6, .12, .02, cab);
  box(DX, .76, dD + .39, .64, .03, .78, cabE, { solid: 1 }); box(1.1, 0, dD + .57, .022, .76, .42, cab); box(DX, .0, dD + .36, .6, .74, .02, cab); for (const x of [1.36, 1.44]) rod(V(x, .5, dD + .38), V(x, .66, dD + .38), .006, steelD);
  { let x = 1.16; const cs = [0x6b2f2a, 0x9a8d74, 0x273448, 0xb0a68e, 0x4b3526, 0x8d4a32, 0xc9bfa6, 0x3a4a42, 0x5a5148, 0x7a2430]; while (x < 1.64) { const w = rr(.016, .038), h = rr(.17, .25), o = box(x + w / 2, .79, dD + .2, w, h, .15, M2(cs[(rnd() * 10) | 0]), { s: .3 }); o.rotation.z = x > 1.45 ? -.22 : 0; x += w + .004 + (x > 1.45 ? .012 : 0); } }
  box(1.18, .79, dD + .62, .12, .03, .16, black); // small terminal
  plane(1.094, .98, dD + .2, .14, .3, M2(0xffffff, { map: canvas(140, 300, (g) => { g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, 140, 300); g.fillStyle = '#222'; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) if (rnd() > .5) g.fillRect(46 + i * 4, 160 + j * 4, 4, 4); g.fillStyle = '#888'; for (let i = 0; i < 6; i++) g.fillRect(30, 108 + i * 8, 80, 2); }), alb: 0xe0e0dc }), [-1, 0], .004);
  const notice = M2(0xffffff, { map: tex('notice.jpg'), alb: 0xd9d6cf });
  { const o = plane(1.62, 1.3, dD + .2, .3, .21, notice, [-1, .1]); o.rotation.x = 0; }
  function chair(x, d, ry) { // wooden desk chair, faces +z locally
    const g = new THREE.Group(), b = (X, Y, Z, w, h, dd, m = wood) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd, 2, 3, 2), m); o.position.set(X, Y, Z); g.add(o); };
    for (const s of [-1, 1]) { b(s * .18, .43, -.18, .032, .86, .032); b(s * .18, .22, .18, .032, .44, .032); b(s * .18, .2, 0, .02, .025, .34); b(s * .18, .3, 0, .02, .025, .34); }
    b(0, .45, 0, .41, .03, .41); b(0, .8, -.18, .37, .1, .02); for (const X of [-.15, -.05, .05, .15]) b(X, .6, -.18, .022, .07, .018); b(0, .65, -.18, .35, .035, .02); b(0, .56, -.18, .35, .035, .02); b(0, .24, .18, .35, .025, .02); b(0, .24, -.18, .35, .025, .02);
    g.position.copy(V(x, 0, d)); g.rotation.y = ry; root.add(g); for (const [a, e, i, j] of [[-.2, -.2, .2, .2], [-.2, .2, .2, -.2]]) solids.push([x + a, d + e, x + i, d + j]);
  }
  chair(1.36, .52, 0);
  // vase with dried stems
  lathe([[.001, 0], [.1, .005], [.145, .08], [.155, .16], [.125, .27], [.07, .38], [.045, .46], [.05, .53], [.044, .53]], M2(0x8f7868), V(1.6, 0, 2.15)); solids.push([1.45, 2.15, 1.75, 2.15], [1.6, 2.0, 1.6, 2.3]);
  for (let i = 0; i < 7; i++) { const a = V(1.6, .5, 2.15), b = V(1.6 + rr(-.16, .08), rr(.78, 1.05), 2.15 + rr(-.13, .1)); rod(a, b, .004, M2(0x77703f), .003); add(new THREE.IcosahedronGeometry(rr(.018, .03), 1), M2(0xb3a24c), b); }

  // ---------- stone niche behind glass, fridge, dark window ----------
  plane(-1.42, 1.2, -.02, .84, 2.3, M2(0xffffff, { map: tex('niche.jpg'), alb: 0xb9bcc0 }), [1, 0], .02, 14);
  const gl2 = new THREE.MeshBasicMaterial({ color: 0xbfe0e4, transparent: true, opacity: .13, side: THREE.DoubleSide, depthWrite: false }); gl2.userData.thin = 1;
  const pane = (a, b, h) => { const g = new THREE.BufferGeometry(); const p = [V(a[0], .02, a[1]), V(b[0], .02, b[1]), V(b[0], h, b[1]), V(a[0], h, a[1])]; g.setFromPoints(p); g.setIndex([0, 1, 2, 0, 2, 3]); add(g, gl2); rod(p[1], p[2], .005, M2(0x5f8f88)); solids.push([...a, ...b]); };
  pane([-.93, -.5], [-.82, .27], 2.2); pane([-.82, .27], [-1.05, .42], 2.2); rod(V(-.93, 0, -.49), V(-.93, 1.9, -.49), .014, steelD); for (const h of [.35, .75, 1.15, 1.5, 1.82]) { const o = cyl(.012, .026, .09, steelD, V(-.88, h, -.45)); o.rotation.z = PI / 2; }
  { const o = add(new THREE.PlaneGeometry(.3, .3), glow(0xeaf6ff, 7), V(-1.2, 2.3, 0)); o.rotation.x = PI / 2; }
  box(-1.27, 0, .78, .5, .92, .52, M2(0xe6e2d8), { r: .015, rs: 1 }); box(-1.27, .74, .78, .505, .006, .525, grey); solids.push([-1.07, .5, -1.07, 1.04]);
  { const sh = new THREE.Shape(); sh.moveTo(-.36, 0); sh.lineTo(.36, 0); sh.lineTo(.36, .75); sh.absellipse(0, .75, .36, .42, 0, PI); const dk = new THREE.MeshBasicMaterial({ color: 0x0f141c }); const o = add(new THREE.ShapeGeometry(sh, 20), dk, V(-1.84, .92, .9)); o.rotation.y = PI / 2; const f = (a, b) => rod(a, b, .022, frame); f(V(-1.82, 1, .54), V(-1.82, 1.78, .54)); f(V(-1.82, 1, 1.26), V(-1.82, 1.78, 1.26)); f(V(-1.82, 1.74, .54), V(-1.82, 1.74, 1.26)); f(V(-1.82, 1, 1.08), V(-1.82, 1.74, 1.08)); for (let i = 0; i < 14; i++) f(V(-1.82, 1.75 + .42 * sin(i / 14 * PI), .9 - .36 * cos(i / 14 * PI)), V(-1.82, 1.75 + .42 * sin((i + 1) / 14 * PI), .9 - .36 * cos((i + 1) / 14 * PI))); }
  for (let i = 0; i < 4; i++) { const d = 1.06 + i * .04; for (const x of [-1.42, -1.12]) rod(V(x, 0, d), V(x + .03, 1.12, d + .02), .013, wood); box(-1.26, 1.02, d + .02, .3, .07, .016, wood); box(-1.26, .5, d + .01, .3, .3, .014, wood); }
  solids.push([-1.05, 1.02, -1.05, 1.26]);

  // ---------- armchairs + glass table ----------
  const low = s => Object.assign(s, { low: 1 }); // furniture one can see over
  function armchair(x, d, ry) {
    const g = new THREE.Group(); g.position.copy(V(x, 0, d)); g.rotation.y = ry; g.scale.setScalar(.94); root.add(g); // faces +z
    const rb = (w, h, dd, r, m, X, Y, Z, rx) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, dd, 4, r), m); o.position.set(X, Y, Z); o.rotation.x = rx; g.add(o); };
    rb(.52, .15, .56, .05, red, 0, .38, .06, -.1); rb(.52, .62, .12, .045, red, 0, .72, -.27, -.24); rb(.53, .19, .15, .06, redD, 0, 1.06, -.36, -.24); rb(.48, .07, .5, .02, redD, 0, .29, .04, -.1);
    const rod2 = (a, b, r, r2) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), v = B.clone().sub(A), o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, v.length(), 8, 2), black); o.position.copy(A.add(B).multiplyScalar(.5)); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(o); };
    for (const s of [-1, 1]) { rod2([s * .3, 0, .33], [s * .23, .32, .2], .012, .022); rod2([s * .29, 0, -.36], [s * .23, .32, -.18], .012, .022); rod2([s * .27, .3, .1], [s * .33, .55, .16], .02, .016); rod2([s * .27, .32, -.2], [s * .32, .57, -.16], .018, .014);
      const arm = new THREE.Shape(); arm.moveTo(-.02, -.28); arm.quadraticCurveTo(-.045, .1, -.055, .22); arm.quadraticCurveTo(-.03, .34, .02, .31); arm.quadraticCurveTo(.05, .2, .025, -.28); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(arm, { depth: .022, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 10 }), black); o.rotation.x = PI / 2; o.scale.x = -s; o.position.set(s * .33, .585, .02); g.add(o); }
    const c = cos(ry), q = sin(ry), k = [[-.32, -.34], [.32, -.34], [.32, .36], [-.32, .36]].map(([X, Z]) => [x + X * c + Z * q, d - (-X * q + Z * c)]); k.forEach((p, i) => solids.push(low([...p, ...k[(i + 1) % 4]])));
  }
  armchair(-.3, 1.34, PI / 2 + .26); armchair(-.34, 2.86, PI / 2 - .05);
  { const x = -.58, d = 2.12, s = .17; const o = box(x, .5, d, .4, .012, .4, M2(0x9fb8ae)); for (const i of [-1, 1]) for (const j of [-1, 1]) { rod(V(x + i * s, .5, d + j * s), V(x + i * (s - .03), .28, d + j * (s - .03)), .011, steel); rod(V(x + i * (s - .03), .28, d + j * (s - .03)), V(x + i * (s + .015), 0, d + j * (s + .015)), .011, steel, .008); } for (const i of [-1, 1]) { rod(V(x - s, .485, d + i * s), V(x + s, .485, d + i * s), .009, steel); rod(V(x + i * s, .485, d - s), V(x + i * s, .485, d + s), .009, steel); } solids.push(low([x - .23, d - .23, x + .23, d - .23]), low([x + .23, d - .23, x + .23, d + .23]), low([x + .23, d + .23, x - .23, d + .23])); }

  // ---------- mirror wall ----------
  const nb = [.06, -1], bx = (x) => BK(x);
  const mir = { x: .95, h: 1.2, w: 1.0, hh: 1.26 };
  let mirror = null;
  if (onMirror) { const r = new Reflector(new THREE.PlaneGeometry(mir.w, mir.hh), { textureWidth: 1024, textureHeight: 1536, color: 0xb9b4aa, clipBias: 0 }); r.position.copy(V(mir.x + .0005, mir.h, bx(mir.x) - .016)); r.rotation.y = .06; r.userData.mirror = 1; root.add(r); mirror = r; }
  { const e = plane(mir.x, mir.h, bx(mir.x), mir.w + .012, mir.hh + .012, M2(0x8d8069, { side: THREE.FrontSide }), nb, .006); }
  { const sh = new THREE.Shape(), w = .115; sh.moveTo(-w, 0); sh.lineTo(w, 0); sh.lineTo(w, 1.62); sh.absellipse(0, 1.62, w, .12, 0, PI); const g = new THREE.ShapeGeometry(sh, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / .23 + .5, p.getY(i) / 1.74); const t = tex('blue.jpg'); const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); m.userData.emit = new THREE.Color(.12, .22, .4); const o = add(g, m, V(.1, .3, bx(.1) - .008)); o.rotation.y = .06; }
  const ch = { x: .7, d: bx(.72) - .24 };
  box(ch.x, .06, ch.d, .78, .4, .4, M2(0xd9cdb2), { solid: 1 }); box(ch.x, 0, ch.d, .74, .07, .37, cabE); plane(ch.x, .27, ch.d - .2, .78, .38, M2(0xffffff, { map: tex('chestf.jpg'), alb: 0xcfc2a5 }), [0, -1], .004, 6);
  { box(ch.x, .46, ch.d - .01, .82, .025, .44, M2(0xd9cdb2)); const o = add(new THREE.PlaneGeometry(.82, .44, 7, 4), M2(0xffffff, { map: tex('chestt.jpg'), alb: 0xd8ceb6 }), V(ch.x, .487, ch.d - .01)); o.rotation.x = -PI / 2; }
  const eight = { at: [.97, .5675, ch.d - .03], n: [0, -1], s: .15 }; // the 8 Ball lies on the chest, beside the books; hand.js makes it
  // where Cookie lies (dog.js): nobody walks through him
  const cookie = { x: 1.42, d: 3.99, turn: -.34 }; { const { x, d } = cookie, a = .13, b = .2, c = [[x - a - .06, d - b], [x + a, d - b], [x + a + .06, d + b], [x - a, d + b]]; c.forEach((p, i) => { const s = [...p, ...c[(i + 1) % 4]]; s.low = 1; solids.push(s); }); }
  // wrought iron rack with Hadaya's Book: the black one, Names, and the red one, Quotes, which change places
  let books = null;
  { const x = 1.42, d = bx(1.42) - .12, r = (a, b) => rod(V(x + a[0], a[1], d + a[2]), V(x + b[0], b[1], d + b[2]), .007, black); for (const z of [0, -.16]) { r([-.17, 0, z], [-.17, z ? .3 : .5, z]); r([.17, 0, z], [.17, z ? .3 : .5, z]); r([-.17, .06, z], [.17, .06, z]); r([-.17, z ? .27 : .46, z], [.17, z ? .27 : .46, z]); for (let i = -2; i < 3; i++) r([i * .06, .06, z], [i * .06, z ? .27 : .46, z]); } for (let i = 0; i < 9; i++) r([-.12 + i * .03, .46 + .07 * sin(i / 9 * PI), 0], [-.12 + (i + 1) * .03, .46 + .07 * sin((i + 1) / 9 * PI), 0]); for (let i = 0; i < 4; i++) box(x - .03 + i * .01, .07, d - .03 - i * .025, .24, .36, .016, i % 2 ? M2(0x2a2124) : M2(0x1d1719), { s: .2 });
    plane(x, .25, d - .113, .24, .36, M2(0xffffff, { alb: 0x2a2124, map: canvas(256, 384, (g, w, h) => { g.fillStyle = '#2b2225'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#e8e2da'; g.textAlign = 'center'; g.font = '600 33px "Open Sans",Arial'; g.fillText("Hadaya's Book", w / 2, 96); g.lineWidth = 3; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, 142); g.quadraticCurveTo(w / 2 + q * 16, 130, w / 2 + q * 36, 138); g.lineTo(w / 2 + q * 36, 176); g.quadraticCurveTo(w / 2 + q * 16, 168, w / 2, 180); g.closePath(); g.stroke(); } }) }), [0, -1], .002, 2); solids.push([x - .2, d - .2, x + .2, d - .2]);
    const lit = root.children.slice(-3), M = c => { const m = new THREE.MeshBasicMaterial(typeof c === 'number' ? { color: c } : { map: c }); m.userData.thin = 1; return m; }; // the front of the stack was part of the baked light; two books that move take its place
    const cover = (bg, en, he) => canvas(512, 768, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#efe9e2'; g.textAlign = 'center'; g.font = '600 62px "Comic Sans MS","Chalkboard SE","Comic Neue","Open Sans",Arial'; g.fillText("Hadaya's Book", w / 2, 196);
      g.lineWidth = 5; g.lineJoin = 'round'; const y = 250; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, y + 12); g.quadraticCurveTo(w / 2 + q * 24, y - 6, w / 2 + q * 50, y + 2); g.lineTo(w / 2 + q * 50, y + 64); g.quadraticCurveTo(w / 2 + q * 24, y + 56, w / 2, y + 74); g.closePath(); g.stroke(); }
      g.font = '600 38px "Open Sans",Arial'; g.fillText('H', w / 2 - 25, y + 48); g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(w / 2 + 13, y + 20 + i * 15); g.quadraticCurveTo(w / 2 + 26, y + 10 + i * 15, w / 2 + 39, y + 14 + i * 15); g.stroke(); }
      g.font = '500 40px Georgia,serif'; g.fillText(en, w / 2 - 96, 520); g.fillText(he, w / 2 + 96, 520); g.fillRect(w / 2 - 1, 492, 2, 34);
      g.save(); g.beginPath(); g.rect(0, 660, w, 60); g.clip(); g.font = 'italic 600 27px "Open Sans",Arial'; for (let i = 0; i < 6; i++) g.fillText(i % 2 ? '\u05d4\u05d3\u05d9\u05d4' : 'Hadaya', 40 + i * 88, 700); g.restore();
    });
    const make = (id, bg, en, he) => { const c = M(parseInt(bg.slice(1), 16)), paper = M(0xd9d2c4), o = new THREE.Mesh(new THREE.BoxGeometry(.24, .36, .015), Object.assign([paper, c, paper, paper, M(cover(bg, en, he)), c], { userData: { thin: 1 } })); o.name = id; root.add(o); return { id, o }; };
    const list = [make('names', '#2b2225', 'Names', '\u05e9\u05de\u05d5\u05ea'), make('quotes', '#a81f30', 'Quotes', '\u05e6\u05d9\u05d8\u05d5\u05d8\u05d9\u05dd')];
    const F = { x, h: .25, d: d - .108, r: 0 }, B = { x: x - .045, h: .276, d: d - .08, r: .045 }, mix = (a, b, k) => a + (b - a) * k, ease = (k, a, b) => { const q = min(1, max(0, (k - a) / (b - a))); return q * q * (3 - 2 * q); };
    // k from 0 to 1: the front book rises, turns once in the air and comes down behind, while the other one steps forward
    books = { list, front: 0, pose(k) { const [a, b] = [list[books.front].o, list[1 - books.front].o], e = ease(k, .3, .66), f = ease(k, .32, .72);
        a.position.copy(V(mix(F.x, B.x, e), mix(F.h, B.h, e) + .43 * (ease(k, 0, .36) - ease(k, .64, 1)), mix(F.d, B.d, e))); a.rotation.set(0, 2 * PI * ease(k, .22, .7), mix(F.r, B.r, e));
        b.position.copy(V(mix(B.x, F.x, f), mix(B.h, F.h, f), mix(B.d, F.d, f))); b.rotation.set(0, 0, mix(B.r, F.r, f)); },
      // takes the light that was baked for the cover, then the old front of the stack goes
      settle() { const c = lit[2].geometry.attributes.color, s = [0, 0, 0]; for (let i = 0; i < c.count; i++) { s[0] += c.getX(i); s[1] += c.getY(i); s[2] += c.getZ(i); } for (const { o } of list) for (const m of new Set(o.material)) m.color.multiply(new THREE.Color(...s.map(v => min(1, max(.3, v / c.count))))); for (const o of lit) { o.removeFromParent(); o.geometry.dispose(); } } }; books.pose(0); }
  // air conditioner, vines, notices, pictures
  box(.97, 1.97, bx(.97) - .1, .98, .27, .19, M2(0xf1eadc), { r: .03 }); plane(.97, 2.105, bx(.97) - .195, .93, .25, M2(0xffffff, { map: tex('ac.jpg'), alb: 0xd8d0bd }), [0, -1], .002, 4); box(1.53, 2.12, bx(1.53) - .02, .07, .1, .035, white); box(1.54, 2.02, bx(1.54) - .02, .06, .08, .03, white);
  for (const [x, l, n] of [[-.96, .6, 300], [-.72, .5, 260], [-.48, .68, 300], [-.18, .72, 340], [-.05, .55, 330], [.2, .66, 330], [.4, .42, 200]]) vine(x, 2.34, bx(x) - .05, l, n, green, greenD, [0, -1], .075);
  plane(-.66, 1.62, bx(-.66), .29, .2, notice, nb, .008); plane(-.34, 1.62, bx(-.34), .1, .2, white, nb, .008);
  for (let i = 0; i < 6; i++) box(-.98 + i * .26, 2.32, bx(-.98 + i * .26) - .03, .27, .03, .07, plWarm);
  plane(-.93, 1.63, bx(-.93), .13, .224, M2(0xffffff, { map: tex('hamsa.png'), transparent: true, alphaTest: .5, alb: 0x8fa3ad }), nb, .008);
  for (const [x, w, hh] of [[-.49, .27, .17], [.36, .2, .09]]) { box(x, 2.36, bx(x) - .05, w + .03, hh + .03, .05, white); const m = new THREE.MeshBasicMaterial({ color: x < 0 ? 0xffffff : 0xfff3d2, toneMapped: false }); m.userData.thin = 1; plane(x, 2.375 + hh / 2, bx(x) - .076, w, hh, m, [0, -1], .001); }
  for (const [x, d] of [[-.2, 3.6], [.9, 3.3]]) { const o = add(new THREE.PlaneGeometry(.2, .13), glow(0xffeedb, 15), V(x, 2.72, d)); o.rotation.x = PI / 2; }

  // ---------- sales counter, gate and the jewelers' workshop ----------
  const cx = CX - .22, c0 = 2.8, c1 = 3.86, gw = BK(CX);
  box(cx, 0, (c0 + c1) / 2, .44, 1.08, c1 - c0, cabY, { solid: 1 }); box(cx, 1.08, (c0 + c1) / 2, .48, .03, c1 - c0 + .04, cabY);
  box(CX + .01, .08, (c1 + gw) / 2 + .01, .03, .72, gw - c1 - .05, cabY, { solid: 1 }); rod(V(CX + .03, .1, c1 + .02), V(CX + .03, .78, c1 + .02), .012, steel);
  plane(CX + .002, .9, 3.4, .4, .28, notice, [1, 0], .006);
  { const s = 3.02; box(-1.580, 1.11, s, .2, .02, .24, black); rod(V(-1.620, 1.12, s), V(-1.620, 1.28, s), .02, black); box(-1.590, 1.2, s, .035, .3, .38, black); plane(-1.608, 1.35, s, .34, .26, glow(0x9fb6c8, .4), [-1, 0], .002); box(-1.420, 1.11, 3.3, .09, .035, .17, steelD, { r: .012 }); for (let i = 0; i < 4; i++) { const t = add(new THREE.TorusGeometry(.032, rr(.004, .009), 8, 24), steel, V(-1.500 + rr(-.04, .04), 1.12 + i * .008, 3.55 + rr(-.06, .06))); t.rotation.x = PI / 2 + rr(-.2, .2); } }
  const X0 = -5.0, Y0 = 2.2, Y1 = 6.0, WS = [-3, 1.4, 4.1], XE = CX - .012, ws = { h: 2.95 };
  const wsTop = d => 2.0 + .98 * sqrt(max(0, 1 - ((d - (Y0 + Y1) / 2) / ((Y1 - Y0) / 2)) ** 2)), sh2 = u => wsTop(lerp(Y0, Y1, u));
  wall([X0, Y0], [X0, Y1], 0, sh2, plWhite, WS, { us: cosU, nu: 44 });
  wall([X0, Y0], [XE, Y0], 0, 2.02, plWhite, WS); wall([X0, Y1], [XE, Y1], 0, 2.02, plWhite, WS); wall([XE, gw], [XE, Y1], 0, 2.6, plWhite, WS); wall([XE, Y0], [XE, c0], 0, 2.7, plWhite, WS, { solid: false });
  patch((u, v) => { const d = lerp(Y0, Y1, u); return [lerp(X0, XE + .005, v), wsTop(d), d]; }, 44, 38, plWhite, WS, (u, v, p) => [p[0], u * 4.8], cosU);
  patch((u, v) => { const d = lerp(c0, gw, u); return [XE, lerp(2.44, max(2.44, wsTop(d)), v), d]; }, 20, 5, plWhite, WS);
  { const sh = new THREE.Shape(); sh.moveTo(-.8, 0); sh.lineTo(.8, 0); sh.lineTo(.8, 1.0); sh.absellipse(0, 1.0, .8, .75, 0, PI); const o = add(new THREE.ShapeGeometry(sh, 20), M2(0x6d6258), V(-4.05, 0, Y0 + .01)); o.rotation.y = PI; } // recessed arch
  // acoustic panels on the vault
  for (const [d, x] of [[2.8, -2.3], [2.8, -3.2], [2.8, -4.1], [5.4, -2.3], [5.4, -3.2], [5.4, -4.1]]) for (const k of [-1, 1]) { const dd = d + (d < 4 ? .18 : -.18) * k, h = wsTop(dd) - .05, e = .02, sl = (wsTop(dd + e) - wsTop(dd - e)) / (2 * e); const o = add(new THREE.BoxGeometry(.74, .05, .34, 6, 1, 3), M2(0xb8aa95), V(x, h, dd)); o.rotation.x = Math.atan(sl); }
  // back wall: pegboard with the real tools, cabinets, AC
  box(X0 + .02, 1.18, 3.5, .025, .62, .9, M2(0xa9713f)); plane(X0 + .033, 1.49, 3.5, .88, .6, M2(0xffffff, { map: tex('peg.jpg'), alb: 0x8d6a4a }), [1, 0], .004, 6);
  box(X0 + .2, 1.3, 4.72, .36, .56, 1.2, birch); for (const d of [4.32, 4.72, 5.12]) { box(X0 + .385, 1.32, d, .008, .52, .385, birch); add(new THREE.SphereGeometry(.014, 10, 8), steelD, V(X0 + .4, 1.38, d + .1)); }
  box(X0 + .2, 0, 4.85, .36, 1.28, 1.6, M2(0xc9c79a)); for (const d of [4.27, 4.65, 5.03, 5.41]) box(X0 + .385, .7, d, .008, .55, .365, M2(0xd3d1a6));
  box(X0 + .12, 2.2, 4.35, .22, .3, 1.05, white, { r: .03 }); box(X0 + .24, 2.23, 4.35, .01, .012, .95, grey);
  box(-3.6, 0, Y1 - .26, 1.6, 2.05, .5, birch); for (let i = 0; i < 4; i++) { box(-4.2 + i * .4, .75, Y1 - .515, .385, 1.26, .008, M2(0xd3c2a5)); box(-4.2 + i * .4, .06, Y1 - .515, .385, .64, .008, M2(0xd3c2a5)); }
  { const o = cyl(.13, .13, .36, M2(0x3b6ea8), V(-4.72, 1.25, 5.7)); cyl(.15, .15, 1.05, black, V(-4.72, .53, 5.7)); }
  // the big jeweller's bench
  const bz = 4.55, bX = -3.15, top = M2(0x6e5a44); { const s = new THREE.Shape(); s.moveTo(-.95, -.55); s.lineTo(.8, -.55); s.lineTo(.8, -.3); s.quadraticCurveTo(.45, 0, .8, .3); s.lineTo(.8, .55); s.lineTo(-.95, .55); const o = add(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 14 }), top, V(bX, .86, bz)); o.rotation.x = -PI / 2; }
  box(bX - .1, .16, bz - .1, 1.3, .7, .7, birch); for (const i of [-.88, .73]) for (const j of [-.48, .48]) box(bX + i, 0, bz + j, .07, .87, .07, M2(0x2b3037)); solids.push([bX - 1, bz - .6, bX + .85, bz - .6]);
  box(bX + .35, .91, bz - .32, .2, .05, .14, black); cyl(.02, .02, .42, steelD, V(bX + .3, 1.14, bz - .32)); cyl(.03, .03, .16, black, V(bX + .4, 1.02, bz - .32)); { rod(V(bX + .15, .92, bz - .2), V(bX + .15, 1.3, bz - .2), .01, steelD); add(new THREE.SphereGeometry(.028, 12, 10), black, V(bX + .15, 1.31, bz - .2)); }
  for (let i = 0; i < 26; i++) { const w = rr(.03, .13), o = box(bX + rr(-.8, .4), .912, bz + rr(-.42, .42), w, rr(.008, .05), rr(.03, .12), [steel, M2(0xcfc7b8), wood, M2(0xb84a4f), M2(0xa8b6bd), top][(rnd() * 6) | 0], { s: .3 }); o.rotation.y = rr(0, 3); }
  for (let i = 0; i < 7; i++) rod(V(bX - .5, .92, bz + .05), V(bX - .5 + rr(-.05, .05), rr(1.08, 1.16), bz + .05 + rr(-.05, .05)), .006, [M2(0xb5162a), wood, black, M2(0xd1a13a)][i % 4]); cyl(.05, .05, .12, steelD, V(bX - .5, .97, bz + .05));
  // side bench, drawers with yellow labels, lamps
  box(-4.1, .8, 2.85, .95, .06, .6, wood); for (const x of [-4.53, -3.67]) for (const d of [2.6, 3.1]) box(x, 0, d, .07, .8, .07, wood); box(-4.1, .62, 3.13, .9, .16, .03, wood);
  box(-2.9, 0, 2.62, .6, 1.25, .5, M2(0xb9b6ab), { r: .02 }); for (let i = 0; i < 7; i++) { box(-2.9, .1 + i * .155, 2.875, .52, .14, .02, M2(0xd4d1c6)); if (i > 1) box(-2.9, .13 + i * .155, 2.888, .48, .05, .006, M2(0xe3d422)); }
  const lamp = (x, h, d, a, b) => { rod(V(x, h, d), V(...a), .012, white); rod(V(...a), V(...b), .012, white); const o = cyl(.085, .1, .04, white, V(...b)); const e = add(new THREE.CircleGeometry(.075, 24), glow(0xeaf6ff, 14), V(b[0], b[1] - .022, b[2])); e.rotation.x = PI / 2; };
  lamp(-3.75, .86, 2.85, [-3.95, 1.35, 3.0], [-3.5, 1.5, 3.15]); lamp(bX - .6, .91, bz + .45, [bX - .75, 1.35, bz + .4], [bX - .3, 1.42, bz + .1]);
  cyl(.05, .07, .13, steel, V(-4.25, .92, 2.85)); box(-4.0, .86, 2.8, .13, .14, .05, M2(0xc7a06b));
  box(X0 + .3, 0, 3.85, .24, .8, .22, black, { r: .02 }); { cyl(.2, .2, .03, M2(0xc3c8c8), V(-2.1, .5, 3.35)); cyl(.03, .03, .5, black, V(-2.1, .25, 3.35)); box(-2.28, .55, 3.35, .05, .42, .38, black, { r: .02 }); }
  for (const [x, d] of [[-2.5, 4.1], [-4.0, 4.1]]) { const o = add(new THREE.PlaneGeometry(.9, .16), glow(0xf1f6ff, 15), V(x, 2.9, d)); o.rotation.x = PI / 2; }

  { const m = new THREE.MeshBasicMaterial({ color: 0x7d7264 }); m.userData.thin = 1; const o = add(new THREE.BoxGeometry(D.x1 - D.x0 + .06, .06, .05), m, V((D.x0 + D.x1) / 2, -.032, -4.96)); o.userData.thin = 1; } // door sill
  // pieces to look at closely, with a caption
  const arts = [
    { id: 'wall', title: 'Wailing Wall', by: 'by Baruch Hadaya', at: [D.x0 - .02, 1.35, -4.4], n: [1, 0], w: .48, hh: .74, from: [.3, -4.05], ...carved[0] },
    { id: 'skyline', title: 'Jerusalem skyline', by: 'by Baruch Hadaya', at: [D.x1 + .02, 1.35, -4.4], n: [-1, 0], w: .48, hh: .74, from: [-.6, -4.05], ...carved[1] },
    { id: 'painting', title: 'Baruch Hadaya, 1950\u20132017', by: '', at: [WX - .03, 1.99, 4.11], n: [-1, 0], w: .86, hh: .51, from: [0, 4.1], eye: 1.99, sayings: 1 },
    { id: 'story', title: 'Gam Ze Yaavor', by: 'This too shall pass', at: [wx(-1.12) - .024, 1.64, -1.12], n: [-1, 0], w: .25, hh: .44, from: [.35, -1.12], eye: 1.64, story: 1, screen: [.414, .224] },
    { id: 'book', title: "Hadaya's Book", by: '', at: [1.42, .25, bx(1.42) - .235], n: [0, -1], w: .24, hh: .36, from: [1.0, 3.75], eye: 1.25, book: 1 },
  ];
  return { nook: { x: WX, d: zc, w: zw * 2, h0: .12, h1: zo.s + zo.r, r: zo.r }, seats, books, eight, cookie, mirror, cardo, ends, east: east2, root, solids, cases, arts, photos, door, story, storyDark, storyShadow, updaters, stops: null };
}
