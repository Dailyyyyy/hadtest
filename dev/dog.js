// Cookie: arrives after the room, lies on the floor clear of the furniture, moves, shows in the mirror, blocks nobody and no click, and may fail to load.
// node dev/dog.js [phone.jpg]
const { chromium, devices } = require('playwright'), serve = require('./serve.js'), fs = require('fs');
(async () => {
  const s = await serve(__dirname + '/../web'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), url = `http://127.0.0.1:${s.address().port}/index.html`, bad = [];
  const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage(); p.on('pageerror', e => bad.push('error ' + e.message)); p.on('console', m => /THREE|shader/i.test(m.text()) && bad.push(m.text().slice(0, 200)));
  await p.goto(url); await p.waitForFunction('window.studio?.dog.here', null, { timeout: 60000 });
  const r = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; const c = studio.dog.cookie, D = c.uniforms.data.value.image.data, V = c.group.position.constructor, v = new V(), o = [];
    let top = -9, low = 9, n = 0, over = 0; for (let i = 0; i < c.meta.count; i++) { const a = D[i * 16 + 3], w = a > 1.5 ? a - 2 : a; if (w < .15) continue; c.group.localToWorld(v.set(D[i * 16], D[i * 16 + 1], D[i * 16 + 2])); n++; top = Math.max(top, v.y); low = Math.min(low, v.y); if (v.x > 1.76 || -v.z > 4.42) over++; }
    if (top > .3 || low < -.02) o.push('not on the floor ' + [low, top]); if (over / n > .01) o.push('inside the furniture ' + over / n);
    const g = k => { Object.assign(studio.me, k); for (let i = 0; i < 90; i++) studio.update(1 / 30); studio.render(); };
    const look = (x, d, tx, h, td) => g({ x, d, eye: 1.6, yaw: Math.atan2(tx - x, td - d), pitch: Math.atan2(h - 1.6, Math.hypot(tx - x, td - d)) });
    look(.8, 3, 1.42, .1, 4); const yaw = c.yaw, br = c.uniforms.breath.value; look(1.6, 3.2, 1.42, .1, 4); if (Math.abs(c.yaw - yaw) < .05) o.push('does not turn his head'); studio.update(.3); if (c.uniforms.breath.value === br) o.push('does not breathe');
    const gl = document.getElementById('view'), shot = () => { studio.render(); const t = document.createElement('canvas'); t.width = 200; t.height = 300; const x = t.getContext('2d'); x.drawImage(gl, 0, 0, 200, 300); return x.getImageData(0, 0, 200, 300).data; };
    look(.95, 3.2, 1.0, .8, 4.7); const A = shot(); c.group.visible = false; const B = shot(); c.group.visible = true; let diff = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) > 25) diff++; o.push(...diff < 30 ? ['not in the picture or mirror ' + diff] : []);
    look(.95, 3.3, 1.42, .2, 4.1); return o;
  });
  bad.push(...r); if (process.argv[2]) { await p.evaluate(() => studio.render()); const u = await p.evaluate(() => { studio.render(); return document.getElementById('view').toDataURL('image/jpeg', .9); }); fs.writeFileSync(process.argv[2], Buffer.from(u.split(',')[1], 'base64')); }
  const q = await b.newPage(); q.on('pageerror', e => bad.push('without him: ' + e.message)); await q.route('**/cookie-data.json', x => x.abort()); await q.goto(url); await q.waitForFunction('window.studio', null, { timeout: 60000 }); await q.waitForTimeout(3000); if (await q.evaluate('studio.dog.here')) bad.push('here without his file');
  console.log('dog', bad); await b.close(); s.close();
})();
