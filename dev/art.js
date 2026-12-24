// The floor arrow, and the captioned carvings and painting, tried like a visitor on a desktop and a phone.
const {chromium,devices}=require('playwright'),serve=require('./serve.js'),fs=require('fs');(async()=>{const s=await serve(__dirname+'/../web'),out=__dirname+'/t_art';fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
const run=async(name,opt)=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await(await b.newContext(opt)).newPage(),bad=[],tap=name=='phone'?(x,y)=>p.touchscreen.tap(x,y):(x,y)=>p.mouse.click(x,y);p.on('pageerror',e=>bad.push('ERR '+e.message));
await p.goto(`http://127.0.0.1:${s.address().port}/index.html`);await p.waitForFunction('window.studio',null,{timeout:50000});
await p.evaluate(()=>{window.requestAnimationFrame=()=>0;window.run=n=>{for(let i=0;i<n;i++)studio.update(1/30);studio.render()};window.put=(x,d,tx,h,td)=>{studio.go({x,d});for(let i=0;i<9&&studio.auto;i++)for(let j=0;j<400&&studio.auto;j++)studio.update(1/30);Object.assign(studio.me,{x,d,yaw:Math.atan2(tx-x,td-d),pitch:Math.atan2(h-1.6,Math.hypot(tx-x,td-d))});run(60)}});
const shot=f=>p.screenshot({path:`${out}/${name}-${f}.png`,scale:'css'}),box=(await p.$('#view').then(e=>e.boundingBox())),st=()=>p.evaluate(()=>({art:studio.focus?.art?.id||null,cap:!document.getElementById('cap').hidden&&document.querySelector('#cap p').innerText.replace(/\n+/g,' | '),arrow:+studio.arrow.material.opacity.toFixed(2),cur:document.getElementById('view').style.cursor,walking:!!studio.auto,fov:0}));const ok=(c,m,v)=>{if(!c)bad.push(m+' '+JSON.stringify(v))};
await p.evaluate(()=>put(-.1,-3.0,-.1,1.2,1));const fx=box.width*(name=='phone'?.5:.56),fy=box.height*.72;
if(name!='phone'){await p.mouse.move(fx,fy);await p.evaluate(()=>run(20));let q=await st();ok(q.arrow>.7&&q.cur=='pointer','arrow on floor',q);await shot('arrow');
 await p.mouse.move(box.width*.5,box.height*.12);await p.evaluate(()=>run(40));q=await st();ok(q.arrow<.02&&q.cur=='grab','no arrow on ceiling',q)}
await tap(fx,fy);await p.evaluate(()=>run(6));{const q=await st();ok(q.walking&&q.arrow>.4,'tap lights the arrow and walks',q)}await p.evaluate(()=>run(300));
for(const [id,v,cap] of [['wall',[-.1,-3.3,-.6,1.4,-4.5],'Wailing Wall | by Baruch Hadaya'],['skyline',[-.2,-3.3,.4,1.4,-4.5],'Jerusalem skyline | by Baruch Hadaya'],['painting',[.02,3.42,1.86,1.5,3.62],'Baruch Hadaya, 1950–2017']]){
 await p.evaluate(v=>put(...v),v);await shot(id+'-0');const vis=await p.isVisible('#see-'+id);ok(vis,'badge '+id,0);if(!vis)continue;
 await p.click('#see-'+id);await p.evaluate(()=>run(330));let q=await st();ok(q.art==id&&q.cap==cap,'open '+id,q);await shot(id+'-1');
 if(id=='painting')await p.evaluate(()=>{studio.sayings.stop();document.getElementById('capclose').click()});else await tap(box.width/2,box.height*.4);await p.evaluate(()=>run(90));q=await st();ok(!q.art&&!q.cap,'closes '+id,q);
 await p.evaluate(v=>put(...v),v);const c=await p.evaluate(id=>{const a=studio.S.arts.find(a=>a.id==id),m=document.getElementById('see-'+id).getBoundingClientRect();return [m.x+m.width/2,m.y+m.height/2]},id);
 await tap(c[0],c[1]-60);await p.evaluate(()=>run(330));q=await st();ok(q.art==id,'tap on the piece '+id,q);await p.keyboard.press('Escape');if(id=='painting')await p.keyboard.press('Escape');await p.evaluate(()=>run(60));q=await st();ok(!q.art&&!q.cap,'escape '+id,q);
 await p.evaluate(v=>put(...v),v);await p.click('#see-'+id);await p.evaluate(()=>run(330));await p.click('#place-1');await p.evaluate(()=>run(400));q=await st();ok(!q.art&&!q.cap&&!q.walking,'leaving closes '+id,q)}
// the framed photograph below the painting opens larger
await p.evaluate(()=>{put(.02,3.42,1.86,1.35,3.64)});await tap(box.width/2,box.height/2);const gf=async n=>{ok(await p.isVisible('#art')&&/Baruch Hadaya.s grandfather/.test(await p.innerText('#art')),n+' opens with its caption',await p.innerText('#art'));await p.waitForFunction(()=>document.querySelector('#art img').naturalWidth>0);await shot(n);await p.keyboard.press('Escape');ok(!await p.isVisible('#art'),n+' closes',0)};await gf('photo');
await p.evaluate(()=>{put(.02,3.6,1.86,1.27,4.1)});await tap(box.width/2,box.height/2);await gf('drawing');
await p.evaluate(()=>document.getElementById('tour').click());await p.evaluate(()=>run(500));ok(await p.$$eval('.badge',b=>b.every(x=>x.hidden)),'badges hidden on tour',0);
console.log(name,JSON.stringify(bad));await b.close()};
await Promise.all([run('desk',{viewport:{width:1100,height:680}}),run('phone',devices['iPhone 13'])]);s.close()})()
