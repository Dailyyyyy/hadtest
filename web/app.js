// Walking, looking, touring. The room itself is built in scene.js.
import * as THREE from 'three';
import { buildStudio, V } from './scene.js';
import { applyLight, mergeStatic } from './light.js';
import { createShop, SHOWCASES } from './shop.js';

const $ = id => document.getElementById(id), canvasEl = $('view'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EYE = 1.6, R = .2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function fail(msg) { $('load').hidden = false; $('loadmsg').textContent = msg; $('bar').hidden = true; }

const manager = new THREE.LoadingManager();
manager.onProgress = (u, n, t) => { $('fill').style.width = Math.round(100 * n / t) + '%'; };
const loader = new THREE.TextureLoader(manager), texReady = new Promise(r => { manager.onLoad = r; });

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { fail('This browser cannot show 3D. Please open the page in a current version of Chrome, Safari, Edge or Firefox.'); throw e; }
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc3d2e4);
const cam = new THREE.PerspectiveCamera(65, 1, .04, 60); cam.rotation.order = 'YXZ';

const S = buildStudio({ loadTex: u => loader.load(u) });
scene.add(S.root);
const light = fetch('light.json').then(r => r.ok ? r.json() : null).then(j => j && Uint8Array.from(atob(j.rgb), c => c.charCodeAt(0))).catch(() => null);

// ---------- state ----------
const me = { x: -2.5, d: -7.55, yaw: .76, pitch: .17, eye: EYE };       // yaw 0 looks into the shop
let sitAt = EYE, unzoom = false, focus = null, baseFov = 62; // focus: the showcase being browsed, with the piece in view
let auto = null, touring = false, tourAt = 0, dwell = 0, dirty = true;
const keys = new Set(), stick = { x: 0, y: 0 };

// ---------- collision: a circle against wall segments ----------
const segs = S.solids.filter(s => Math.hypot(s[2] - s[0], s[3] - s[1]) > .01);
segs.push([-6, -8, 6, -8], [-6, -8, -6, -5.2], [6, -8, 6, -5.2]);
function push(p) {
  for (let it = 0; it < 4; it++) for (const s of (S.door.open < .55 ? [...segs, S.door.solid] : segs)) {
    const ax = s[0], ad = s[1], bx = s[2] - ax, bd = s[3] - ad, t = clamp(((p.x - ax) * bx + (p.d - ad) * bd) / (bx * bx + bd * bd), 0, 1);
    const dx = p.x - ax - bx * t, dd = p.d - ad - bd * t, L = Math.hypot(dx, dd);
    if (L < R && L > 1e-6) { p.x += dx / L * (R - L); p.d += dd / L * (R - L); }
  }
  return p;
}
function step(dx, dd) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dd) / .06)); for (let i = 0; i < n; i++) { me.x += dx / n; me.d += dd / n; push(me); } }

