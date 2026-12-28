// What a visitor holds: Hadaya's Book open in the studio, and the 8 Ball that gives a quote from it. Drawn over the room, in front of the eyes.
import * as THREE from 'three';
const { sin, cos, min, max, tan, PI, exp } = Math, mix = (a, b, k) => a + (b - a) * k, ease = (k, a = 0, b = 1) => { const q = min(1, max(0, (k - a) / (b - a))); return q * q * (3 - 2 * q); };
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function createHand({ renderer, cam, still }) {
  const scene = new THREE.Scene(), shelf = new THREE.Scene(), eye = new THREE.PerspectiveCamera(20, 1, .1, 20), canvasEl = renderer.domElement; // the ball has a longer lens of its own, so it stays round
  // the size of the view, in metres, at a distance from the eyes
  const view = (D, c) => { const h = 2 * D * tan(c.fov * PI / 360); return [h * cam.aspect, h]; };
  const inView = (x, y, D, c) => { const [w, h] = view(D, c), r = canvasEl; return v3((x / r.clientWidth - .5) * w, (.5 - y / r.clientHeight) * h, -D); };

  // ---------- the book ----------
  const W = .24, H = .36, basic = c => new THREE.MeshBasicMaterial(typeof c === 'number' ? { color: c } : { map: c }), paper = basic(0xfdfaf6), edge = basic(0xd9d2c4);
  const vol = new THREE.Group(), hinge = new THREE.Group(); shelf.add(vol); vol.add(hinge); vol.visible = false;
  const slab = (w, h, t, x, z, m, g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), m); o.position.set(x, 0, z); g.add(o); return o; };
  const back = slab(W, H, .003, W / 2, -.0135, paper, vol), front = slab(W, H, .003, -W / 2, .0015, paper, hinge);
  slab(W - .005, H - .01, .012, W / 2 - .0025, -.006, [edge, edge, edge, edge, paper, edge], vol); slab(W - .005, H - .01, .0006, -W / 2 + .0025, -.0003, paper, hinge);
  let held = null, u = 0, way = 0, spot = null, landed = null, risen = null;
  function poseBook() {
    const r = held.o; r.updateWorldMatrix(true, false); const p0 = v3(-W / 2, 0, .006).applyMatrix4(r.matrixWorld), q0 = r.getWorldQuaternion(new THREE.Quaternion());
    const D = .6, b = spot(), wide = b.w > b.h, [vw, vh] = view(D, cam), k = vh / canvasEl.clientHeight, f = ease(u, 0, .72), w = b.w * k, c = inView(b.x + (wide ? b.w / 2 : 0), b.y + b.h / 2, D, cam);
    vol.position.lerpVectors(p0, c.applyMatrix4(cam.matrixWorld), f); vol.position.y += .1 * sin(PI * f); vol.quaternion.slerpQuaternions(q0, cam.quaternion, f);
    vol.scale.set(mix(1, w / (wide ? 2 * W : W), f), mix(1, b.h * k / H, f), 1); { const o = ease(u, .5, 1); hinge.rotation.y = PI * (1 - o); hinge.position.z = -.012 * o; } // the cover swings open to the left
  }
  const book = {
    // item: one of the books on the rack. place: where on the page it comes to rest, in pixels
    open(item, place, done) { if (held) held.o.visible = true; held = item; spot = place; risen = done; way = 1; u = still ? 1 : u; vol.visible = true; item.o.visible = false;
      const [side, , , , cover] = item.o.material, c = basic(item.o.material[1].color.getHex()); front.material = [c, c, c, c, cover, c]; back.material = c; poseBook(); },
    close(done) { landed = done; way = -1; if (still) u = 0; },
    get up() { return u; },
  };
  function moveBook(dt) {
    if (!held) return; u = min(1, max(0, u + way * dt / 1.15)); poseBook();
    if (way > 0 && u === 1) { way = 0; risen?.(); } else if (way < 0 && u === 0) { way = 0; held.o.visible = true; held = null; vol.visible = false; landed?.(); }
  }

  // ---------- the 8 Ball ----------
  const ballG = new THREE.Group(), body = new THREE.Group(), slip = new THREE.Group(); ballG.visible = slip.visible = false; scene.add(ballG, slip); ballG.add(body);
  let made = false, sphere, stars = [], skin;
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  function make() {
    if (made) return; made = true;
    // what shines in it: a window, a warm lamp and copper light from the sides
    const room = new THREE.Scene(); room.background = new THREE.Color(0x140606); const lamp = (c, k, x, y, z, w, h) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); room.add(o); };
    lamp(0xffffff, 9, -4, 4, 5, 2.6, 2.2); lamp(0xffd9b0, 5, 3, 6, 1, 4, 1); lamp(0xff7a48, 5, -7, -1, -1, 1.4, 8); lamp(0xff7a48, 5, 7, -2, -1, 1.4, 8); lamp(0xff8a50, 3, 0, -7, 1, 7, 2);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, .02).texture; pm.dispose();
    const sun = new THREE.DirectionalLight(0xfff1e0, 2.6); sun.position.set(-2, 3, 4); scene.add(sun, new THREE.AmbientLight(0xffe6d8, 1.5)); scene.add(sun.target);
    const R = 326; // pixels to a radian
    skin = canvas(2048, 1024, (g, w, h) => { g.fillStyle = '#9c0f26'; g.fillRect(0, 0, w, h); const x = w * .25 + .32 * R, y = h / 2 - .33 * R; g.fillStyle = '#5e0716'; g.beginPath(); g.ellipse(x, y, .455 * R, .44 * R, 0, 0, 7); g.fill(); g.fillStyle = '#f6e7cc'; g.beginPath(); g.ellipse(x, y, .44 * R, .425 * R, 0, 0, 7); g.fill(); g.fillStyle = '#140d0b'; g.font = '800 215px "Open Sans",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('8', x, y + 12); });
    const logo = new Image(); logo.onload = () => { const c = document.createElement('canvas'), W = 230, H = W * logo.naturalHeight / logo.naturalWidth, g = c.getContext('2d'); c.width = W; c.height = H; g.drawImage(logo, 0, 0, W, H); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffc89a'; g.fillRect(0, 0, W, H); const t = skin.image.getContext('2d'); t.save(); t.translate(2048 * .25 + .5 * R, 512 + .56 * R); t.rotate(-.2); t.drawImage(c, -W / 2, -H / 2); t.restore(); skin.needsUpdate = true; }; logo.src = 'tex/logo.png';
    sphere = new THREE.Mesh(new THREE.SphereGeometry(.5, 64, 48), new THREE.MeshPhysicalMaterial({ map: skin, roughness: .3, clearcoat: 1, clearcoatRoughness: .04, emissive: 0xff5a2a, emissiveIntensity: 0 })); body.add(sphere);
    const gold = new THREE.MeshStandardMaterial({ color: 0xf0a878, metalness: 1, roughness: .16 }), ring = new THREE.Mesh(new THREE.TorusGeometry(.66, .011, 12, 120), gold); ring.rotation.set(-1.34, 0, .36, 'ZXY'); ballG.add(ring);
    for (const [x, y] of [[-.44, .5], [.52, -.42]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.026, 20, 14), gold); o.position.set(x, y, .1); ballG.add(o); }
    const st = canvas(128, 128, g => { g.translate(64, 64); const r = g.createRadialGradient(0, 0, 0, 0, 0, 60); r.addColorStop(0, '#fff'); r.addColorStop(.2, '#ffd0b0'); r.addColorStop(.5, '#e8502e'); r.addColorStop(1, '#b8301c'); g.fillStyle = r; g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * PI / 2; g[i ? 'lineTo' : 'moveTo'](60 * cos(a), 60 * sin(a)); g.quadraticCurveTo(0, 0, 60 * cos(a + PI / 2), 60 * sin(a + PI / 2)); } g.fill(); });
    for (const [x, y, s] of [[.42, .53, .2], [-.46, -.5, .18]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false })); o.position.set(x, y, .12); ballG.add(o); stars.push(o); }
  }
  // the same ball at rest in the room. at: its middle, s: its size in metres
  let rest = null;
  function put(world, { at, s }, V) {
    make(); const o = new THREE.Group(), env = scene.environment, own = m => { const c = m.clone(); c.envMap = env; return c; }; rest = { o, s };
    ballG.children.slice(0, 2).forEach((m, i) => { const c = m.clone(); if (i) c.material = own(c.material); else c.children[0].material = own(c.children[0].material); o.add(c); });
    o.children[0].rotation.set(-.42, -.12, 0); // the 8 looks up at whoever stands there
    const cup = new THREE.Mesh(new THREE.TorusGeometry(.2, .035, 12, 48), o.children[1].material); cup.rotation.x = PI / 2; cup.position.y = -.488; o.add(cup);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 6, 64, 64, 62); r.addColorStop(0, 'rgba(30,14,8,.75)'); r.addColorStop(.45, 'rgba(30,14,8,.34)'); r.addColorStop(1, 'rgba(30,14,8,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }) })); shade.rotation.x = -PI / 2; shade.position.y = -.522; o.add(shade);
    o.position.copy(V(...at)); o.scale.setScalar(s); world.add(o, ...scene.children.filter(l => l.isLight).map(l => l.clone()));
  }
  // where that one is seen from here, for the ball in front of the eyes; nothing when it is out of view
  function home() { if (!rest) return null; const p = rest.o.position.clone().project(cam); if (p.z > 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1) return null; const [vw, vh] = view(D, eye), z = -rest.o.position.clone().applyMatrix4(cam.matrixWorldInverse).z; return { p: v3(p.x * vw / 2, p.y * vh / 2, -D), s: rest.s / (2 * z * tan(cam.fov * PI / 360)) * vh }; }
  // the strip of paper that comes out of it
  const NX = 32, sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, NX, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); slip.add(sheet); let shape = 1;
  let fonts = null; const loadFonts = () => fonts ||= Promise.all([['Quote He', 'hebrew'], ['Quote En', 'italic'], ['Quote By', 'serif']].map(([n, f]) => { const a = new FontFace(n, `url(book/fonts/${f}.woff2)`); document.fonts.add(a); return a.load().catch(() => {}); }));
  function write(q, { wide, fit }) { // the words as large as the free room allows
    const w = wide ? 1200 : 1000, pad = 80, probe = document.createElement('canvas').getContext('2d'); let rows, h;
    const wrap = (t, font) => { probe.font = font; const out = []; for (const part of t.split('\n')) { let l = ''; for (const word of part.split(/\s+/)) { const m = l ? l + ' ' + word : word; if (l && probe.measureText(m).width > w - 2 * pad) { out.push(l); l = word; } else l = m; } if (l) out.push(l); } return out; };
    for (let k = 1.1; k > .3; k *= .94) {
      rows = []; const add = (t, name, size, color, rtl, gap) => { const font = `${size}px "${name}",serif`; if (t) for (const [i, l] of wrap(t, font).entries()) rows.push({ l, font, size, color, rtl, gap: i ? 0 : gap }); }, by = q.source, small = max(40, 46 * k);
      add(q.he, 'Quote He', 92 * k, '#2c221b', 1, 0); add(q.en, 'Quote En', 68 * k, '#4a3a2f', 0, 30 * k); add(by[0], 'Quote He', small, '#9c1230', 1, 34 * k); add(by[1], 'Quote By', small, '#9c1230', 0, by[0] ? 4 : 34 * k);
      h = 2 * pad + rows.reduce((s, r) => s + r.size * 1.3 + r.gap, 0); if (h / w <= fit) break;
    }
    sheet.material.map?.dispose(); sheet.material.map = canvas(w, Math.ceil(h), (g, w, h) => { const b = g.createLinearGradient(0, 0, w, 0); b.addColorStop(0, '#e9dcc3'); b.addColorStop(.12, '#fbf4e6'); b.addColorStop(.88, '#fbf4e6'); b.addColorStop(1, '#e9dcc3'); g.fillStyle = b; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9965a'; g.lineWidth = 4; g.strokeRect(26, 26, w - 52, h - 52); g.textAlign = 'center'; g.textBaseline = 'middle'; let y = pad; for (const r of rows) { y += r.gap; g.font = r.font; g.fillStyle = r.color; g.direction = r.rtl ? 'rtl' : 'ltr'; g.fillText(r.l, w / 2, y + r.size * .65); y += r.size * 1.3; } });
    sheet.material.needsUpdate = true; shape = h / w;
  }
  function curl(a) { const p = sheet.geometry.attributes.position; for (let j = 0; j < 2; j++) for (let i = 0; i <= NX; i++) { const t = i / NX - .5, q = a * t, r = 1 / max(a, .01); p.setXYZ(j * (NX + 1) + i, a < .01 ? t : sin(q) * r, .5 - j, a < .01 ? 0 : (1 - cos(q)) * r); } p.needsUpdate = true; }

  let on = 0, show = 0, shake = -1, out = 0, quote = null, next = null, t = 0, lit = 0, pull = v3(0, 0, 0), lag = [0, 0], was = null, spin = 0, place = [0, 0, .3], from = null, lift = null, lost = 0;
  const D = 3, room = () => { const [vw, vh] = view(D, eye), k = vh / canvasEl.clientHeight, low = ball.floor() * k; return { vw, vh, k, low, h: vh - low - 24 * k }; }; // the free part of the view, above the buttons
  function layout(o = quote ? ease(out) : 0) { // where the ball and the paper hang: side by side, or one above the other
    const { vw, vh, k, low, h } = room(), mid = vh / 2 - 24 * k - h / 2, wide = vw > h * 1.15;
    const big = min(vw * .56, h * .62), s = mix(big, wide ? min(vw * .27, h * .6) : min(vw * .4, h * .3), o), x = wide ? mix(0, -vw * .3, o) : 0, y = mix(mid, wide ? mid : mid + h / 2 - s * .68, o);
    const mw = wide ? vw * .53 : vw * .9, mh = wide ? h * .92 : h - s * 1.42, w = min(mw, mh / shape); return { s, x, y, w, fit: mh / mw, px: wide ? vw * .5 - 30 * k - mw / 2 : 0, py: wide ? mid : mid - h / 2 + mh / 2, wide };
  }
  const ball = {
    floor: () => 90, onQuote: null, onEmpty: null, draw: null,
    put,
    // at: the pixel it rises from, such as the page of the book; without one it is taken from its place in the room
    show(at) { make(); lift = at ? null : home(); if (rest) rest.o.visible = false; loadFonts(); on = 1; ballG.visible = true; quote = next = null; out = 0; slip.visible = false; shake = -1; was = null; pull.set(0, 0, 0); if (still) show = 1; else if (show < .01) { from = at ? inView(at[0], at[1], D, eye) : lift ? lift.p : v3(0, -.5, -D); show = 0; } },
    hide() { on = 0; next = null; shake = -1; if (still) { show = 0; ballG.visible = slip.visible = false; if (rest) rest.o.visible = true; } },
    get on() { return !!on; }, get away() { return !!rest && !rest.o.visible; }, get quote() { return quote; }, get busy() { return shake >= 0; },
    shake() { if (!on || shake >= 0) return; shake = 0; lost = 0; next = null; ball.draw(); },
    give(q) { if (shake >= 0) loadFonts().then(() => { next = q; }); },
    // is the pointer on the ball?
    hit(e) { if (!on) return false; const r = canvasEl.getBoundingClientRect(), l = layout(), { vw, vh } = room(), x = ((e.clientX - r.left) / r.width - .5) * vw, y = (.5 - (e.clientY - r.top) / r.height) * vh; return Math.hypot(x - l.x, y - l.y) < l.s * .56; },
    hot(h) { lit = h ? 1 : 0; },
    pull(dx, dy) { const { k } = room(); pull.x += dx * k; pull.y -= dy * k; pull.clampLength(0, .35 * layout().s); },
  };
  function moveBall(dt) {
    if (!ballG.visible) return; t += dt; show = min(1, max(0, show + (on ? dt / .9 : -dt / (home() ? .75 : .4)))); if (!on && show === 0) { ballG.visible = slip.visible = false; if (rest) rest.o.visible = true; return; }
    const yaw = cam.rotation.y, pit = cam.rotation.x; if (was && !still) { let a = yaw - was[0]; if (a > PI) a -= 2 * PI; if (a < -PI) a += 2 * PI; lag[0] = max(-.1, min(.1, lag[0] + a * .35)); lag[1] = max(-.1, min(.1, lag[1] - (pit - was[1]) * .35)); } was = [yaw, pit]; const f = exp(-dt * 5); lag[0] *= f; lag[1] *= f; pull.multiplyScalar(exp(-dt * (still ? 90 : 7)));
    let jx = 0, jy = 0, jr = 0;
    if (shake >= 0) { shake += dt; if (out > 0) { out = max(0, out - dt / .3); } if (!still) { const a = max(sin(PI * min(1, shake / 1.1)), next || shake < .6 ? 0 : .3); jx = a * .11 * sin(shake * 34); jy = a * .06 * sin(shake * 27 + 1); jr = a * .35 * sin(shake * 31); spin = 2 * PI * ease(shake, .1, 1.15); }
      if (shake > (still ? .05 : 1.15)) { if (next) { quote = next; next = null; shake = -1; out = still ? 1 : 0; spin = 0; write(quote, layout(1)); ball.onQuote?.(quote); } else if ((lost += dt) > 12) { shake = -1; spin = 0; quote = null; ball.onEmpty?.(); } } }
    else if (quote) out = on ? min(1, out + dt / 1.1) : max(0, out - dt / .3);
    const l = layout(), e = ease(show), hov = still ? 0 : .012 * sin(t * 1.5), back = on ? lift : home(), k = back ? mix(back.s, l.s, e) : l.s * (on ? mix(.12, 1, e) : e), x = l.x + (jx + lag[0]) * l.s * 1.2 + pull.x, y = l.y + (jy + lag[1] + hov) * l.s + pull.y;
    const p = v3(x, y, -D); if (on && from && e < 1) p.lerpVectors(from, p, e); if (!on) back ? p.lerpVectors(back.p, p, e) : p.y -= (1 - e) * .3;
    ballG.position.copy(p); ballG.scale.setScalar(max(.001, k)); body.rotation.set(jr * .5 + (still ? 0 : .04 * sin(t * .9)), spin + (still ? 0 : .07 * sin(t * .7)) + pull.x / l.s, jr);
    sphere.material.emissiveIntensity += ((lit ? .14 : 0) - sphere.material.emissiveIntensity) * (1 - exp(-dt * 8)); for (const [i, o] of stars.entries()) o.scale.setScalar(still ? 1 : .85 + .25 * sin(t * 2 + i * 2.4));
    slip.visible = !!quote && out > 0 && show > .3;
    if (slip.visible) { // out of the white circle, then across, uncurling
      const a = ease(out, 0, .75), b = ease(out, .2, 1), w = l.w * mix(.2, 1, a) * e * min(1, out * 9); const q = v3(mix(x + .14 * l.s, l.px + lag[0] * .3, a), mix(y + .14 * l.s, l.py + lag[1] * .3 + hov * .3, a) + (l.wide ? .1 * l.s * sin(PI * a) : 0), -D + mix(.62 * l.s, .02, ease(out, .62, 1)));
      slip.position.copy(q); slip.scale.set(w, w * shape, w); curl(mix(5.2, .5, b)); sheet.position.z = 0; sheet.rotation.z = still ? 0 : (1 - b) * .7 + .008 * sin(t * 1.1); }
  }
  return { book, ball, update(dt) { cam.updateMatrixWorld(); moveBook(dt); moveBall(dt); },
    render() { if (!vol.visible && !ballG.visible) return; renderer.autoClear = false; renderer.clearDepth(); if (vol.visible) renderer.render(shelf, cam); if (ballG.visible) { if (eye.aspect !== cam.aspect) { eye.aspect = cam.aspect; eye.updateProjectionMatrix(); } renderer.clearDepth(); renderer.render(scene, eye); } renderer.autoClear = true; } };
}
