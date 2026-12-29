// Walking, looking, touring. The room itself is built in scene.js.
import * as THREE from 'three';
import { buildStudio, V } from './scene.js';
import { createStreet } from './street.js';
import { createLevels } from './levels.js';
import { createWalk, ground } from './walk.js';
import { applyLight, mergeStatic } from './light.js';
import { createNear } from './near.js';
import { createShop, SHOWCASES, spots } from './shop.js';
import { createSayings } from './screen.js';
import { STORY } from './sayings.js';
import { createBook } from './book.js';
import { createGlow } from './glow.js';
import { createHand } from './hand.js';
import { createDog } from './dog.js';
import { curve, gaze as along, ease, pace, near as wrap } from './stroll.js';

const $ = id => document.getElementById(id), canvasEl = $('view'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EYE = 1.6, R = .2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function fail(msg) { $('load').hidden = false; $('loadmsg').textContent = msg; $('bar').hidden = true; }

const manager = new THREE.LoadingManager();
manager.onProgress = (u, n, t) => { $('fill').style.width = Math.round(100 * n / t) + '%'; };
const loose = new THREE.TextureLoader(), loader = new THREE.TextureLoader(manager), texReady = new Promise(r => { manager.onLoad = r; });

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { fail('This browser cannot show 3D. Please open the page in a current version of Chrome, Safari, Edge or Firefox.'); throw e; }
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc3d2e4);
const cam = new THREE.PerspectiveCamera(65, 1, .05, 130); cam.rotation.order = 'YXZ';

const hand = createHand({ renderer, cam, still }), ball = hand.ball;
const draw = () => { renderer.render(scene, cam); hand.render(); };
const S = buildStudio({ loadTex: u => loader.load(u) });
scene.add(S.root); ball.put(scene, S.eight, V); const dog = createDog({ scene, renderer, cam, V, spot: S.cookie, mirror: S.mirror, still });
const light = fetch('light.json').then(r => r.ok ? r.json() : null).then(j => j && Uint8Array.from(atob(j.rgb), c => c.charCodeAt(0))).catch(() => null);
const street = Promise.all([light, texReady]).then(() => createStreet({ loadTex: (u, a, b) => loose.load(u, a, undefined, b), stone: S.stone })).then(g => { scene.add(g); S.ends.push(g); S.street = g; }).catch(e => console.warn('street', e));

let walk = null; const walking = createWalk({ renderer, loadTex: (u, a, b) => loose.load(u, a, undefined, b) }).catch(e => { console.warn('walk', e); return null; }); // the way round, down to the Cardo and back

// ---------- state ----------
let ready = false;
const me = { x: -2.5, d: -7.55, yaw: .76, pitch: .17, eye: EYE, lv: 0 };       // yaw 0 looks into the shop
let sitAt = EYE, unzoom = false, focus = null, baseFov = 62; // focus: the showcase being browsed, with the piece in view
let auto = null, touring = false, tourAt = 0, dwell = 0, dirty = true;
const keys = new Set(), stick = { x: 0, y: 0 };

// ---------- where one can walk: the studio and the street, and the Cardo below ----------
const maps = createLevels({ R, start: [-.7, -7.3] }), AREA = { x0: -66.8, d0: -20.4, c: .1, w: 1216, h: 368 };
const { nearest, pos } = maps, here = () => maps.L[me.lv];
function push(p) {
  const lv = p.lv || 0; for (let it = 0; it < 4; it++) for (const s of (lv === 0 && S.door.open < .55 ? [...maps.L[0].segs, S.door.solid] : maps.L[lv].segs)) {
    if (Math.min(s[0], s[2]) > p.x + R || Math.max(s[0], s[2]) < p.x - R || Math.min(s[1], s[3]) > p.d + R || Math.max(s[1], s[3]) < p.d - R) continue;
    const ax = s[0], ad = s[1], bx = s[2] - ax, bd = s[3] - ad, t = clamp(((p.x - ax) * bx + (p.d - ad) * bd) / (bx * bx + bd * bd), 0, 1);
    const dx = p.x - ax - bx * t, dd = p.d - ad - bd * t, L = Math.hypot(dx, dd);
    if (L < R && L > 1e-6) { p.x += dx / L * (R - L); p.d += dd / L * (R - L); }
  }
  return p;
}
function step(dx, dd) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dd) / .06)); for (let i = 0; i < n; i++) { const x = me.x, d = me.d; me.x += dx / n; me.d += dd / n; push(me); me.lv = maps.after(x, d, me.x, me.d, me.lv); } }
function route(x, d, lv = 0) {
  const out = maps.route(me, x, d, lv); let v = me.lv; const flat = out.every(p => p.lv === v), p = curve([{ x: me.x, d: me.d }, ...out], flat && out.length < 40 ? (x, d) => maps.quick(x, d, v) > .5 ? .5 : maps.roomAt(x, d, v) : (x, d) => Math.max(maps.quick(x, d, 0), 0) && Math.min(...[0, 1].map(l => maps.quick(x, d, l)).filter(q => q > .2), 1)).slice(1);
  let a = me; for (const q of p) { v = maps.after(a.x, a.d, q.x, q.d, v); q.lv = v; a = q; } return p;
}