// ---------- route finding on a small grid so taps and stops walk around the furniture ----------
const G = { x0: -6, d0: -8, c: .1, w: 120, h: 130 }; let grid = null;
function buildGrid() {
  const free = new Uint8Array(G.w * G.h), r = R + .015;
  for (let j = 0; j < G.h; j++) for (let i = 0; i < G.w; i++) {
    const x = G.x0 + i * G.c, d = G.d0 + j * G.c; let ok = 1;
    for (const s of segs) { const bx = s[2] - s[0], bd = s[3] - s[1], t = clamp(((x - s[0]) * bx + (d - s[1]) * bd) / (bx * bx + bd * bd), 0, 1); if (Math.hypot(x - s[0] - bx * t, d - s[1] - bd * t) < r) { ok = 0; break; } }
    free[j * G.w + i] = ok;
  }
  // keep only what can be reached from the street
  const start = cell(-.7, -7.3), seen = new Uint8Array(free.length), q = [start]; seen[start] = 1;
  while (q.length) { const c = q.pop(); for (const o of [1, -1, G.w, -G.w]) { const n = c + o; if (n >= 0 && n < free.length && free[n] && !seen[n]) { seen[n] = 1; q.push(n); } } }
  grid = seen;
}
const cell = (x, d) => clamp(Math.round((d - G.d0) / G.c), 0, G.h - 1) * G.w + clamp(Math.round((x - G.x0) / G.c), 0, G.w - 1);
const pos = c => ({ x: G.x0 + (c % G.w) * G.c, d: G.d0 + Math.floor(c / G.w) * G.c });
function nearest(x, d) { let b = -1, B = 1e9; for (let c = 0; c < grid.length; c++) if (grid[c]) { const p = pos(c), e = (p.x - x) ** 2 + (p.d - d) ** 2; if (e < B) { B = e; b = c; } } return b; }
function route(x, d) {
  const a = nearest(me.x, me.d), z = nearest(x, d), from = new Int32Array(grid.length).fill(-1), cost = new Float32Array(grid.length).fill(1e9), open = [[0, a]], zp = pos(z); cost[a] = 0;
  while (open.length) {
    let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
    const [, c] = open.splice(k, 1)[0]; if (c === z) break;
    for (const [o, w] of [[1, 1], [-1, 1], [G.w, 1], [-G.w, 1], [G.w + 1, 1.41], [G.w - 1, 1.41], [-G.w + 1, 1.41], [-G.w - 1, 1.41]]) {
      const n = c + o; if (n < 0 || n >= grid.length || !grid[n]) continue; const e = cost[c] + w;
      if (e < cost[n] - 1e-4) { cost[n] = e; from[n] = c; const p = pos(n); open.push([e + Math.hypot(p.x - zp.x, p.d - zp.d) / G.c, n]); }
    }
  }
  const path = []; for (let c = z; c >= 0 && c !== a; c = from[c]) path.unshift(pos(c));
  const out = []; let cur = { x: me.x, d: me.d };                // pull the string tight
  const clear = (p, q) => { const n = Math.ceil(Math.hypot(q.x - p.x, q.d - p.d) / .05); for (let i = 1; i <= n; i++) if (!grid[cell(p.x + (q.x - p.x) * i / n, p.d + (q.d - p.d) * i / n)]) return false; return true; };
  for (let i = 0; i < path.length;) { let j = path.length - 1; while (j > i && !clear(cur, path[j])) j--; out.push(path[j]); cur = path[j]; i = j + 1; }
  return out;
}

// ---------- places ----------
const yawTo = (x, d, tx, td) => Math.atan2(tx - x, td - d);
const at = (name, x, d, tx, th, td, note, eye = EYE) => ({ name, x, d, yaw: yawTo(x, d, tx, td), pitch: Math.atan2(th - eye, Math.hypot(tx - x, td - d)), note, eye });
const places = [
  at('Street', -2.5, -7.55, -.35, 2.15, -5.3, 'The stone front at 91, with the hanging sign'),
  at('Entrance', .1, -4.0, -.1, 1.45, 0, 'Lit cases on both sides, the seating room ahead'),
  at('Silver and cuffs', .35, -2.3, 1.42, 1.38, -2.2, 'Bangles, cuffs and fine chains'),
  at('Pendant wall', .55, .95, 1.86, 1.33, .95, 'Pendants, rings and earrings'),
  { ...at('First showcase', .72, 1.46, 1.841, 1.26, 1.55, 'Rings, bracelets and necklaces'), kase: 'W1' },
  at('Reading desk', .45, 1.75, 1.35, 1.0, -.1, 'Books and a chair by the pendant wall'),
  at('Seating', .95, 3.0, -.7, .95, 1.95, 'Two red armchairs and the glass table'),
  at('Zoola', .02, 3.42, 1.86, 1.27, 3.62, 'The Zoola, a cushioned nook with art above it'),
  at('Zoola window', 1.62, 3.42, 2.76, .62, 3.5, 'Sit down and look out at the Cardo', .82),
  at('Stone niche', .55, .35, -1.4, 1.25, .05, 'Rough stone wall behind glass'),
  at('Mirror', .6, 3.3, .85, 1.2, 4.7, 'The mirror above the painted chest'),
  at('Workshop counter', -.45, 3.95, -3.6, 1.25, 4.0, 'Look over the counter at the goldsmiths\u2019 benches'),
];
const nav = $('places');
places.forEach((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.id = 'place-' + i; b.textContent = p.name; b.onclick = () => { stopTour(); go(p); }; nav.append(b); });
function mark(p) { [...nav.children].forEach((b, i) => { const on = places[i] === p; b.toggleAttribute('aria-current', on); if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: b.offsetLeft - nav.clientWidth / 2 + b.clientWidth / 2, behavior: still ? 'auto' : 'smooth' }); }); }
let noteT = 0; function say(t, d = 4.5) { $('note').textContent = t; $('note').classList.toggle('on', !!t); noteT = d; }

