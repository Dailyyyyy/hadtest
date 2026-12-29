// Meeting Cookie: his light, a click on him, his button, his box with the words and picture of the Team Hadaya page, and every way of leaving it.
// node dev/meet.js [folder for pictures]
const { chromium, devices } = require('playwright'), serve = require('./serve.js');
const run = async (name, opt, url, b) => {
  const bad = [], ok = (c, m, x) => { if (!c) bad.push(m + (x === undefined ? '' : ' ' + JSON.stringify(x))); }, p = await (await b.newContext(opt)).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => bad.push(e.message));
  const shot = async n => process.argv[2] && p.screenshot({ path: `${process.argv[2]}/${name}-${n}.jpg`, quality: 88, type: 'jpeg', scale: 'css' });
  try {
    await p.goto(url); await p.waitForFunction('window.studio?.dog.here', null, { timeout: 60000 });
    await p.evaluate(() => { window.requestAnimationFrame = () => 0; window.run = n => { for (let i = 0; i < n; i++) studio.update(1 / 30); studio.render(); }; window.put = (x, d, tx, h, td) => { Object.assign(studio.me, { x, d, yaw: Math.atan2(tx - x, td - d), pitch: Math.atan2(h - 1.6, Math.hypot(tx - x, td - d)) }); run(3); }; });
    const go = n => p.evaluate(n => run(n), n), open = () => p.isVisible('#pup'), where = () => p.evaluate(() => { const v = document.getElementById('view'), e = []; for (let y = 0; y < v.clientHeight; y += 6) for (let x = 0; x < v.clientWidth; x += 6) if (studio.pick({ clientX: x, clientY: y })?.cookie) e.push([x, y, document.elementFromPoint(x, y) === v]); return e; });
    const start = async () => { await p.evaluate(() => put(.6, 2.2, 1.2, .5, 4.2)); await go(4); };
    await start(); await go(66); await shot('0');
    const e = await where(), f = e.filter(q => q[2]); ok(f.length > 5, 'can be picked', f.length); const c = f[f.length >> 1];
    if (opt.hasTouch) await p.touchscreen.tap(c[0], c[1]); else { await p.mouse.move(c[0], c[1]); await go(20); ok(await p.evaluate(() => studio.glow.list.find(l => l.target === 'cookie').on.value > .9), 'lights up'); await shot('1'); await p.mouse.click(c[0], c[1]); }
    await go(200); ok(await open(), 'a click opens his box'); await shot('2');
    const t = (await p.innerText('#pup')).replace(/\s+/g, ' '); for (const w of ['Cookie Ugi David', 'Our studio mascot. Cookie is always happy to say hello (and show off some of his tricks) to those who visit our studio.', 'If Cookie bites anyone, it’s 50% off anything in the store.', 'Joined the team in 2023.']) ok(t.includes(w), 'words ' + w.slice(0, 20), t);
    ok(await p.evaluate(() => { const i = document.querySelector('#pup img'); return i.complete && i.naturalWidth === 82; }), 'his picture');
    const box = await p.locator('#pup').boundingBox(), stage = await p.locator('#stage').boundingBox(), close = await p.locator('#pupclose').boundingBox(); ok(box.x >= 0 && box.x + box.width <= stage.width && box.y >= 0 && box.y + box.height <= stage.y + stage.height && close.y > 0, 'box on the screen', box); ok(await p.evaluate(() => { const q = document.getElementById('pup'); return q.scrollHeight <= q.clientHeight + 1; }), 'no scrolling');
    const seen = await where(); ok(seen.length && seen.filter(q => q[2]).length / seen.length > .85, 'he is not behind his box', [seen.length, seen.filter(q => q[2]).length]);
    await p.click('#pupclose'); ok(!await open(), 'closes'); await go(60); ok(await p.evaluate(() => Math.abs(studio.me.eye - 1.6) < .1), 'stands up again');
    ok(await p.isVisible('#to-cookie'), 'a button for him'); await start(); await p.click('#to-cookie'); await go(200); ok(await open(), 'the button opens it'); await p.keyboard.press('Escape'); ok(!await open(), 'Escape');
    await start(); await p.evaluate(() => document.getElementById('to-cookie').click()); await go(200); ok(await open(), 'again'); await p.keyboard.down('ArrowDown'); await go(10); await p.keyboard.up('ArrowDown'); ok(!await open(), 'walking away closes it');
    await p.evaluate(() => document.getElementById('to-cookie').click()); await go(200); await p.evaluate(() => studio.go(studio.places[2])); ok(!await open(), 'another place closes it');
    await p.evaluate(() => { put(1.62, 3.42, 1.42, .1, 4); }); await go(200); await p.evaluate(() => studio.sitDown(studio.S.seats[0])); await go(150); const s = (await where()).filter(q => q[2]); if (s.length) { await p.mouse.click(s[s.length >> 1][0], s[s.length >> 1][1]); await go(300); ok(await open(), 'from the Zoola seat'); }
  } catch (e) { bad.push('STOP ' + e.message.slice(0, 300)); }
  console.log(name, JSON.stringify(bad));
};
(async () => {
  const s = await serve(__dirname + '/../web'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), url = `http://127.0.0.1:${s.address().port}/index.html`;
  await Promise.all([run('desk', { viewport: { width: 1100, height: 680 } }, url, b), run('phone', devices['iPhone 13'], url, b)]);
  await Promise.all([run('wide', devices['iPhone 13 landscape'], url, b), run('calm', { viewport: { width: 1100, height: 680 }, reducedMotion: 'reduce' }, url, b)]); await b.close(); s.close();
})();
