// The street to the left of the front door: the bench, the wood shop's window under the bougainvillea, the arch with
// the blue wall, and the lane on to the square. Measured and painted from the owner's photos and videos (dev/street).
import * as THREE from 'three';
import { V } from './scene.js';

const { sin, cos, PI, min, max } = Math, mix = (a, b, t) => a + (b - a) * t;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);

// How high the paving is. It climbs slowly from the front door towards the square; inside the studio it is level
const G = [.14587857604120433, -.005960466775639824, .06781138886108927, -.0009793300641620989, .004068406275781337, .0010967497612810525];
export function ground(x, d) {
  if (d > -5.25 && x > -6.5 || x > -2.6) return 0; x = max(x, -22);
  const r = G[0] + G[1] * x + G[2] * d + G[3] * x * d + G[4] * d * d + G[5] * x * x, t = min(1, max(0, (x + 5.2) / 2.6)), s = t * t * (3 - 2 * t); return r * (1 - s) - .04 * s + .04;
}

// where a visitor cannot walk
export function streetSolids() {
  const out = [], line = (low, ...p) => { for (let i = 1; i < p.length; i++) { const s = [...p[i - 1], ...p[i]]; if (low) s.low = 1; out.push(s); } }, ring = (x, d, r) => line(1, ...Array.from({ length: 9 }, (_, i) => [x + r * cos(i * PI / 4), d + r * sin(i * PI / 4)]));
  line(0, [-2.3, -5.3], [-6.79, -5.3], [-6.79, -2.2], [-7.6, -2.33], [-13.64, -2.62]); line(0, [-13.64, -8.25], [-12.5, -8.2], [-12.5, -9.2], [-9.1, -9.2], [-9.1, -8.37], [-5.7, -8.32], [-5.7, -8.1]);
  line(1, ...Array.from({ length: 11 }, (_, i) => { const a = mix(PI / 2 + .1, -PI / 2, i / 10); return [-6.869 - 1.345 * cos(a), -3.524 + 1.345 * sin(a)]; })); line(1, [-6.95, -4.88], [-6.95, -5.3]);
  line(1, [-9.1, -8.42], [-9.98, -8.42], [-9.98, -9.2]); line(1, [-11.72, -9.2], [-11.72, -8.42], [-12.5, -8.3]); line(1, [-7.9, -2.3], [-8.4, -2.45]);
  ring(-8.08, -4.985, .27); ring(-9.98, -4.93, .25); ring(-9.88, -2.7, .3); return out;
}

// the bench as something to look at closely
export const BENCH = { id: 'bench', title: 'The Yeshiva Girls\u2019 Bench', by: 'Created by Baruch Hadaya', at: [-7.5, .62, -3.524], n: [-1, 0], w: 2.69, hh: .95, from: [-9.25, -4.05], eye: 1.78, flat: { h: .438, r: 1.345, depth: 1.42, x: -6.869 }, sign: { at: [-6.81, .765, -3.5], w: .66, hh: .27 } };