// ---------- places ----------
const yawTo = (x, d, tx, td) => Math.atan2(tx - x, td - d);
const at = (name, x, d, tx, th, td, note, eye = EYE) => ({ name, x, d, yaw: yawTo(x, d, tx, td), pitch: Math.atan2(th - eye, Math.hypot(tx - x, td - d)), note, eye, goal: [tx, td] });
const places = [ // art: a click on the place opens it, like a click on the thing itself. zoom, stay: closer and longer in the guided tour
  at('HaYehudim St.', -2.5, -7.55, -.35, 2.15, -5.3, 'HaYehudim Street, the way in: number 91, with the hanging sign'),
  { ...at('Yeshiva Girls\u2019 Bench', -9.25, -4.05, -7.5, .5, -3.524, 'The Yeshiva Girls\u2019 Bench, created by Baruch Hadaya', 1.78), art: 'bench', zoom: 58, stay: 1 },
  at('Entrance', .1, -4.0, -.1, 1.45, 0, 'Lit cases on both sides, the seating room ahead'),
  { ...at('Gam Ze Yaavor', .55, -1.12, 1.4, 1.64, -1.12, 'Gam Ze Yaavor, this too shall pass: the story, framed on the wall', 1.62), art: 'story', zoom: 42, stay: 1 },
  at('Silver and cuffs', .35, -2.3, 1.42, 1.38, -2.2, 'Bangles, cuffs and fine chains'),
  at('Pendant wall', .55, .95, 1.86, 1.33, .95, 'Pendants, rings and earrings'),
  { ...at('First showcase', .72, 1.46, 1.841, 1.26, 1.55, 'Rings, bracelets and necklaces'), kase: 'W1' },
  { ...at('Second showcase', .72, .8, 1.841, 1.3, .8, 'Hearts, drops, rings and the map of Israel'), kase: 'W2' },
  at('Stone niche', .55, .35, -1.4, 1.25, .05, 'Rough stone wall behind glass'),
  at('Reading desk', .45, 1.75, 1.35, 1.0, -.1, 'Books and a chair by the pendant wall'),
  at('Seating', .95, 3.0, -.7, .95, 1.95, 'Two red armchairs and the glass table'),
  at('Zoola', .02, 3.42, 1.86, 1.27, 3.62, 'The Zoola, a cushioned nook with art above it'),
  at('Zoola window', 1.62, 3.42, 2.76, .54, 3.5, 'The Cardo, the street below Hadaya. Choose a red seat to sit down inside', .82),
  at('Mirror', .6, 3.3, .85, 1.2, 4.7, 'The mirror above the painted chest'),
  { ...at('Hadaya\u2019s Book', .95, 3.6, 1.24, .42, 4.5, 'Hadaya\u2019s Book, names and quotes, with the 8 Ball beside it', 1.4), art: 'book', zoom: 46, stay: 1 },
  at('Workshop counter', -.45, 3.95, -3.6, 1.25, 4.0, 'Look over the counter at the jewelers\u2019 benches'),
];
const INSIDE = places.length; // from here on: the walk out of the door, round by the square, down to the Cardo and back. floor: the height one stands at
const on = (name, lv, x, d, floor, tx, th, td, note, stay) => places.push({ ...at(name, x, d, tx, th - floor, td, note), lv, stay, far: 1 });
on('By the Hurva', 0, 15.1, -7.0, -.3, 11.3, 2.1, -15.5, 'The small square by the Hurva, a few steps to the right of the front door');
on('Over the Cardo', 0, 17.3, -4.75, -.37, 19.5, -1.2, 6, 'Under the arches: the Cardo runs below the street');
on('Weaving shop', 0, 30.6, -7.1, -.58, 34.6, .9, -10.6, 'Prayer shawls and the weaving shop, across from the arches');
on('Gate 4', 0, 45.4, -5.1, -.65, 48.6, -.2, -2.2, 'Gate 4, the stairs down to the Cardo');
on('Cardo caf\u00e9', 1, 49.3, 2.7, -3.29, 50.6, -1.5, 6.1, 'The caf\u00e9 at the foot of the stairs');
on('The Cardo', 1, 39.2, 2.6, -3.36, 20, -1.2, 5.6, 'The Cardo, the main street of Jerusalem in Roman and Byzantine times');
on('Cardo mural', 1, 38.2, 8.3, -3.3, 42.1, -.6, 11.2, 'A painting of the Cardo as it may have looked, full of life');
on('Hadaya from below', 1, 10.6, 4.4, -3.52, 4.9, -.9, 4.5, 'Hadaya\u2019s window, seen from the Cardo');
on('Under the studio', 1, .4, 5.6, -3.6, -4.4, -1.9, 5.3, 'The passage right under the studio, with an exhibition on Jerusalem');
on('Open Cardo', 1, -35.6, 7.7, -3.9, -47, -1.6, 6.2, 'The open part of the Cardo, with its columns');
on('Old arches', 1, -53.6, 7.6, -4, -59, -1.7, 11.4, 'Old arches and walls at the end of the Cardo');
on('Above the Cardo', 0, -50.5, -4.9, .56, -43, -2.6, 6.5, 'HaYehudim Street again, looking down on the columns');
on('Garden steps', 0, -31, -6.1, .66, -33.4, 1.6, -11.6, 'Steps to rest on, on the way back to Hadaya');
const nav = $('places');
places.forEach((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.id = 'place-' + i; b.textContent = p.name; b.onclick = () => { stopTour(); go(p); }; nav.append(b); if (i === INSIDE) b.before(Object.assign(document.createElement('i'), { ariaHidden: 'true' })); });
const buttons = [...nav.querySelectorAll('button')];
function mark(p) { buttons.forEach((b, i) => { const on = places[i] === p; b.toggleAttribute('aria-current', on); if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: b.offsetLeft - nav.clientWidth / 2 + b.clientWidth / 2, behavior: still ? 'auto' : 'smooth' }); }); }
let noteT = 0; function say(t, d = 4.5) { $('note').textContent = t; $('note').classList.toggle('on', !!t); noteT = d; }

// The front door stays shut. It opens only for a walk that goes through it (a click on the door, a place, the tour),
// swings away from the visitor, and shuts behind them.
const side = (d, x = 0, lv = 0) => !lv && d > S.door.d && x > -5.4 && x < 5.5 ? 1 : -1, CLEAR = .95;
function doorstep(p) {
  const off = p.d - S.door.d, here = side(me.d, me.x, me.lv); if (p.lv || Math.abs(p.x - S.door.at[0]) > 1) return p;
  if (Math.abs(off) < .25) return { ...p, d: S.door.d + here * .25 };
  return side(p.d, p.x) !== here && Math.abs(off) < CLEAR ? { ...p, d: S.door.d + side(p.d) * CLEAR } : p;
}
function throughDoor() { const s = -side(me.d, me.x, me.lv); go({ x: S.door.at[0], d: S.door.d + s * 1.05, yaw: s > 0 ? 0 : Math.PI, pitch: -.04 }); }
function moveDoor(dt) {
  const dr = S.door, off = me.d - dr.d, ahead = !!auto && auto.path.some(q => side(q.d, q.x, q.lv) !== side(me.d, me.x, me.lv));
  if (ahead && dr.open < .02) dr.way = -side(me.d, me.x, me.lv);
  const leaving = !!auto && auto.path.length > 0 && dr.open > 0 && side(me.d, me.x, me.lv) === dr.way && Math.abs(off) < CLEAR - .1 && Math.abs(me.x - dr.at[0]) < 1.2;
  dr.target = ahead && Math.hypot(off, me.x - dr.at[0]) < 2.2 || leaving ? 1 : 0;
  dr.open += clamp(dr.target - dr.open, -dt * 1.1, dt * 1.1); const o = dr.open; dr.group.rotation.y = dr.way * 1.62 * o * o * (3 - 2 * o);
}

const rise = () => ground(me.x, me.d, me.lv); // the street climbs towards the square, and stairs go down to the Cardo
const SIGHTS = [...S.cases, ...S.arts].map(c => [c.at[0], c.at[2], c.n[0], c.n[1]]);
function go(p) {
  if (p.art && !touring) return viewArt(S.arts.find(a => a.id === p.art), p.name);
  if (!p.ball) putBack(); bye();
  if (seat) return standUp(() => go(p));
  p = doorstep(p);
  closeArt(); shop.close(); if (p.kase && !touring) { const d = p.done; p = { ...p, done: () => { d?.(); shop.open(p.kase); } }; }
  $('hint').classList.add('off'); mark(places.find(q => q.name === p.name) || null); if (p.note) say(p.note);
  if (still) { me.x = p.x; me.d = p.d; me.lv = p.lv || 0; me.eye = p.eye || EYE; push(me); me.yaw = p.yaw ?? me.yaw; me.pitch = p.pitch ?? me.pitch; auto = null; sitAt = me.eye; if (p.done) p.done(); return; }
  sitAt = EYE; let path = route(p.x, p.d, p.lv), all = [{ x: me.x, d: me.d }, ...path]; let left = 0; for (let i = 1; i < all.length; i++) left += Math.hypot(all[i].x - all[i - 1].x, all[i].d - all[i - 1].d);
  if (left > 34 && !touring && !p.near) return leap(p, all); // far away: a short fade, and the last steps on foot
  const look = path.length && !(p.back && p.yaw !== undefined) ? along(all, { walls: path.some(q => q.lv) || me.lv ? [...maps.L[0].view.filter(() => path.some(q => !q.lv)), ...maps.L[1].view] : maps.L[0].view, sights: SIGHTS, from: me.yaw, end: p.yaw, goal: p.goal }) : null; // stepping back keeps the eyes ahead
  auto = { path, look, left, yaw: p.yaw, pitch: p.pitch ?? -.04, eye: p.eye || EYE, v: 0, spin: 0, done: p.done };
}
let leaping = 0;
function leap(p, all) {
  let k = all.length - 1; for (let l = 0; k > 1 && l < 6.5; k--) l += Math.hypot(all[k].x - all[k - 1].x, all[k].d - all[k - 1].d);
  const me0 = ++leaping, to = all[k], ahead = all[Math.min(all.length - 1, k + 8)], veil = $('veil'); auto = null; veil.classList.add('on'); const t0 = performance.now();
  setTimeout(function wait() {
    if (me0 !== leaping) return; if (!moved) { Object.assign(me, { x: to.x, d: to.d, lv: to.lv || 0, eye: EYE, yaw: yawTo(to.x, to.d, ahead.x, ahead.d), pitch: -.04 }); moved = true; }
    if (walk && !walk.ready(me.x, me.d, me.lv) && performance.now() - t0 < 9000) return void setTimeout(wait, 80);
    veil.classList.remove('on'); go({ ...p, near: 1 });
  }, 380); let moved = false;
}
let tourEnd = INSIDE; // the tour of the studio, or the walk round the Cardo
function tourNext() { const p = places[tourAt]; go({ ...p, done: () => { dwell = (still ? 5 : 3.2) + (p.stay ? 2 : 0); } }); mark(p); }
function startTour(round) { touring = true; tourAt = round ? INSIDE : 0; tourEnd = round ? places.length : INSIDE; $(round ? 'round' : 'tour').textContent = round ? 'Stop walk' : 'Stop tour'; tourNext(); }
function stopTour() { touring = false; dwell = 0; $('tour').textContent = 'Guided tour'; $('round').textContent = 'Cardo walk'; }
$('tour').onclick = () => { if (touring) { stopTour(); auto = null; } else startTour(); };
$('round').onclick = () => { const was = touring && tourEnd > INSIDE; if (touring) { stopTour(); auto = null; } if (!was) startTour(true); };

