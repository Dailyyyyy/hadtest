// The Yeshiva Girls' Bench and the street beside it, tried like a visitor on a desktop and a phone: node dev/bench.js. Pictures go to dev/t_bench.
const { chromium, devices } = require('playwright'), serve = require('./serve.js'), fs = require('fs'); (async () => {
  const s = await serve(__dirname + '/../web'), out = __dirname + '/t_bench'; fs.mkdirSync(out, { recursive: true });
  const run = async (name, opt) => {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext(opt)).newPage(), bad = [], ok = (c, m, v) => { if (!c) bad.push(m + ' ' + JSON.stringify(v)); };
    p.setDefaultTimeout(15000); p.on('pageerror', e => bad.push('ERR ' + e.message)); p.on('response', r => r.status() >= 400 && /street/.test(r.url()) && bad.push(r.url()));
    try {
      await p.goto(`http://127.0.0.1:${s.address().port}/index.html`); await p.waitForFunction('window.studio', null, { timeout: 50000 }); await p.evaluate(() => studio.street);
      await p.evaluate(() => { window.requestAnimationFrame = () => 0; window.run = n => { for (let i = 0; i < n; i++) studio.update(1 / 30); studio.render(); }; });
      const st = () => p.evaluate(() => ({ x: +studio.me.x.toFixed(2), d: +studio.me.d.toFixed(2), art: studio.focus?.art?.id || null, cap: !document.getElementById('cap').hidden && document.querySelector('#cap p').innerText.replace(/\n+/g, ' | '), walking: !!studio.auto, fov: studio.cam?.fov }));
      const shot = f => p.screenshot({ path: `${out}/${name}-${f}.png`, scale: 'css' }), CAP = 'The Yeshiva Girls\u2019 Bench | Created by Baruch Hadaya'; let q;
      ok(await p.evaluate(() => !!studio.S.street), 'the street is there', 0);
      await p.evaluate(() => { studio.go(studio.places.find(q => q.art === 'bench')); let n = 0; while (studio.auto && n++ < 3000) studio.update(1 / 30); run(120); }); q = await st(); ok(q.art === 'bench' && q.cap === CAP && Math.hypot(q.x + 9.25, q.d + 4.05) < .3, 'the place opens the bench', q); await shot('place');
      await p.click('#capclose'); await p.evaluate(() => run(60)); q = await st(); ok(!q.art && !q.cap, 'closes', q);
      for (const [n, h] of [['stone', .44], ['sign', .765]]) {
        await p.evaluate(h => { Object.assign(studio.me, { x: -9.2, d: -4.3, yaw: Math.atan2(2.2, .75), pitch: -.42 }); run(30); }, h);
        const c = await p.evaluate(sign => { const w = document.getElementById('view'), e = []; for (let y = 10; y < w.clientHeight; y += 8) for (let x = 10; x < w.clientWidth; x += 8) if (studio.pick({ clientX: x, clientY: y })?.art?.id === 'bench' && document.elementFromPoint(x, y) === w) e.push([x, y]); e.sort((a, b) => a[1] - b[1]); return e[sign ? 1 : Math.floor(e.length * .6)]; }, n === 'sign');
        ok(c, 'can be clicked: ' + n, 0); if (!c) continue; await (name === 'phone' ? p.touchscreen.tap(...c) : p.mouse.click(...c)); await p.evaluate(() => run(300)); q = await st(); ok(q.art === 'bench', 'opens by the ' + n, q); await p.keyboard.press('Escape'); await p.evaluate(() => run(60));
      }
      // from the front door to the square, and home again, all on foot; nobody walks through the bench, the bin or the stools
      for (const [x, d] of [[-13, -5.5], [-10.8, -8.0], [-7.4, -5.0], [-.1, -4]]) { await p.evaluate(([x, d]) => { studio.go({ x, d }); let n = 0; while (studio.auto && n++ < 3000) studio.update(1 / 30); run(2); }, [x, d]); q = await st(); ok(!q.walking && Math.hypot(q.x - x, q.d - d) < .5, 'walks to ' + [x, d], q); await shot('walk' + x); }
      const inside = await p.evaluate(() => { const me = studio.me; let worst = 9; for (let k = 0; k < 60; k++) { Object.assign(me, { x: -9.4, d: -3.9, yaw: k / 60 * 6.28 }); dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp' })); for (let i = 0; i < 120; i++) { studio.update(1 / 30); worst = Math.min(worst, me.x < -6.87 ? Math.hypot(me.x + 6.869, me.d + 3.524) : me.d > -5.25 ? 0 : 9, Math.hypot(me.x + 9.88, me.d + 2.7) + 1); } dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp' })); } return worst; }); ok(inside > 1.2, 'nothing is walked through', inside);
      const mid = await p.evaluate(() => { const P = [[.1, -7.3], [-4, -7], [-9.2, -5.9], [-12.5, -5.5]], r = P.map(([x, d]) => { Object.assign(studio.me, { x, d, yaw: -1.4, pitch: 0 }); studio.update(.01); studio.render(); return { calls: studio.renderer?.info.render.calls, tri: studio.renderer?.info.render.triangles }; }); return r; }); console.log(name, JSON.stringify(mid));
    } catch (e) { bad.push('STOP ' + e.message.slice(0, 200)); }
    console.log(name, bad.length ? bad : 'ok'); await b.close(); return bad.length;
  };
  const r = await Promise.all([run('desk', { viewport: { width: 1200, height: 760 } }), run('phone', devices['iPhone 13'])]); s.close(); process.exit(r.some(Boolean) ? 1 : 0);
})();