export async function createStreet({ loadTex, stone }) {
  const g = new THREE.Group(); g.name = 'street';
  const data = await fetch('street/street.json').then(r => { if (!r.ok) throw new Error('street'); return r.json(); });
  const mat = o => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, ...o }); m.userData.thin = 1; return m; };
  const add = (geo, m, p) => { const o = new THREE.Mesh(geo, m); if (p) o.position.copy(p); g.add(o); return o; };
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  // ---------- everything taken from the photos, one mesh for each picture ----------
  const by = new Map(), waits = []; for (const m of data.m) (by.get(m.t) || by.set(m.t, []).get(m.t)).push(m);
  for (const [name, list] of by) {
    const P = [], U = [], I = []; let n = 0;
    for (const m of list) { for (let i = 0; i < m.p.length; i += 3) P.push(m.p[i] / 1000, m.p[i + 1] / 1000, -m.p[i + 2] / 1000); for (const u of m.u) U.push(u / 4096); for (const i of m.i) I.push(i + n); n += m.p.length / 3; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I);
    const t = await new Promise(ok => { const t = loadTex(`street/${name}.jpg`, () => ok(t), () => ok(t)); }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = add(geo, mat({ map: t }));
    if (name === 'floor') { const y = (x, d) => ground(x, d) - .04, q = new THREE.BufferGeometry(), a = -9.05, b = -12.55, c = -8.42, e = -9.25, u = x => (x + 14.2) / 11.9; // the paving goes on, up to the red door
      q.setAttribute('position', new THREE.Float32BufferAttribute([a, y(a, c), -c, b, y(b, c), -c, b, y(b, c), -e, a, y(a, c), -e], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([u(a), .012, u(b), .012, u(b), .13, u(a), .13], 2)); q.setIndex([0, 1, 2, 0, 2, 3]); add(q, m.material); }
  }
  const line = (pts, r, c, seg = 24, rad = 8, r1 = r) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), geo = new THREE.TubeGeometry(curve, seg, r, rad), m = c.isMaterial ? c : mat({ color: c }); if (r1 !== r) { const p = geo.attributes.position; for (let i = 0; i <= seg; i++) { const o = curve.getPointAt(i / seg), k = mix(1, r1 / r, i / seg); for (let j = 0; j <= rad; j++) { const q = i * (rad + 1) + j; p.setXYZ(q, mix(o.x, p.getX(q), k), mix(o.y, p.getY(q), k), mix(o.z, p.getZ(q), k)); } } } return add(geo, m); };

  // ---------- the shop window: its frame, the orange sides, and the shade over it ----------
  const X = -6.79, C = -3.645, R = .875, S0 = 1.95, frame = 0x9ba2a6, arc = (r, x, a0, a1, n = 24, ky = .87 / .875) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); return [x, S0 + r * ky * sin(a), C + r * cos(a)]; });
  const strip = (A, B, m) => { const P = [], U = [], I = []; A.forEach((a, i) => { P.push(a[0], a[1], -a[2], B[i][0], B[i][1], -B[i][2]); U.push(i / (A.length - 1), 0, i / (A.length - 1), 1); if (i) I.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i); }); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); return add(geo, m); };
  const round = x => [[x, 1.04, C + R], [x, S0, C + R], ...arc(R, x, 0, PI), [x, S0, C - R], [x, 1.04, C - R], [x, 1.04, C + R]];
  strip(round(X), round(X + .13), mat({ color: 0x8a6a34 }));
  for (const [dx, w, c] of [[-.012, .034, frame], [.012, .02, 0x7d8488]]) { const out = round(X + dx), inn = [[X + dx, 1.04 + w, C + R - w], [X + dx, S0, C + R - w], ...arc(R - w, X + dx, 0, PI), [X + dx, S0, C - R + w], [X + dx, 1.04 + w, C - R + w], [X + dx, 1.04 + w, C + R - w]]; strip(out, inn, mat({ color: c })); }
  const wood = canvas(1024, 128, (q, w, h) => { const s = q.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#5b3d28'); s.addColorStop(1, '#8a5d3e'); q.fillStyle = s; q.fillRect(0, 0, w, h); q.strokeStyle = '#b59572'; q.lineWidth = 5; for (let i = 0; i <= 22; i++) { q.beginPath(); q.moveTo(i * w / 22, 0); q.lineTo(i * w / 22, h); q.stroke(); } q.strokeStyle = '#3d2a1d'; q.lineWidth = 2; for (let i = 0; i <= 22; i++) { q.beginPath(); q.moveTo(i * w / 22 + 4, 0); q.lineTo(i * w / 22 + 4, h); q.stroke(); } });
  strip(arc(.885, X - .012, -.12, 2.35), arc(1.07, X - .28, -.12, 2.35), mat({ map: wood }));
  const face = canvas(1024, 128, (q, w, h) => { const s = q.createLinearGradient(0, 0, w, 0); s.addColorStop(0, '#9c6a49'); s.addColorStop(.5, '#96633f'); s.addColorStop(1, '#5f3f2a'); q.fillStyle = s; q.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { q.fillStyle = `rgba(${rnd() > .5 ? '60,34,18' : '214,160,120'},.05)`; q.fillRect(rnd() * w, rnd() * h, rr(30, 200), rr(1, 5)); } q.fillStyle = '#4b301f'; q.fillRect(0, 0, w, 5); q.fillRect(0, h - 4, w, 4); });
  { const a = arc(1.07, X - .28, -.2, 2.2, 30), b = a.map((p, i) => { const t = i / 30, k = 1.07 + .25 * sin(PI * (.12 + .8 * t)) ** .7; const n = mix(-.2, 2.2, t); return [X - .285, S0 + k * sin(n), C + k * cos(n)]; }); strip(a, b, mat({ map: face })); }
  { const t = canvas(256, 256, (q, w, h) => { const s = q.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#4c3a22'); s.addColorStop(.6, '#8a6a37'); s.addColorStop(1, '#6b5029'); q.fillStyle = s; q.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { q.fillStyle = `rgba(30,20,10,${rr(.03, .12)})`; q.fillRect(rnd() * w, 0, rr(2, 12), h); } });
    const n = 22, top = [], low = []; for (let i = 0; i <= n; i++) { const u = i / n, a = mix(1.35, 3.22, u), r1 = mix(1.33, .93, u ** 1.3), r0 = mix(1.0, .88, u), x = X - mix(.31, .05, u ** 1.5); top.push([x, S0 + r1 * sin(a), C + r1 * cos(a)]); low.push([x + .015, S0 + r0 * sin(a), C + r0 * cos(a)]); } strip(top, low, mat({ map: t })); }

  // ---------- the sign for the bench ----------
  { const s = BENCH.sign, t = canvas(1320, 540, (q, w, h) => {
      const b = q.createLinearGradient(0, 0, w, h); for (const [a, c] of [[0, '#b98f45'], [.3, '#e4c27a'], [.55, '#c89c4e'], [.8, '#ecd08d'], [1, '#a97f38']]) b.addColorStop(a, c); q.fillStyle = b; q.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) { q.fillStyle = `rgba(${rnd() > .5 ? '255,240,200' : '90,60,20'},.05)`; q.fillRect(rnd() * w, rnd() * h, rr(60, 400), 1.5); }
      q.strokeStyle = '#4a3113'; q.lineWidth = 7; q.strokeRect(30, 30, w - 60, h - 60); q.lineWidth = 2.5; q.strokeRect(46, 46, w - 92, h - 92); for (const [x, y] of [[72, 72], [w - 72, 72], [72, h - 72], [w - 72, h - 72]]) { q.fillStyle = '#6e4d20'; q.beginPath(); q.arc(x, y, 13, 0, 7); q.fill(); q.fillStyle = '#f3dda6'; q.beginPath(); q.arc(x - 3, y - 4, 5, 0, 7); q.fill(); }
      q.fillStyle = '#33200a'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '700 112px "Playfair Display",Georgia,serif'; q.fillText('The Yeshiva Girls\u2019 Bench', w / 2, 215, w - 190); q.fillRect(w / 2 - 170, 298, 340, 4); q.font = '400 74px "Playfair Display",Georgia,serif'; q.fillText('Created by Baruch Hadaya', w / 2, 375, w - 230); });
    const m = mat({ map: t }), side = mat({ color: 0x7d5c28 }), o = add(new THREE.BoxGeometry(s.w, s.hh, .02), [side, side, side, side, m, side], V(s.at[0] + .011, s.at[1], s.at[2])); o.rotation.y = -PI / 2; o.name = 'benchsign'; }
  // rope round the logs
  line([[-8.02, .66, -2.36], [-7.97, .70, -2.62], [-7.86, .72, -2.80], [-7.62, .72, -2.92], [-7.36, .69, -3.08], [-7.17, .665, -3.17], [-7.0, .665, -3.12], [-6.9, .67, -2.95]], .013, mat({ color: 0x8f7a5c }), 40, 7);

  // ---------- the vine ----------
  const barkT = canvas(64, 256, (q, w, h) => { q.fillStyle = '#3e2b20'; q.fillRect(0, 0, w, h); for (let i = 0; i < 220; i++) { q.fillStyle = ['rgba(116,82,58,.5)', 'rgba(28,18,12,.5)', 'rgba(150,112,82,.3)'][i % 3]; q.fillRect(rnd() * w, rnd() * h, rr(1, 5), rr(20, 120)); } }), bark = mat({ map: barkT });
  const base = [-7.32, .55, -2.52];
  for (let i = 0; i < 19; i++) { const s = rr(-.13, .13), q = rr(-.12, .12), up = rr(2.9, 4.2), ex = rr(-.95, .2), ed = rr(-1.2, .1); line([[base[0] + s * .5, base[1], base[2] + q * .5], [base[0] + s, 1.15, base[2] + q], [base[0] + s * 1.6 + ex * .16 + rr(-.07, .07), 1.75, base[2] + q * 1.5 + ed * .06], [max(-9.4, base[0] + ex * .45), 2.45, min(-2.38, base[2] + ed * .3)], [base[0] + ex, up, min(-2.4, base[2] + ed)]], rr(.017, .042), bark, 26, 6, .012); }
  line([[-6.93, .98, -2.62], [-6.92, 1.35, -2.64], [-6.9, 1.72, -2.7]], .075, mat({ color: 0x4a2c1f }), 8, 10, .05); // the red stump by the window
  { const o = add(new THREE.BoxGeometry(.055, .07, .95), mat({ color: 0x3d352f }), V(-7.25, 1.02, -2.72)); o.rotation.y = 1.2; }
  { // leaves in one mesh, bent along the middle, and flowers of three petals
    const P = [], K = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), col = new THREE.Color(); let k = 0;
    const leaf = (c, s, rgb, tilt) => { n.set(rr(-1, .1), rr(.1, .9) * tilt, rr(-.6, .6)).normalize(); a.set(rr(-1, 1), rr(-1, .4), rr(-1, 1)).cross(n).normalize(); b.crossVectors(n, a);
      const pt = (u, v, w) => P.push(c.x + (a.x * u + b.x * v + n.x * w) * s, c.y + (a.y * u + b.y * v + n.y * w) * s, c.z + (a.z * u + b.z * v + n.z * w) * s); const shade = [.8, 1.08, .92, 1.16, .74, .98];
      pt(-1, 0, 0); pt(-.35, .62, .18); pt(-.35, -.62, .18); pt(.35, .5, .12); pt(.35, -.5, .12); pt(1.1, 0, -.12); const f = rr(.86, 1.12); for (const q of shade) { col.setRGB(min(1, rgb[0] / 255 * q * f), min(1, rgb[1] / 255 * q * f), min(1, rgb[2] / 255 * q * f), THREE.SRGBColorSpace); K.push(col.r, col.g, col.b); }
      I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4); k += 6; };
    const c = new THREE.Vector3(), q = new THREE.Vector3();
    for (const [x, h, d, r, gr, bl, red] of data.l) { c.copy(V(x / 1000, h / 1000, d / 1000)); for (let i = 0; i < (red ? 5 : 3); i++) { q.set(rr(-.09, .09), rr(-.08, .08), rr(-.09, .09)).multiplyScalar(red ? .55 : 1.2).add(c); if (q.x > -6.83 && q.z > 1.9 && q.z < 5.3) q.x = -6.84 - rnd() * .05; leaf(q, red ? rr(.018, .03) : rr(.03, .052), [r, gr, bl], red ? .3 : 1); } }
    // long shoots reaching over the corner to the lantern
    for (const [A, B, sag, N] of [[[-6.95, 4.9, -4.2], [-6.3, 4.15, -6.15], .35, 90], [[-7.0, 5.6, -3.9], [-6.55, 4.0, -5.9], .7, 90], [[-7.6, 4.2, -3.4], [-8.3, 2.95, -3.1], -.1, 50], [[-9.0, 4.4, -2.7], [-9.4, 3.0, -2.75], -.1, 60], [[-7.05, 3.2, -4.6], [-6.95, 2.6, -5.2], .06, 50]]) { const pts = [0, .33, .66, 1].map(t => [mix(A[0], B[0], t), mix(A[1], B[1], t) + sag * sin(t * PI), mix(A[2], B[2], t)]); line(pts, .006, mat({ color: 0x5b4a33 }), 20, 5); const cu = new THREE.CatmullRomCurve3(pts.map(p => V(...p))); for (let i = 0; i < N; i++) { cu.getPoint(rnd(), q); q.x += rr(-.07, .07); q.y += rr(-.09, .05); q.z += rr(-.07, .07); const red = rnd() < .16; leaf(q, red ? .028 : rr(.03, .05), red ? [190, 32, 92] : [rr(84, 130), rr(118, 160), rr(84, 112)], 1); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); geo.setIndex(I); add(geo, mat({ vertexColors: true }));
    // fallen leaves on the bench and the paving
    P.length = K.length = I.length = 0; k = 0; const fall = (x, h, d) => { const s = rr(.02, .038), t = rnd() * 7, u = cos(t) * s, v = sin(t) * s, g_ = rnd() < .1 ? [150, 110, 50] : [rr(58, 98), rr(98, 140), rr(48, 76)]; for (const [i, j, y] of [[-1, 0, 0], [-.55, .55, .005], [-.55, -.55, .005], [.35, .6, .007], [.35, -.6, .007], [1.15, 0, .002]]) { P.push(x + u * i - v * j, h + .004 + y, -(d + v * i + u * j)); col.setRGB(g_[0] / 255, g_[1] / 255, g_[2] / 255, THREE.SRGBColorSpace); const w = i ? .85 : 1.1; K.push(col.r * w, col.g * w, col.b * w); } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4); k += 6; };
    for (let i = 0; i < 16; i++) { const t = rr(-1.4, 1.2), r = sin(t) > .55 ? rr(.75, 1.25) : rr(.8, 1.3); fall(-6.869 - r * cos(t), .436, -3.524 + r * sin(t)); }
    for (let i = 0; i < 230; i++) { const x = rr(-10.2, -6.9), d = rr(-5.9, -2.5); if (Math.hypot(x + 6.869, d + 3.524) < 1.3 || x > -6.95 && d > -5.3) continue; fall(x, ground(x, d) - .04, d); }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g2.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g2.setIndex(I); add(g2, mat({ vertexColors: true }));
  }

  // ---------- the lantern on its bracket at the corner, and the arch over the street ----------
  { const iron = mat({ color: 0x30353b }), x = -6.42, d = -6.22; line([[-6.42, 3.62, -5.3], [-6.42, 3.66, -5.6], [-6.42, 3.86, -5.95], [-6.42, 4.12, -6.1], [-6.42, 4.14, -6.24], [-6.42, 4.0, d]], .022, iron, 24, 7);
    add(new THREE.CylinderGeometry(.17, .10, .34, 4, 1, true), mat({ color: 0xe9ecea, transparent: true, opacity: .82 }), V(x, 3.56, d)); add(new THREE.ConeGeometry(.21, .15, 4), iron, V(x, 3.81, d)); add(new THREE.CylinderGeometry(.05, .07, .08, 4), iron, V(x, 3.92, d)); add(new THREE.CylinderGeometry(.11, .06, .05, 4), iron, V(x, 3.37, d));
    for (let i = 0; i < 4; i++) { const a = i * PI / 2; line([[x + .172 * sin(a), 3.73, d + .172 * cos(a)], [x + .102 * sin(a), 3.39, d + .102 * cos(a)]], .009, iron, 1, 5); }
    const t = canvas(256, 200, (q, w, h) => { q.fillStyle = '#e8b92c'; q.fillRect(0, 0, w, h); q.fillStyle = '#1c1a14'; q.font = '700 92px Arial'; q.textAlign = 'center'; q.fillText('244', w / 2, 90); q.fillText('309', w / 2, 182); }); const o = add(new THREE.PlaneGeometry(.22, .17), mat({ map: t }), V(-6.8, 3.55, -5.12)); o.rotation.y = -PI / 2; }
  { const m = mat({ map: stone, color: 0xfff6e8 }), n = 28, x0 = -.55, x1 = -1.5, lo = [], hi = [], uv = 1.5; for (let i = 0; i <= n; i++) { const t = i / n; lo.push([mix(-5.3, -8.12, t), 5.25 + 1.25 * sin(PI * mix(.2, .98, t)) ** .6]); hi.push(7.25); }
    const P = [], U = [], I = []; let k = 0; const quad = (a, b, c, d, u) => { for (const p of [a, b, c, d]) P.push(p[0], p[1], -p[2]); U.push(...u); I.push(k, k + 1, k + 2, k, k + 2, k + 3); k += 4; };
    for (let i = 0; i < n; i++) { const [a, h] = lo[i], [b, f] = lo[i + 1]; for (const x of [x0, x1]) quad([x, h, a], [x, f, b], [x, hi[i], b], [x, hi[i], a], [a / uv, h / uv, b / uv, f / uv, b / uv, hi[i] / uv, a / uv, hi[i] / uv]); quad([x0, h, a], [x1, h, a], [x1, f, b], [x0, f, b], [0, a / uv, .6, a / uv, .6, b / uv, 0, b / uv]); }
    quad([x0, 7.25, -5.3], [x1, 7.25, -5.3], [x1, 7.25, -8.12], [x0, 7.25, -8.12], [0, 0, .6, 0, .6, 2, 0, 2]); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); add(geo, m); }
  { const m = mat({ map: stone, color: 0xd9ccb6 }), o = add(new THREE.PlaneGeometry(3.45, 1.8), m, V(X, 8.1, -3.575)); o.rotation.y = -PI / 2; }
  { const o = add(new THREE.PlaneGeometry(.26, 9.2), mat({ map: stone, color: 0xb3a58f }), V(-5.7, 4.4, -8.21)); o.rotation.y = -PI / 2; const u = o.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .17, u.getY(i) * 6); } // where the opposite wall steps back
  return g;
}