function go(p) {
  shop.close(); if (p.kase && !touring) { const d = p.done; p = { ...p, done: () => { d?.(); shop.open(p.kase); } }; }
  $('hint').classList.add('off'); mark(places.find(q => q.name === p.name) || null); if (p.note) say(p.note);
  if (still) { me.x = p.x; me.d = p.d; me.eye = p.eye || EYE; push(me); me.yaw = p.yaw ?? me.yaw; me.pitch = p.pitch ?? me.pitch; auto = null; sitAt = me.eye; if (p.done) p.done(); return; }
  sitAt = EYE; auto = { path: route(p.x, p.d), yaw: p.yaw, pitch: p.pitch, eye: p.eye || EYE, v: 0, done: p.done };
}
function tourNext() { const p = places[tourAt]; go({ ...p, done: () => { dwell = still ? 5 : 3.2; } }); mark(p); }
function startTour() { touring = true; tourAt = 0; $('tour').textContent = 'Stop tour'; tourNext(); }
function stopTour() { touring = false; dwell = 0; $('tour').textContent = 'Guided tour'; }
$('tour').onclick = () => { if (touring) { stopTour(); auto = null; } else startTour(); };

// ---------- input ----------
const KEY = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', ArrowRight: 'r', KeyA: 'sl', KeyD: 'sr' };
const takeOver = () => { auto = null; shop.close(); if (touring) stopTour(); mark(null); $('hint').classList.add('off'); };
addEventListener('keydown', e => { const k = KEY[e.code]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return; if (e.target.closest && e.target.closest('#shop')) return; if (e.target.closest && e.target.closest('nav') && /Arrow(Left|Right)/.test(e.code)) return; keys.add(k); takeOver(); e.preventDefault(); });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys.delete(k); }); addEventListener('blur', () => keys.clear());
let drag = null;
canvasEl.addEventListener('pointerdown', e => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; try { canvasEl.setPointerCapture(e.pointerId); } catch {} });
canvasEl.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') hover(e); return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  if (drag.moved > 6) { if (auto || touring) takeOver(); if (focus) focus.held = true; $('hint').classList.add('off'); const k = cam.fov * Math.PI / 180 / innerHeight; me.yaw -= dx * k; me.pitch = clamp(me.pitch + dy * k, -1.2, 1.2); }
});
const up = e => { if (!drag || e.pointerId !== drag.id) return; const tap = drag.moved <= 6 && e.type === 'pointerup'; drag = null; if (tap) click(e); };
canvasEl.addEventListener('pointerup', up); canvasEl.addEventListener('pointercancel', up);
canvasEl.addEventListener('wheel', e => { e.preventDefault(); cam.fov = clamp(cam.fov + e.deltaY * .03, 32, 78); cam.updateProjectionMatrix(); }, { passive: false });

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
function pick(e) {
  const r = canvasEl.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, cam);
  const o = ray.ray.origin, d = ray.ray.direction; let best = null, bt = 1e9;
  for (const c of S.cases) { // jewellery cases
    const n = new THREE.Vector3(c.n[0], 0, -c.n[1]), p = V(...c.at), dn = d.dot(n); if (dn >= -.05) continue; const t = p.clone().sub(o).dot(n) / dn; if (t <= 0 || t > bt) continue;
    const h = o.clone().addScaledVector(d, t).sub(p); if (Math.abs(h.y) < c.hh / 2 && Math.hypot(h.x, h.z) < c.w / 2 + .02 && sees(o, p, t)) { best = { kase: c, uv: caseUV(c, h) }; bt = t; }
  }
  if (d.y < -.01) { const t = -o.y / d.y, x = o.x + d.x * t, dd = -(o.z + d.z * t); if (t < bt && t < 14 && open(o, x, dd)) best = { floor: { x, d: dd } }; }
  return best;
}
const crossing = (o, bx, bd) => S.solids.reduce((m, s) => { const ax = o.x, ad = -o.z, rx = bx - ax, rd = bd - ad, sx = s[2] - s[0], sd = s[3] - s[1], q = rx * sd - rd * sx; if (Math.abs(q) < 1e-9) return m; const u = ((s[0] - ax) * sd - (s[1] - ad) * sx) / q, v = ((s[0] - ax) * rd - (s[1] - ad) * rx) / q; return u > .01 && v >= 0 && v <= 1 ? Math.min(m, u) : m; }, 9);
const open = (o, x, d) => crossing(o, x, d) > .99; // nothing solid between the visitor and that bit of floor
function sees(o, p, t) { const ax = o.x, ad = -o.z, bx = p.x, bd = -p.z; for (const s of S.solids) { const rx = bx - ax, rd = bd - ad, sx = s[2] - s[0], sd = s[3] - s[1], q = rx * sd - rd * sx; if (Math.abs(q) < 1e-9) continue; const u = ((s[0] - ax) * sd - (s[1] - ad) * sx) / q, v = ((s[0] - ax) * rd - (s[1] - ad) * rx) / q; if (u > .02 && u < .93 && v > 0 && v < 1) return Math.hypot(rx, rd) * (1 - u) < .75; } return true; }
// where a point (relative to the case centre) falls in the case picture, and back
const caseUV = (c, h) => [.5 + (h.x * -c.n[1] + h.z * -c.n[0]) / c.w, .5 - h.y / c.hh];
const casePoint = (c, [u, v]) => new THREE.Vector3((u - .5) * c.w * -c.n[1], (.5 - v) * c.hh, (u - .5) * c.w * -c.n[0]).add(V(...c.at));
const toStage = p => { const q = p.project(cam); return q.z > 1 || Math.abs(q.x) > 1.05 || Math.abs(q.y) > 1.05 ? null : [(q.x + 1) / 2 * canvasEl.clientWidth, (1 - q.y) / 2 * canvasEl.clientHeight]; };
const shop = createShop({
  onOpen: id => { stopTour(); auto = null; focus = { kase: S.cases.find(c => c.id === id), item: null, held: false }; $('note').classList.remove('on'); $('hint').classList.add('off'); },
  onPick: p => { if (focus) { focus.item = p; focus.held = false; } },
  onClose: () => { focus = null; unzoom = true; },
});
$('tag').addEventListener('visit', e => { stopTour(); go(places.find(p => p.kase === e.detail)); });
function lookAtCase(dt) { // ease towards the case, or closer to the chosen piece
  const c = focus.kase, p = casePoint(c, focus.item ? focus.item.at : [.5, .5]), dx = p.x - me.x, dd = -p.z - me.d, l = Math.hypot(dx, dd), k = still ? 1 : 1 - Math.exp(-dt * 4);
  const tall = focus.item ? .3 : c.hh * 1.12, wide = focus.item ? .26 : c.w * 1.25, f = 2 * Math.atan(Math.max(tall, wide / cam.aspect) / 2 / l) * 180 / Math.PI;
  me.yaw = turn(me.yaw, Math.atan2(dx, dd), k); me.pitch += (Math.atan2(p.y - me.eye, l) - me.pitch) * k; cam.fov += (clamp(f, 14, 80) - cam.fov) * k; cam.updateProjectionMatrix();
}
function overlay() {
  cam.updateMatrixWorld(); if (focus) { shop.place(at => toStage(casePoint(focus.kase, at))); return shop.tag(null); }
  for (const c of S.cases) if (SHOWCASES[c.id] && !touring && !auto) { const l = Math.hypot(c.at[0] - me.x, c.at[2] - me.d), p = casePoint(c, [.5, 1.04]); if (l < 2.6 && sees(cam.position, V(...c.at), l)) { const q = toStage(p); if (q) q[0] = clamp(q[0], 84, canvasEl.clientWidth - 84); return shop.tag(q, c.id); } }
  shop.tag(null);
}
function hover(e) { const h = grid && pick(e); canvasEl.style.cursor = h ? h.kase ? 'zoom-in' : 'pointer' : 'grab'; }
function click(e) {
  const h = grid && pick(e); if (!h) return; if (touring) stopTour(); $('hint').classList.add('off');
  if (focus && h.kase === focus.kase) { const p = shop.hit(...h.uv, h.kase.hh / h.kase.w); if (p) shop.pick(p); return; }
  if (h.kase && SHOWCASES[h.kase.id]) return go(places.find(p => p.kase === h.kase.id));
  if (h.kase) { const c = h.kase, k = innerWidth < innerHeight ? 1.05 : .95, x = c.at[0] + c.n[0] * k, d = c.at[2] + c.n[1] * k, q = pos(nearest(x, d)); go({ ...at('', q.x, q.d, c.at[0], c.at[1], c.at[2], c.label) }); }
  else go({ x: h.floor.x, d: h.floor.d });
}
// thumb stick for touch screens
const pad = $('pad'), knob = $('knob'); let pid = null;
if (matchMedia('(pointer: coarse)').matches) { pad.hidden = false; $('hint').textContent = 'Drag to look. Tap the floor or a case to walk there.'; }
const padMove = e => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; knob.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; };
pad.addEventListener('pointerdown', e => { pid = e.pointerId; pad.setPointerCapture(pid); takeOver(); padMove(e); }); pad.addEventListener('pointermove', e => e.pointerId === pid && padMove(e));
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { pid = null; stick.x = stick.y = 0; knob.style.transform = ''; });
$('full').onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); p?.catch?.(() => say('Full screen is not available here')); };
if (!document.fullscreenEnabled) $('full').hidden = true;

