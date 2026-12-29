// Sitting down in the Zoola, looking both ways and getting up again: node dev/seat.js. Pictures go to dev/t_seat.
const {chromium,devices}=require('playwright'),serve=require('./serve.js'),fs=require('fs');(async()=>{const s=await serve(__dirname+'/../web'),out=__dirname+'/t_seat';fs.mkdirSync(out,{recursive:true});
const run=async(name,o)=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await(await b.newContext(o)).newPage(),bad=[],ok=(x,m,v)=>{if(!x)bad.push(m+' '+JSON.stringify(v))};p.setDefaultTimeout(9000);p.on('pageerror',e=>bad.push('ERR '+e.message));p.on('console',m=>/WebGL|THREE/.test(m.text())&&m.type()=='error'&&bad.push(m.text().slice(0,300)));
try{await p.goto(`http://127.0.0.1:${s.address().port}/index.html`);await p.waitForFunction('window.studio',null,{timeout:50000});
await p.evaluate(()=>{window.requestAnimationFrame=()=>0;const n=studio.S.nook,top=d=>{const q=(d-n.d)/(n.w/2);return Math.abs(q)<1?n.h1-n.r+n.r*Math.sqrt(1-q*q):0};window.hits=0;window.run=k=>{for(let i=0;i<k;i++){const x=studio.me.x;studio.update(1/30);const m=studio.me;if((x-n.x)*(m.x-n.x)<=0&&m.x!=x&&m.eye>top(m.d)-.06)hits++;}studio.render()};
 window.put=(x,d,tx,h,td)=>Object.assign(studio.me,{x,d,yaw:Math.atan2(tx-x,td-d),pitch:Math.atan2(h-1.6,Math.hypot(tx-x,td-d))});
 window.find=(f)=>{const w=document.getElementById('view'),e=[];for(let y=10;y<w.clientHeight;y+=8)for(let x=10;x<w.clientWidth;x+=8){const h=studio.pick({clientX:x,clientY:y});if(h&&f(h)&&document.elementFromPoint(x,y)==w)e.push([x,y])}return e[Math.floor(e.length/2)]}});
const touch=name=='phone',tap=c=>touch?p.touchscreen.tap(...c):p.mouse.click(...c),go=n=>p.evaluate(n=>run(n),n),shot=f=>p.screenshot({path:`${out}/${name}-${f}.png`,scale:'css'}),st=()=>p.evaluate(()=>({x:+studio.me.x.toFixed(2),d:+studio.me.d.toFixed(2),eye:+studio.me.eye.toFixed(2),seat:studio.seat?.s?.id||null,walking:!!studio.auto,bar:!document.getElementById('sit').hidden,hits}));let q;
// from the place at the window: both seats can be clicked
for(const id of ['left','right']){await p.click('#place-12');await go(420);q=await st();ok(Math.abs(q.x-1.62)<.06&&!q.seat&&q.bar,'at the window, with a way back',q);ok(await p.isVisible('#to-seat-'+id),'badge '+id,0);if(id=='left')await shot('0-window');
 const c=await p.evaluate(id=>find(h=>h.seat?.id==id),id);ok(c,'seat in view '+id,0);if(!c)continue;if(!touch){await p.mouse.move(...c);await go(40);ok(await p.evaluate(id=>studio.glow.list.find(l=>l.target.id==id).on.value>.95,id),'seat lights '+id,0);if(id=='right')await shot('0-hover')}
 await tap(c);await go(20);await shot(id+'-1way');await go(120);q=await st();ok(q.seat==id&&q.x==2.36&&q.eye==.74&&q.bar,'sits '+id,q);await shot(id+'-2studio');
 await p.click('#sitview');await go(90);await shot(id+'-3window');ok((await p.innerText('#sitview'))=='Studio view','label',0);
 await p.click('#situp');await go(70);if(id=='left')await shot('left-4back');await go(330);q=await st();const y=await p.evaluate(()=>Math.sin(studio.me.yaw));ok(!q.seat&&!q.bar&&!q.walking&&q.x<.2&&q.eye>1.55&&y>.9,'back in the studio '+id,[q,y]);if(id=='left')await shot('left-5studio')}
// and from the window without sitting
await p.click('#place-12');await go(420);await p.click('#situp');await go(300);q=await st();ok(q.x<.2&&!q.bar&&!q.walking,'back without sitting',q);
// by the button; swap seats; walk off by a click on the floor, a place, the arrow keys, Escape
const sitBy=async()=>{await p.click('#place-12');await go(420);await p.click('#to-seat-right');await go(120)};
await sitBy();q=await st();ok(q.seat=='right','button sits',q);{const c=await p.evaluate(()=>find(h=>h.seat?.id=='left'));if(c){await tap(c);await go(120);q=await st();ok(q.seat=='left','swaps',q)}}
await sitBy();{const c=await p.evaluate(()=>find(h=>h.floor));ok(c,'floor in view',0);if(c){await tap(c);await go(400);q=await st();ok(!q.seat&&q.x<1.7&&!q.walking&&q.eye>1.55,'walks off',q)}}
await sitBy();{const c=await p.evaluate(()=>find(h=>h.art?.id=='book'));if(c){await tap(c);await go(400);q=await p.evaluate(()=>studio.focus?.art?.id);ok(q=='book','book from the seat',q)}else ok(touch,'book in view',0)}
await sitBy();await p.click('#place-2');await go(700);q=await st();ok(!q.seat&&!q.walking&&q.d<-3,'a place',q);
if(!touch){await sitBy();await p.keyboard.down('ArrowUp');await go(2);await p.keyboard.up('ArrowUp');await go(120);q=await st();ok(!q.seat&&q.x<1.75,'arrow key',q);await sitBy();await p.keyboard.press('Escape');await go(120);q=await st();ok(!q.seat,'escape',q);
 await sitBy();const y=await p.evaluate(()=>studio.me.yaw);await p.mouse.move(400,200);await p.mouse.down();await p.mouse.move(600,220,{steps:5});await p.mouse.up();await go(60);q=await st();ok(q.seat=='right'&&Math.abs(await p.evaluate(()=>studio.me.yaw)-y)>.15,'drag looks around',q)
 // straight from the room
 await p.click('#place-11');await go(500);const c=await p.evaluate(()=>find(h=>h.seat));ok(c,'seat from the room',0);if(c){await tap(c);await go(400);q=await st();ok(q.seat,'sits from the room',q)}}
await sitBy();await p.click('#tour');await go(900);q=await st();ok(!q.seat&&q.x<1.3,'tour from the seat',q);
q=await st();ok(q.hits==0||name=='calm','head stays under the arch',q)}catch(e){bad.push('STOP '+e.message.slice(0,300))}console.log(name,JSON.stringify(bad));await b.close()};
const D={viewport:{width:1100,height:680}};await Promise.all([run('desk',D),run('phone',devices['iPhone 13']),run('calm',{...D,reducedMotion:'reduce'})]);s.close()})();