// ---------- input ----------
const photoBox = $('art');
const KEY = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', ArrowRight: 'r', KeyA: 'sl', KeyD: 'sr' };
const takeOver = () => { auto = null; bye(); closeArt(); shop.close(); if (touring) stopTour(); mark(null); $('hint').classList.add('off'); };
addEventListener('keydown', e => { if (!photoBox.hidden || book.isOpen) return; const k = KEY[e.code]; if (!k || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Escape') return; if (e.target.closest && e.target.closest('#shop,#sayings,#screen')) return; if (e.target.closest && e.target.closest('nav') && /Arrow(Left|Right)/.test(e.code)) return; keys.add(k); takeOver(); e.preventDefault(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { if (book.isOpen) book.close(); else if (sayings.isOpen) sayings.closeList(); else if (sayings.item) sayings.stop(); else if (seat) standUp(); else if (ball.on) putBack(); else if (!$('pup').hidden) bye(); else closeArt(); } });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys.delete(k); }); addEventListener('blur', () => keys.clear());
let drag = null;
canvasEl.addEventListener('pointerdown', e => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, ball: ball.hit(e) }; try { canvasEl.setPointerCapture(e.pointerId); } catch {} });
canvasEl.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') { mouse = { clientX: e.clientX, clientY: e.clientY }; hover(); } return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  if (drag.ball) { ball.pull(dx, dy); if (drag.moved > 160) { drag.moved = 7; ball.shake(); } return; } // shaken by hand
  if (drag.moved > 6) { if (auto || touring) takeOver(); if (focus) focus.held = true; framing = false; if (seat) seat.look = null; $('hint').classList.add('off'); const k = cam.fov * Math.PI / 180 / innerHeight; me.yaw -= dx * k; me.pitch = clamp(me.pitch + dy * k, -1.2, 1.2); }
});
const up = e => { if (!drag || e.pointerId !== drag.id) return; const tap = drag.moved <= 6 && e.type === 'pointerup', onBall = drag.ball; drag = null; if (tap) onBall ? ball.shake() : click(e); };
canvasEl.addEventListener('pointerup', up); canvasEl.addEventListener('pointercancel', up);
canvasEl.addEventListener('pointerleave', () => { mouse = null; hover(); });
canvasEl.addEventListener('wheel', e => { e.preventDefault(); if (focus) focus.held = true; cam.fov = clamp(cam.fov + e.deltaY * .03, focus ? 14 : 32, 78); cam.updateProjectionMatrix(); }, { passive: false });

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
function pick(e) {
  const r = canvasEl.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ptr, cam);
  const o = ray.ray.origin, d = ray.ray.direction; let best = null, bt = 1e9; if (me.lv) return onFloor(o, d);
  const arch = (S.nook.x - o.x) / d.x, passes = arch <= 0 || underArch(o.y + d.y * arch, -(o.z + d.z * arch)); // the wall around the Zoola
  const seatHit = () => { let b = null, B = 1e9; if (passes && (seat || Math.hypot(me.x - NOOK.at[0], me.d - NOOK.at[2]) < 6 && sees(o, V(...NOOK.at), 1))) for (const s of S.seats) if (s !== seat?.s) { const q = ray.intersectObject(s.body, true)[0]; if (q && q.distance < B) { B = q.distance; b = { seat: s }; } } return b; };
  if (seat && !passes) return seatHit();
  for (const c of [...S.cases, ...S.arts]) { // jewellery cases and the captioned art
    if (c.flat) { const t = onBench(c, o, d); if (t > 0 && t < bt && t < 6 && sees(o, V(...c.at), t)) { best = { art: c }; bt = t; } continue; }
    const n = new THREE.Vector3(c.n[0], 0, -c.n[1]), p = V(...c.at), dn = d.dot(n); if (dn >= -.05) continue; const t = p.clone().sub(o).dot(n) / dn; if (t <= 0 || t > bt || (c.from && t > 5)) continue;
    const h = o.clone().addScaledVector(d, t).sub(p); if (Math.abs(h.y) < c.hh / 2 && Math.hypot(h.x, h.z) < c.w / 2 + .02 && sees(o, p, t)) { best = c.from ? { art: c } : { kase: c, uv: caseUV(c, h) }; bt = t; }
  }
  for (const a of S.photos) { // framed photographs that open larger
    const n = new THREE.Vector3(a.n[0], 0, -a.n[1]), p = V(...a.at), dn = d.dot(n); if (dn >= -.05) continue; const t = p.clone().sub(o).dot(n) / dn; if (t <= 0 || t > bt) continue;
    const h = o.clone().addScaledVector(d, t).sub(p); if (Math.abs(h.y) < a.hh / 2 && Math.hypot(h.x, h.z) < a.w / 2 && sees(o, p, t)) { best = { photo: a }; bt = t; }
  }
  if (!ball.on) { const t = dog.hit(ray.ray); if (t > 0 && t < bt && sees(o, V(S.cookie.x, .1, S.cookie.d), t)) { best = { cookie: 1 }; bt = t; } }
  if (!seat && !ball.on) { const p = V(...S.eight.at), t = p.clone().sub(o).dot(d), r = S.eight.s / 2 + Math.min(.05, t * .012); if (t > 0 && t < bt && t < 5 && ray.ray.distanceSqToPoint(p) < r * r && sees(o, p, t)) { best = { eight: 1 }; bt = t; } }
  { const t = (-S.door.d - o.z) / d.z, x = o.x + d.x * t, y = o.y + d.y * t; if (t > 0 && t < bt && t < 5 && S.door.open < .3 && Math.abs(x - S.door.at[0]) < S.door.w / 2 && y > 0 && y < S.door.h) { best = { door: 1 }; bt = t; } }
  { const t = (NOOK.at[0] - o.x) / d.x, y = o.y + d.y * t, dd = -(o.z + d.z * t); if (me.x < 1.3 && t > 0 && t < bt && t < 6 && Math.abs(dd - NOOK.at[2]) < NOOK.w / 2 && y > .1 && y < 1.15 && sees(o, V(...NOOK.at), t)) { best = { nook: 1 }; bt = t; } }
  if (!best || best.nook) { const s = seatHit(); if (s) return s; }
  return onFloor(o, d, bt) || best;
}
function onFloor(o, d, bt = 1e9) {
  if (d.y < -.01) { let t = (rise() - o.y) / d.y; for (let i = 0; i < 6; i++) { const g = ground(o.x + d.x * t, -(o.z + d.z * t), me.lv); t += ((g - o.y) / d.y - t) * .8; } const x = o.x + d.x * t, dd = -(o.z + d.z * t); if (t > 0 && t < bt && t < 18 && open(o, x, dd)) return { floor: { x, d: dd } }; }
  return null;
}
function onBench(c, o, d) { // its round top, or the sign above it
  const f = c.flat, s = c.sign, t = (f.h - o.y) / d.y, x = o.x + d.x * t, dd = -(o.z + d.z * t); if (t > 0 && x < s.at[0] && Math.hypot(x - f.x, dd - c.at[2]) < f.r) return t;
  const q = (s.at[0] - o.x) / d.x; return q > 0 && Math.abs(o.y + d.y * q - s.at[1]) < s.hh / 2 && Math.abs(-(o.z + d.z * q) - s.at[2]) < s.w / 2 ? q : -1;
}
const underArch = (y, d) => { const n = S.nook, q = (d - n.d) / (n.w / 2); return Math.abs(q) < 1 && y < n.h1 - n.r + n.r * Math.sqrt(1 - q * q); };
const crossing = (o, bx, bd) => here().segs.reduce((m, s) => { if (seat && s.nook) return m; const ax = o.x, ad = -o.z, rx = bx - ax, rd = bd - ad, sx = s[2] - s[0], sd = s[3] - s[1], q = rx * sd - rd * sx; if (Math.abs(q) < 1e-9) return m; const u = ((s[0] - ax) * sd - (s[1] - ad) * sx) / q, v = ((s[0] - ax) * rd - (s[1] - ad) * rx) / q; return u > .01 && v >= 0 && v <= 1 ? Math.min(m, u) : m; }, 9);
const open = (o, x, d) => crossing(o, x, d) > .99; // nothing solid between the visitor and that bit of floor
function sees(o, p, t) { const ax = o.x, ad = -o.z, bx = p.x, bd = -p.z; if (seat && bx < S.nook.x) { const k = (S.nook.x - ax) / (bx - ax); if (!underArch(o.y + (p.y - o.y) * k, ad + (bd - ad) * k)) return false; } for (const s of here().view) { if (s.low && p.y > .6 || seat && s.nook) continue; const rx = bx - ax, rd = bd - ad, sx = s[2] - s[0], sd = s[3] - s[1], q = rx * sd - rd * sx; if (Math.abs(q) < 1e-9) continue; const u = ((s[0] - ax) * sd - (s[1] - ad) * sx) / q, v = ((s[0] - ax) * rd - (s[1] - ad) * rx) / q; if (u > .02 && u < .93 && v > 0 && v < 1) return Math.hypot(rx, rd) * (1 - u) < .75; } return true; }
// where a point (relative to the case centre) falls in the case picture, and back
const caseUV = (c, h) => [.5 + (h.x * -c.n[1] + h.z * -c.n[0]) / c.w, .5 - h.y / c.hh];
const casePoint = (c, [u, v]) => new THREE.Vector3((u - .5) * c.w * -c.n[1], (.5 - v) * c.hh, (u - .5) * c.w * -c.n[0]).add(V(...c.at));
const toStage = (p, m = 1.05) => { const q = p.project(cam); return q.z > 1 || Math.abs(q.x) > m || Math.abs(q.y) > m ? null : [(q.x + 1) / 2 * canvasEl.clientWidth, (1 - q.y) / 2 * canvasEl.clientHeight]; };
const shop = createShop({
  onOpen: id => { stopTour(); auto = null; focus = { kase: S.cases.find(c => c.id === id), item: null, held: false }; $('note').classList.remove('on'); $('hint').classList.add('off'); },
  onPick: p => { if (focus) { focus.item = p; focus.held = false; } },
  onClose: () => { focus = null; unzoom = true; },
});
$('tag').addEventListener('visit', e => { stopTour(); go(places.find(p => p.kase === e.detail)); });
// ---------- the carvings and the painting: a small magnifier on each, a close view with a caption ----------
const badges = S.arts.map(a => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'badge'; b.id = 'see-' + a.id; b.hidden = true; b.setAttribute('aria-label', `Look closer: ${a.title}${a.by && ' ' + a.by}`);
  b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6M10 7v6M7 10h6"/></svg>';
  b.onclick = () => viewArt(a); $('stage').insertBefore(b, $('cap')); return { a, b };
});
// two more, that take the visitor somewhere: through the front door, and into the window seat
const NOOK = { at: [1.84, .72, 3.62], w: 1.5 }, sit = () => go(places.find(p => p.name === 'Zoola window'));
const chair = '<path d="M6 11V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M4 11h2v4h12v-4h2v7H4zM6 18v2M18 18v2"/>';
const ways = [...S.seats.map(s => ['seat-' + s.id, `Sit on the ${s.id} seat`, () => sitDown(s), chair]), ['door', 'Open the door', throughDoor, '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18M14 12v1"/>'], ['eight', 'Take the 8 Ball', () => grab(), '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9.8" r="2"/><circle cx="12" cy="14.2" r="2.4"/>'], ['cookie', 'Meet Cookie', () => meet(), '<ellipse cx="12" cy="16" rx="4.6" ry="3.8"/><circle cx="5" cy="10.5" r="1.6"/><circle cx="9.4" cy="6.4" r="1.6"/><circle cx="14.6" cy="6.4" r="1.6"/><circle cx="19" cy="10.5" r="1.6"/>'], ['zoola', 'Sit in the Zoola window', sit, '<path d="M5 12h13M12 5l7 7-7 7"/>']].map(([id, label, act, icon]) => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'badge'; b.id = 'to-' + id; b.hidden = true; b.title = label; b.setAttribute('aria-label', label);
  b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>`;
  b.onclick = () => { if (touring) stopTour(); act(); if (id !== 'eight') canvasEl.focus({ preventScroll: true }); }; $('stage').insertBefore(b, $('cap')); return { id, b };
});
const ABOVE = [S.cookie.x - .13, .01, S.cookie.d - .4]; // his button is on the floor before his paws
const OVER = [S.eight.at[0], S.eight.at[1] + .19, S.eight.at[2]];
function showWays() {
  const free = !focus && !touring && !auto && !seat;
  for (const { id, b } of ways) {
    const place = S.seats.find(s => id === 'seat-' + s.id), at = id === 'eight' ? OVER : id === 'cookie' ? ABOVE : id === 'door' ? S.door.at : place ? place.at : NOOK.at, l = Math.hypot(me.x - at[0], me.d - at[2]); let q = null;
    if (free && (id === 'cookie' ? dog.here && l < 3.4 && sees(cam.position, V(...at), l) : id === 'eight' ? !ball.away && l < 3.4 && sees(cam.position, V(...at), l) : id === 'door' ? l < 3.6 && Math.abs(me.d - S.door.d) > .15 : place ? me.x >= 1.3 && l < 1.6 : me.x < 1.3 && l < 5 && sees(cam.position, V(...at), l))) q = toStage(V(...at));
    b.hidden = !q; if (q) b.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-50%)`;
  }
}
// Everything clickable has a light in it. The buttons beside an object light it up too
const glow = createGlow({ scene, S, still, dog }); let hot = null, over = null;
const lights = (b, of) => { for (const t of ['pointerenter', 'focus']) b.addEventListener(t, e => { if (e.pointerType !== 'touch') over = of(); }); for (const t of ['pointerleave', 'blur', 'click']) b.addEventListener(t, () => { over = null; }); };
badges.forEach(({ a, b }) => lights(b, () => a)); ways.forEach(({ id, b }) => lights(b, () => id === 'door' || id === 'eight' || id === 'cookie' ? id : S.seats.find(s => id === 'seat-' + s.id) || 'nook')); lights($('tag'), () => S.cases.find(c => c.id === tagged));
let tagged = null;
// ---------- sitting in the Zoola: under the arch and onto a seat, with the studio on one side and the window on the other ----------
let seat = null; // { s: the seat, or null while getting up, t: 0 to 1 on the way, from, to, look: where the eyes turn, view }
const FRONT = places.find(p => p.name === 'Zoola window'), SIT = .74;
const gaze = (s, view) => { const [x, h, d] = s[view]; return { yaw: yawTo(s.x, s.d, x, d), pitch: Math.atan2(h - SIT, Math.hypot(x - s.x, d - s.d)) }; };
function slide(s, to, then) {
  if (!seat) sitView = 'studio'; const look = s && gaze(s, sitView);
  seat = { s, t: still ? 1 : 0, from: { x: me.x, d: me.d, eye: me.eye }, to, look, then }; auto = null; $('hint').classList.add('off'); seatBar();
}
let sitView = 'studio';
function seatBar() { const on = !!seat?.s, near = !seat && !auto && !touring && !focus && Math.hypot(me.x - FRONT.x, me.d - FRONT.d) < .35; $('sit').hidden = !on && !near; $('sitview').hidden = !on; $('sitview').textContent = sitView === 'studio' ? 'Window view' : 'Studio view'; }
function sitDown(s) {
  if (touring) stopTour(); const down = () => { $('note').classList.remove('on'); slide(s, { x: s.x, d: s.d, eye: SIT }); };
  if (seat || Math.hypot(me.x - FRONT.x, me.d - FRONT.d) < .3 && !auto) return down();
  go({ ...FRONT, note: '', yaw: yawTo(FRONT.x, FRONT.d, s.at[0], s.at[2]), pitch: -.3, done: down });
}
function standUp(then) {
  if (!seat) return then?.(); if (!seat.s) { if (then) seat.then = then; return; } const had = $('sit').contains(document.activeElement);
  slide(null, { x: FRONT.x, d: FRONT.d, eye: FRONT.eye }, then); if (had) canvasEl.focus({ preventScroll: true });
}
function moveSeat(dt) {
  const q = seat; q.t = Math.min(1, q.t + dt / 1.5); const e = q.t * q.t * (3 - 2 * q.t), side = q.s ? e * e : 1 - (1 - e) ** 2; // through the middle of the arch, then to the side, and back the same way
  me.x = q.from.x + (q.to.x - q.from.x) * e; me.d = q.from.d + (q.to.d - q.from.d) * side; me.eye = sitAt = q.from.eye + (q.to.eye - q.from.eye) * e;
  if (q.look) { const k = still ? 1 : 1 - Math.exp(-dt * 3.2); me.yaw = turn(me.yaw, q.look.yaw, k); me.pitch += (q.look.pitch - me.pitch) * k; }
  if (!q.s && q.t >= 1) { seat = null; sitAt = EYE; if (still) me.eye = EYE; q.then?.(); }
}
$('sitview').onclick = () => { if (!seat?.s) return; sitView = sitView === 'studio' ? 'window' : 'studio'; seat.look = gaze(seat.s, sitView); seatBar(); };
// back out into the studio, stepping backwards, with the Zoola still in view
$('situp').onclick = () => { stopTour(); go({ ...places.find(p => p.name === 'Zoola'), back: 1 }); canvasEl.focus({ preventScroll: true }); };
// what a click cannot reach from where the visitor is
const outOfReach = t => me.lv ? true : t === 'cookie' ? !dog.here : t === 'eight' ? ball.away : S.seats.includes(t) ? t === seat?.s || seat?.s === null || !seat && Math.hypot(me.x - t.at[0], me.d - t.at[2]) > 3.2 : t === 'nook' && me.x >= 1.3;
function viewArt(a, name = '') {
  if (a.sayings && !still) sayings.prepare();
  if (touring) stopTour(); const q = pos(nearest(...a.from));
  go({ ...at(name, q.x, q.d, a.at[0], a.at[1], a.at[2], '', a.eye || EYE), done: () => { linger = a.sayings && !still ? 0 : Infinity; focus = { kase: a, art: a, item: null, held: false }; $('note').classList.remove('on'); $('captitle').textContent = a.title; $('capby').textContent = a.by; $('capby').hidden = !a.by; $('capsay').hidden = !a.sayings; storyButtons(); $('cap').hidden = false; $('capclose').focus({ preventScroll: true }); hover(); if (a.book) flipBooks(); } });
}
// the painting doubles as the screen for the Smart Sayings
const LINGER = 4; let linger = 0; // seconds at the painting before the memorial video starts by itself
const sayings = createSayings({
  onList: on => { if (!focus?.art) return; focus.held = false; $('cap').hidden = on; if (!on) $('capsay').focus({ preventScroll: true }); },
  onItem: on => { linger = Infinity; $('capclose').textContent = on ? `Back to the ${focus?.art?.story ? 'story' : 'painting'}` : 'Close'; hush(); storyButtons(); if (focus) focus.held = false; },
});
$('capsay').onclick = sayings.open;
// the framed story: its video, a recording of Baruch Hadaya, and its page on the store's website
let voice = null; const hush = () => { voice?.pause(); };
function storyButtons() {
  const story = !!focus?.art?.story && !sayings.item, reads = !!focus?.art?.book;
  // playing here is a button and never a link: some hosts open a link's page even when the click is handled
  const here = reads || sayings.canPlay(STORY); $('capplay').hidden = !(story || reads) || !here; $('capwatch').hidden = !story || here; $('caplink').hidden = !story && !reads; $('caphear').hidden = !story; $('cap').classList.toggle('many', story || reads);
  $('capplay').textContent = reads ? 'Open the book' : 'Play the story'; $('capflip').hidden = !reads; if (reads) bookName();
  $('caplink').textContent = reads ? 'Get the iPhone app' : 'Read about it'; $('caplink').href = reads ? BOOK.app : STORY.page;
}
// Hadaya's Book: it comes out of the rack and opens over the studio
const BOOK = { app: 'https://apps.apple.com/us/app/hadayas-book/id6846454837' };
const ballBar = () => { $('eight').hidden = false; $('ballshake').textContent = 'Shake the ball'; $('ballsaid').textContent = ''; $('ballshake').focus({ preventScroll: true }); };
// taken from the chest beside the books: it comes up right where the visitor stands
function grab() { if (touring) stopTour(); auto = null; bye(); keys.clear(); closeArt(); shop.close(); cam.updateMatrixWorld(); hot = over = null; ball.show(); book.load(); ballBar(); say('Shake the 8 Ball for a quote from Hadaya\u2019s Book'); }
let rising = false; // the 8 Ball was chosen in the book: the book goes home first, then the visitor steps back into the room with the ball
const book = createBook({ still, hand, onQuote: q => ball.give(q),
  onBall: () => { const b = $('book'); rising = true; ball.show([b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2]); book.close(); },
  onClose: () => { mouse = null; if (rising) { rising = false; ballBar(); return go({ ...at('', .62, 3.0, .25, 1.45, -1.5, 'Shake the 8 Ball for a quote from Hadaya\u2019s Book'), ball: 1, back: 1 }); } if (focus?.art) $('capplay').focus({ preventScroll: true }); } });