// ---------- loop ----------
let dpr = Math.min(devicePixelRatio || 1, 2), slow = 0;
function size() { const w = canvasEl.parentElement.clientWidth || 1, h = canvasEl.parentElement.clientHeight || 1; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; baseFov = cam.aspect < .8 ? 74 : 62; if (!focus) cam.fov = baseFov; cam.updateProjectionMatrix(); if (grid) renderer.render(scene, cam); }
new ResizeObserver(size).observe(canvasEl.parentElement); size();
const turn = (a, b, k) => { let e = (b - a) % (2 * Math.PI); if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI; return a + e * k; };
let bob = 0;
function update(dt) {
  const f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) - stick.y, s = (keys.has('sr') ? 1 : 0) - (keys.has('sl') ? 1 : 0) + stick.x * .55;
  me.yaw += ((keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + stick.x * .55) * dt * 1.7;
  const L = Math.max(1, Math.hypot(f, s)); let moving = 0;
  if (f || s) { const v = 1.45 * dt / L, a = Math.sin(me.yaw), b = Math.cos(me.yaw); step((a * f + b * s) * v, (b * f - a * s) * v); moving = 1; }
  if (auto) {
    const t = auto.path[0];
    if (t) {
      const dx = t.x - me.x, dd = t.d - me.d, l = Math.hypot(dx, dd), last = auto.path.length === 1; auto.v = Math.min(auto.v + dt * 2.2, 1.35, last ? .25 + l * 1.7 : 9);
      const waits = S.door.open < .55 && Math.sign(me.d + 4.95) !== Math.sign(t.d + 4.95) && Math.abs(me.d + 4.95) < 1; // let the door open first
      if (!waits) { const m = Math.min(l, auto.v * dt); if (l > 1e-4) { me.x += dx / l * m; me.d += dd / l * m; } moving = 1; if (l < .03) auto.path.shift(); }
      const ends = last && auto.yaw !== undefined && l < 1.0; me.yaw = turn(me.yaw, ends ? auto.yaw : Math.atan2(dx, dd), 1 - Math.exp(-dt * (ends ? 3.2 : 2.6))); me.pitch += ((ends ? auto.pitch : -.04) - me.pitch) * (1 - Math.exp(-dt * 2.5));
    } else if (auto.yaw !== undefined) { me.yaw = turn(me.yaw, auto.yaw, 1 - Math.exp(-dt * 4)); me.pitch += (auto.pitch - me.pitch) * (1 - Math.exp(-dt * 4)); if (Math.abs(turn(0, auto.yaw - me.yaw, 1)) < .004) { const d = auto.done; sitAt = auto.eye; auto = null; d?.(); } }
    else auto = null;
  }
  { const near = auto ? auto.path.length < 2 && (!auto.path[0] || Math.hypot(auto.path[0].x - me.x, auto.path[0].d - me.d) < .7) : 0, want = auto ? near ? auto.eye : EYE : moving ? EYE : me.eye; if (auto && near) sitAt = auto.eye; me.eye += ((auto || moving ? want : sitAt) - me.eye) * (still ? 1 : 1 - Math.exp(-dt * 3)); if (moving && !auto) sitAt = EYE; } // sit down or stand up
  if (focus && !focus.held) lookAtCase(dt); else if (!focus && unzoom) { cam.fov += (baseFov - cam.fov) * (still ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(cam.fov - baseFov) < .05) { cam.fov = baseFov; unzoom = false; } cam.updateProjectionMatrix(); }
  if (touring && !auto && dwell > 0 && (dwell -= dt) <= 0) { if (++tourAt < places.length) tourNext(); else { stopTour(); say('Welcome to Hadaya. Walk around as you like.'); } }
  const near = Math.abs(me.d + 4.95) < 1.75 && Math.abs(me.x + .15) < 1.5; S.door.target = near ? 1 : 0;
  S.door.open += clamp(S.door.target - S.door.open, -dt * 1.1, dt * 1.1); const o = S.door.open; S.door.group.rotation.y = 1.62 * o * o * (3 - 2 * o);
  if (noteT > 0 && (noteT -= dt) <= 0) $('note').classList.remove('on');
  bob += moving * dt * 7.2; const y = me.eye + (still ? 0 : Math.sin(bob) * .008 * moving);
  cam.position.copy(V(me.x, y, me.d)); cam.rotation.set(me.pitch, -me.yaw, 0); overlay();
}
let last = 0;
function frame(t) {
  const raw = (t - last) / 1000; last = t; update(Math.min(.05, raw));
  renderer.render(scene, cam);
  if (raw > .03 && raw < .3) { if (++slow > 45 && dpr > .8) { dpr = Math.max(.8, dpr * .8); slow = 0; size(); } } else if (slow > 0) slow--; // stay smooth on slower devices
  requestAnimationFrame(frame);
}
const [bytes] = await Promise.all([light, texReady]);
applyLight(S.root, bytes); mergeStatic(S.root, S.door.group); buildGrid(); mark(places[0]);
$('load').hidden = true; document.body.classList.add('ready');
window.studio = { shop, me, S, go, places, update, pick, get auto() { return auto; }, render: () => renderer.render(scene, cam), info: renderer.info, grid: () => grid, nearest, pos };
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