ball.floor = () => $('eight').hidden ? 90 : $('eight').offsetHeight + 28; ball.draw = () => { $('ballshake').setAttribute('aria-disabled', 'true'); $('ballsaid').textContent = ''; $('note').classList.remove('on'); book.draw(); };
const rested = () => { $('ballshake').removeAttribute('aria-disabled'); $('ballshake').textContent = 'Shake again'; };
ball.onQuote = q => { rested(); $('ballsaid').textContent = [q.he, q.en, ...q.source].filter(Boolean).join('. '); $('note').classList.remove('on'); }; ball.onEmpty = () => { rested(); say('No quote came out. Shake it once more.'); };
function putBack() { if (!ball.on || rising) return; const had = $('eight').contains(document.activeElement); ball.hide(); $('eight').hidden = true; $('ballshake').removeAttribute('aria-disabled'); if (had) canvasEl.focus({ preventScroll: true }); }
$('ballshake').onclick = () => ball.shake(); $('ballback').onclick = putBack;
const bookName = () => { $('capby').textContent = S.books.front ? 'Quotes, the red book' : 'Names, the black book'; $('capby').hidden = false; };
// the two books change places
let flip = -1; const flipBooks = () => { if (flip < 0) flip = still ? 1 : 0; };
function moveBooks(dt) { if (flip < 0) return; flip = Math.min(1, flip + dt / 1.5); S.books.pose(flip); if (flip < 1) return; flip = -1; S.books.front = 1 - S.books.front; S.books.pose(0); if (focus?.art?.book) bookName(); }
$('capflip').onclick = flipBooks;
const openBook = () => { keys.clear(); const f = flip >= .3 ? 1 - S.books.front : S.books.front; book.open(S.books.list[f]); };
$('capwatch').onclick = hush; $('capplay').onclick = () => { hush(); if (focus?.art?.book) return openBook(); sayings.pick(STORY); };
$('caphear').onclick = () => {
  if (!voice) { voice = new Audio(STORY.sound); const show = () => { $('caphear').textContent = voice.paused ? 'Hear Baruch, 2001' : 'Stop the recording'; }; for (const t of ['play', 'pause', 'ended']) voice.addEventListener(t, show); }
  if (voice.paused) { voice.currentTime = 0; voice.play().catch(() => say('The recording could not be played here')); } else hush();
};
// Cookie: the visitor comes over and bends down to him, and his box from the Team Hadaya page opens
function meet() {
  if (touring) stopTour(); const c = S.cookie, l = Math.hypot(me.x - c.x, me.d - c.d), stay = !seat && l > .75 && l < 1.5 && me.d < c.d && sees(cam.position, V(c.x, .1, c.d), l), q = stay ? me : pos(nearest(1.0, 3.1));
  go({ ...at('', q.x, q.d, c.x, .1, c.d, '', 1.2), done: () => { framing = true; $('note').classList.remove('on'); $('pup').hidden = false; $('pupclose').focus({ preventScroll: true }); hover(); } });
}
// he fills the part of the view that his box leaves free: above it, or beside it on a phone held sideways
let framing = false;
function lookAtCookie(dt) {
  const c = S.cookie, W = canvasEl.clientWidth, H = canvasEl.clientHeight, b = $('pup'), beside = innerHeight <= 480, l = beside ? b.offsetLeft + b.offsetWidth : 0, w = W - l, h = beside ? H : b.offsetTop, dx = c.x - me.x, dd = c.d - me.d, flat = Math.hypot(dx, dd), D = Math.hypot(flat, me.eye - .1);
  const f = clamp(Math.max(.62 * H / h, .56 * H / w) / D, .3, 1.3), z = Math.min(f / 2, Math.tan(baseFov * Math.PI / 360)), k = still ? 1 : 1 - Math.exp(-dt * 4), pitch = Math.atan2(.1 - me.eye, flat) + Math.atan((h / 2 / H * 2 - 1) * z), yaw = Math.atan2(dx, dd) - Math.atan((l + w / 2 - W / 2) / (H / 2) * z / Math.cos(pitch));
  me.yaw = turn(me.yaw, yaw, k); me.pitch += (pitch - me.pitch) * k; cam.fov += (Math.atan(z) * 360 / Math.PI - cam.fov) * k; cam.updateProjectionMatrix();
}
function bye() { if ($('pup').hidden) return; framing = false; unzoom = true; const had = $('pup').contains(document.activeElement); $('pup').hidden = true; sitAt = EYE; if (had) canvasEl.focus({ preventScroll: true }); }
$('pupclose').onclick = bye;
function closeArt() { if (!focus?.art) return; hush(); book.close(); const had = $('cap').contains(document.activeElement) || $('sayings').contains(document.activeElement); sitAt = EYE; focus = null; sayings.stop(); sayings.closeList(); unzoom = true; $('cap').hidden = true; if (had) canvasEl.focus({ preventScroll: true }); hover(); }
$('capclose').onclick = () => sayings.item ? sayings.stop() : closeArt();
function showBadges() {
  for (const { a, b } of badges) {
    const dx = me.x - a.at[0], dd = me.d - a.at[2], l = Math.hypot(dx, dd); let q = null;
    if (!focus && !touring && !auto && !(seat?.t < 1) && l < 3.4 && !me.lv && side(me.d, me.x, me.lv) === side(a.at[2], a.at[0]) && (dx * a.n[0] + dd * a.n[1]) / l > .16 && sees(cam.position, V(...a.at), l)) q = toStage(casePoint(a, [.5, 1.14]));
    b.hidden = !q; if (q) b.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,-50%)`;
  }
}

// ---------- a quiet arrow on the floor under the pointer, showing that you can walk there ----------
let mouse = null, spot = null, flash = 0, tick = 0;
const arrow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), path = () => { g.beginPath(); [[128, 28], [226, 142], [156, 122], [156, 226], [100, 226], [100, 122], [30, 142]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); };
  g.lineJoin = 'round'; path(); g.strokeStyle = 'rgba(44,34,27,.42)'; g.lineWidth = 27; g.stroke(); path(); g.fillStyle = 'rgba(255,250,240,.24)'; g.fill(); g.strokeStyle = '#fffaf0'; g.lineWidth = 14; g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.rotation.order = 'YXZ'; m.visible = false; scene.add(m); return m;
})();
function aim(f) { const dx = f.x - me.x, dd = f.d - me.d, k = clamp(.2 + .07 * Math.hypot(dx, dd), .28, .7); arrow.position.copy(V(f.x, ground(f.x, f.d, me.lv) + (me.lv || f.d < -4.95 || f.x < -6.5 || f.x > 5.5 ? -.028 : .012), f.d)); arrow.rotation.set(-Math.PI / 2, -Math.atan2(dx, dd), 0); arrow.scale.set(k, k * 1.75, 1); } // drawn long, because it is seen at a slant
const walkable = f => { const p = pos(nearest(f.x, f.d, me.lv)); return Math.hypot(p.x - f.x, p.d - f.d) < .22; };
function glowArrow(dt) {
  if (mouse && !drag && !auto && ++tick % 8 === 0) hover();           // the view can move under a resting pointer
  flash = Math.max(0, flash - dt / 1.1); const on = spot && $('pup').hidden && !auto && !drag && !focus && !touring, want = Math.max(on ? .85 : 0, Math.min(1, flash * 1.6)), m = arrow.material;
  m.opacity = still ? want : m.opacity + (want - m.opacity) * (1 - Math.exp(-dt * (want > m.opacity ? 11 : 8))); arrow.visible = m.opacity > .01;
}
let twist = 0; // 0: the framed story hangs upright, 1: it lies on its side and is the video's screen
const eased = () => twist * twist * (3 - 2 * twist);
function turnStory(dt) {
  const want = focus?.art?.story && sayings.item ? 1 : 0; if (twist === want) return;
  twist = still ? want : clamp(twist + Math.sign(want - twist) * dt / .9, 0, 1); S.story.rotation.x = S.storyShadow.rotation.x = eased() * Math.PI / 2;
  S.storyDark.opacity = Math.min(1, eased() * 1.5); S.story.children[2].visible = twist > 0;
}
function lookAtCase(dt) { // ease towards the case, or closer to the chosen piece
  // the story fills the part of the view above its caption, whatever the caption's height
  const above = (focus.art?.story || focus.art?.book) && !sayings.item, low = above ? Math.min(.6, ($('cap').offsetHeight + 24) / canvasEl.clientHeight) : 0, high = above ? Math.max(focus.art.hh * 1.1 / (1 - low), focus.art.w * 1.12 / cam.aspect) : 0;
  const all = focus.item ? spots(focus.item) : [[0, 0]], us = all.map(q => q[0]), vs = all.map(q => q[1]), mid = a => (Math.min(...a) + Math.max(...a)) / 2, ext = a => Math.max(...a) - Math.min(...a); // every size of a piece stays in view
  const c = focus.kase, p = casePoint(c, focus.item ? [mid(us), mid(vs)] : [.5, !focus.art || focus.art.sayings || sayings.item ? .5 : above ? .5 + high * low / 2 / c.hh : .62]), dx = p.x - me.x, dd = -p.z - me.d, l = Math.hypot(dx, dd), k = still ? 1 : 1 - Math.exp(-dt * 4);
  if (focus.art?.screen && sayings.item) { const [w, h] = focus.art.screen, f = 2 * Math.atan(Math.max(h * 1.8, w * 1.2 / cam.aspect) / 2 / l) * 180 / Math.PI; me.yaw = turn(me.yaw, Math.atan2(dx, dd), k); me.pitch += (Math.atan2(p.y - me.eye, l) - me.pitch) * k; cam.fov += (clamp(f, 14, 80) - cam.fov) * k; cam.updateProjectionMatrix(); return; }
  const tall = above ? high : focus.item ? .3 + ext(vs) * c.hh : c.hh * (!focus.art || sayings.isOpen ? 1.12 : focus.art.sayings ? 1.62 : 1.45), wide = focus.item ? .26 + ext(us) * c.w : c.w * (focus.art ? 1.12 : 1.25), f = 2 * Math.atan(Math.max(tall, wide / cam.aspect) / 2 / l) * 180 / Math.PI;
  me.yaw = turn(me.yaw, Math.atan2(dx, dd), k); me.pitch += (Math.atan2(p.y - me.eye, l) - me.pitch) * k; cam.fov += (clamp(f, 14, 80) - cam.fov) * k; cam.updateProjectionMatrix();
}
function overlay() {
  cam.updateMatrixWorld(); showBadges(); showWays(); seatBar(); if (focus?.art) { if (sayings.item) { const c = focus.art, [w, h] = c.screen || [c.w, c.hh], u = w / c.w / 2, v = h / c.hh / 2, a = toStage(casePoint(c, [.5 - u, .5 - v]), 4), b = toStage(casePoint(c, [.5 + u, .5 + v]), 4); if (a && b) sayings.place(a, b, c.story ? eased() : 1); } return shop.tag(null); } if (focus) { shop.place(at => toStage(casePoint(focus.kase, at))); return shop.tag(null); }
  let best = null, B = 1e9; // of the showcases in view, the one most in front
  for (const c of S.cases) if (SHOWCASES[c.id] && !touring && !auto && !seat) { const l = Math.hypot(c.at[0] - me.x, c.at[2] - me.d), p = casePoint(c, [.5, 1.04]); if (l < 2.6 && sees(cam.position, V(...c.at), l)) { const q = toStage(p); if (q) { const e = Math.abs(q[0] - canvasEl.clientWidth / 2); if (e < B) { B = e; best = [[clamp(q[0], 84, canvasEl.clientWidth - 84), q[1]], c.id]; } } } }
  tagged = best && best[1]; best ? shop.tag(...best) : shop.tag(null);
}
function hover() {
  { const b = !!mouse && ball.hit(mouse); ball.hot(b); if (b) { spot = hot = null; canvasEl.style.cursor = 'pointer'; return; } }
  const h = ready && mouse && !drag && pick(mouse); spot = h && h.floor && walkable(h.floor) ? h.floor : null; if (spot && !flash) aim(spot);
  const near = focus?.kase; // close to an object, only what a click would open lights up
  hot = !h ? null : h.eight ? 'eight' : h.cookie ? 'cookie' : h.door ? 'door' : h.nook ? 'nook' : h.seat || h.photo || (h.art === near && (!(near?.sayings || near?.book) || sayings.item) ? null : h.art) || (h.kase === near ? null : h.kase) || null;
  if (near && !focus.art) shop.hot(h && h.kase === near ? shop.hit(...h.uv, near.hh / near.w) : null);
  canvasEl.style.cursor = !h ? 'grab' : h.art ? focus?.art === h.art && (h.art.sayings || h.art.book) ? 'pointer' : focus?.art === h.art ? 'zoom-out' : 'zoom-in' : h.kase || h.photo ? 'zoom-in' : 'pointer';
}
function click(e) {
  const h = ready && pick(e); if (!h) return; if (touring) stopTour(); $('hint').classList.add('off');
  if (h.cookie) return $('pup').hidden ? meet() : bye();
  if (h.eight) return grab();
  if (h.door) return throughDoor();
  if (h.nook) return sit();
  if (h.seat) return sitDown(h.seat);
  if (h.photo) return openPhoto(h.photo);
  if (focus?.art?.sayings && h.art === focus.art) return sayings.main();
  if (focus?.art?.book && h.art === focus.art) return flipBooks();
  if (h.art) return focus?.art === h.art ? closeArt() : viewArt(h.art);
  if (focus && h.kase && h.kase === focus.kase) { const p = shop.hit(...h.uv, h.kase.hh / h.kase.w); if (p) shop.pick(p); return; }
  if (h.kase && SHOWCASES[h.kase.id]) return go(places.find(p => p.kase === h.kase.id));
  if (h.kase) { const c = h.kase, k = innerWidth < innerHeight ? 1.05 : .95, x = c.at[0] + c.n[0] * k, d = c.at[2] + c.n[1] * k, q = pos(nearest(x, d)); go({ ...at('', q.x, q.d, c.at[0], c.at[1], c.at[2], c.label) }); }
  else { const f = walkable(h.floor) ? h.floor : pos(nearest(h.floor.x, h.floor.d, me.lv)); go({ x: f.x, d: f.d, lv: me.lv, ball: ball.on }); aim(f); flash = 1; }
}
let photoAt = 0; // a tap that opens the photo also sends a click to the backdrop just after; ignore that one
function openPhoto(a) { putBack(); bye(); auto = null; photoAt = performance.now(); const img = photoBox.querySelector('img'); img.src = a.src; img.alt = photoBox.querySelector('figcaption').textContent; photoBox.hidden = false; $('artclose').focus(); }
function closePhoto() { if (photoBox.hidden) return; photoBox.hidden = true; canvasEl.focus({ preventScroll: true }); }
$('artclose').onclick = closePhoto; photoBox.onclick = e => { if (e.target === photoBox && performance.now() - photoAt > 500) closePhoto(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !photoBox.hidden) { e.stopImmediatePropagation(); closePhoto(); } }, true);
// thumb stick for touch screens
const pad = $('pad'), knob = $('knob'); let pid = null;
if (matchMedia('(pointer: coarse)').matches) { pad.hidden = false; $('hint').textContent = 'Drag to look. Tap the floor to walk, or anything that glows.'; }
const padMove = e => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; knob.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; };
pad.addEventListener('pointerdown', e => { pid = e.pointerId; pad.setPointerCapture(pid); takeOver(); padMove(e); }); pad.addEventListener('pointermove', e => e.pointerId === pid && padMove(e));
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { pid = null; stick.x = stick.y = 0; knob.style.transform = ''; });
$('full').onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); p?.catch?.(() => say('Full screen is not available here')); };
if (!document.fullscreenEnabled) $('full').hidden = true;

// ---------- loop ----------
let dpr = Math.min(devicePixelRatio || 1, 2), slow = 0;
function size() { const w = canvasEl.parentElement.clientWidth || 1, h = canvasEl.parentElement.clientHeight || 1; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; baseFov = cam.aspect < .8 ? 74 : 62; if (!focus) cam.fov = baseFov; cam.updateProjectionMatrix(); if (ready) { hand.update(0); draw(); } }
new ResizeObserver(size).observe(canvasEl.parentElement); size();
const turn = (a, b, k) => { let e = (b - a) % (2 * Math.PI); if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI; return a + e * k; };
let bob = 0;
function update(dt) {
  const f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) - stick.y, s = (keys.has('sr') ? 1 : 0) - (keys.has('sl') ? 1 : 0) + stick.x * .55;
  me.yaw += ((keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + stick.x * .55) * dt * 1.7;
  const L = Math.max(1, Math.hypot(f, s)); let moving = 0;
  if (seat) { if (seat.s && Math.hypot(f, keys.has('sr') || keys.has('sl') ? 1 : 0) > .35) standUp(); moveSeat(dt); }
  else if (f || s) { const v = 1.45 * dt / L, a = Math.sin(me.yaw), b = Math.cos(me.yaw); step((a * f + b * s) * v, (b * f - a * s) * v); moving = 1; }
  if (auto) {
    const a = auto, here = a.look ? a.look.length - a.left : 0, aim = a.path.length && a.look ? a.look.at(here + .12) : a.yaw;
    const off = aim === undefined ? 0 : wrap(aim - me.yaw), end = a.yaw === undefined || !a.look ? 1 : clamp(1 - a.left / 1.5, 0, 1), tilt = -.04 + (a.pitch + .04) * end * end * (3 - 2 * end);
    me.yaw += ease(a, off, dt); me.pitch += (tilt - me.pitch) * (1 - Math.exp(-dt * 3.2));
    if (a.path.length) {
      const waits = S.door.open < .55 && Math.hypot(me.x - S.door.at[0], me.d - S.door.d) < 1.05 && a.path.some(q => side(q.d, q.x, q.lv) !== side(me.d, me.x, me.lv)); // let the door open first
      a.v = waits ? 0 : pace(a.v, a.left, off, a.look ? Math.abs(a.look.at(here + .3) - a.look.at(here)) / .3 : 0, dt); moving = a.v / 1.35;
      for (let m = a.v * dt; m > 0 && a.path.length;) { const t = a.path[0], dx = t.x - me.x, dd = t.d - me.d, l = Math.hypot(dx, dd); if (l <= m) { me.x = t.x; me.d = t.d; me.lv = t.lv || 0; a.path.shift(); m -= l; a.left -= l; } else { me.x += dx / l * m; me.d += dd / l * m; a.left -= m; m = 0; } }
    } else if (a.yaw === undefined || Math.abs(off) < .006 && Math.abs(a.spin) < .03 && Math.abs(a.pitch - me.pitch) < .02) { sitAt = a.eye; auto = null; a.done?.(); }
  }
  { const near = auto ? !auto.path.length || auto.left < .9 : 0, want = auto ? near ? auto.eye : EYE : moving ? EYE : me.eye; if (auto && near) sitAt = auto.eye; me.eye += ((auto || moving ? want : sitAt) - me.eye) * (still ? 1 : 1 - Math.exp(-dt * 3)); if (moving && !auto) sitAt = EYE; } // sit down or stand up
  turnStory(dt); moveBooks(dt); if (framing) lookAtCookie(dt); else if (!$('pup').hidden) {} else if (focus && !focus.held) lookAtCase(dt); else if (!focus && touring && (!auto || auto.left < 1) && places[tourAt].zoom) { cam.fov += (places[tourAt].zoom * baseFov / 62 - cam.fov) * (still ? 1 : 1 - Math.exp(-dt * 2.2)); unzoom = true; cam.updateProjectionMatrix(); } else if (!focus && unzoom) { cam.fov += (baseFov - cam.fov) * (still ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(cam.fov - baseFov) < .05) { cam.fov = baseFov; unzoom = false; } cam.updateProjectionMatrix(); }
  if (touring && !auto && dwell > 0 && (dwell -= dt) <= 0) { if (++tourAt < tourEnd) tourNext(); else if (tourEnd > INSIDE) { stopTour(); go({ ...places[0], near: 1, note: 'Back at Hadaya. Come in!' }); } else { stopTour(); say('Welcome to Hadaya. Walk around as you like.'); } }
  moveDoor(dt);
  if (focus?.art && !sayings.isOpen && linger < LINGER && (linger += dt) >= LINGER) sayings.main();
  if (noteT > 0 && (noteT -= dt) <= 0) $('note').classList.remove('on');
  bob += moving * dt * 7.2; const y = me.eye + (still ? 0 : Math.sin(bob) * .008 * moving);
  scene.background.setHex(me.lv && me.x < 3 && me.x > -15.5 ? 0x4a4238 : 0xc3d2e4); S.root.visible = !me.lv; S.cardo.visible = !me.lv && me.d > -2 && me.x > -6; for (const o of S.ends) o.visible = !me.lv && outside(); walk?.update(me, z => !!me.lv || (!z.lv || me.x > 5.4) && outside() && (me.d < -5 || me.x < -6.5 || me.x > 5.5 || z.d1 < -2), auto?.path.length ? [auto.path[auto.path.length - 1]] : []); cam.position.copy(V(me.x, y + rise(), me.d)); cam.rotation.set(me.pitch, -me.yaw, 0); overlay(); glowArrow(dt); glow.update(dt, drag ? null : over || hot, !!focus || ball.on || !$('pup').hidden, outOfReach); hand.update(dt); dog.update(dt); closer?.update(me);
}
let closer = null;
const outside = () => me.d < 0 || me.x < -6.5 || me.x > 5.5;
let last = 0;
function frame(t) {
  const raw = (t - last) / 1000; last = t; update(Math.min(.05, raw));
  draw();
  if (raw > .03 && raw < .3) { if (++slow > 45 && dpr > .8) { dpr = Math.max(.8, dpr * .8); slow = 0; size(); } } else if (slow > 0) slow--; // stay smooth on slower devices
  requestAnimationFrame(frame);
}
const [bytes] = await Promise.all([light, texReady]);
applyLight(S.root, bytes); S.books.settle(); const near = createNear({ root: S.root, renderer }); mergeStatic(S.root, [S.door.group, S.story]); walk = await walking; if (walk) scene.add(walk.group); maps.build({ G: AREA, gates: walk?.gates, segs: [[...S.solids, [-5.7, -8, 2.2, -8], ...(walk ? walk.solids[0] : [[-13.64, -2.62, -13.64, -8.25], [2.2, -8.2, 2.2, -5.2]])], walk ? walk.solids[1] : []] }); closer = near; ready = true; mark(places[0]);
$('load').hidden = true; document.body.classList.add('ready');
setTimeout(() => dog.load().catch(() => {}), 1200); // the room comes first
window.studio = { near, street, get walk() { return walk; }, dog, cam, sitDown, get seat() { return seat; }, glow, arrow, sayings, viewArt, get focus() { return focus; }, shop, me, S, go, places, update, pick, get auto() { return auto; }, render: draw, ball, book, info: renderer.info, maps, grid: maps.grid, nearest, pos };
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
