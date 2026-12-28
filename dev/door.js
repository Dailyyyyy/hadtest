// The front door stays shut unless it is clicked, and the hotspots of the door and the Zoola window: node dev/door.js
const {chromium,devices}=require('playwright'),serve=require('./serve.js'),fs=require('fs');(async()=>{const s=await serve(__dirname+'/../web'),out=__dirname+'/t_door';fs.mkdirSync(out,{recursive:true});
const run=async(name,o)=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await(await b.newContext(o)).newPage(),bad=[],ok=(x,m,v)=>{if(!x)bad.push(m+' '+JSON.stringify(v))};p.setDefaultTimeout(9000);p.on('pageerror',e=>bad.push('ERR '+e.message));
try{await p.goto(`http://127.0.0.1:${s.address().port}/index.html`);await p.waitForFunction('window.studio',null,{timeout:50000});
await p.evaluate(()=>{window.requestAnimationFrame=()=>0;window.top1=0;window.run=n=>{for(let i=0;i<n;i++){studio.update(1/30);top1=Math.max(top1,studio.S.door.open)}studio.render()};window.put=(x,d,tx,h,td)=>{if(studio.auto)throw Error("still walking");Object.assign(studio.me,{x,d,yaw:Math.atan2(tx-x,td-d),pitch:Math.atan2(h-1.6,Math.hypot(tx-x,td-d))});run(60);top1=0};window.key=(k,n)=>{dispatchEvent(new KeyboardEvent('keydown',{code:k}));run(n);dispatchEvent(new KeyboardEvent('keyup',{code:k}))}});
const st=()=>p.evaluate(()=>({x:+studio.me.x.toFixed(2),d:+studio.me.d.toFixed(2),open:+studio.S.door.open.toFixed(2),most:+top1.toFixed(2),walking:!!studio.auto})),shot=f=>p.screenshot({path:`${out}/${name}-${f}.png`,scale:'css'}),box=await p.$('#view').then(e=>e.boundingBox()),tap=(x,y)=>name=='phone'?p.touchscreen.tap(x,y):p.mouse.click(x,y);let q;
// walk into it from both sides: it stays shut, and one can stand right at it
for(const [n,d] of [['inside',-3.6],['outside',-6.4]]){await p.evaluate(d=>{put(-.15,d,-.15,1.5,-4.95);key('ArrowUp',90)},d);q=await st();ok(q.most==0&&Math.abs(Math.abs(q.d+4.95)-.2)<.03,'shut from '+n,q);await shot('1-'+n)}
// at the doorstep, look at the walls beside it
await p.evaluate(()=>put(-.1,-4.74,-.88,1.4,-4.4));await shot('2-left');await p.evaluate(()=>put(-.2,-4.74,.58,1.4,-4.4));await shot('2-right');q=await st();ok(q.most==0,'shut at the doorstep',q);
// click it, from both sides
for(const [n,d,s] of [['in',-6.4,1],['out',-3.6,-1]]){await p.evaluate(d=>put(-.15,d,-.15,1.5,-4.95),d);ok(await p.isVisible('#to-door'),'door badge '+n,0);await tap(box.width*.5,box.height*.3);await p.evaluate(()=>run(38));await shot('3-'+n);await p.evaluate(()=>run(300));q=await st();ok(q.most>.55&&q.open==0&&Math.sign(q.d+4.95)==s&&!q.walking,'click goes '+n+', shut behind',q);
 await p.evaluate(d=>put(-.15,d,-.15,1.5,-4.95),d);await p.click('#to-door');await p.evaluate(()=>run(340));q=await st();ok(Math.sign(q.d+4.95)==s&&q.open==0,'badge goes '+n,q)}
// stop half way: still shuts, and nobody is caught in it
await p.evaluate(()=>{put(-.15,-6.0,-.15,1.5,-4.95);document.getElementById('to-door').click();for(let i=0;i<400&&studio.me.d<-5.0;i++)run(1);key('ArrowDown',2);run(90)});q=await st();ok(q.open==0&&!q.walking,'stopped in the doorway',q);
// the places still work from the street, and a carving seen from inside keeps the door shut
await p.evaluate(()=>{put(-2.5,-7.55,-.35,2.1,-5.3);document.getElementById('place-1').click();run(500)});q=await st();ok(q.d>-4.2&&q.open==0,'street to entrance',q);await p.evaluate(()=>{top1=0;studio.viewArt(studio.S.arts[0]);run(420)});q=await st();ok(q.most==0,'carving',q);await p.evaluate(()=>{document.getElementById('capclose').click()});
// the window seat
for(const v of [[-.3,2.6,1.9,.9,4.1],[.02,3.42,1.86,1.27,3.62]]){await p.evaluate(v=>put(...v),v);ok(await p.isVisible('#to-zoola'),'zoola badge',v);await shot('4-zoola');await p.click('#to-zoola');await p.evaluate(()=>run(420));q=await st();ok(Math.abs(q.x-1.62)<.12&&Math.abs(q.d-3.42)<.12&&await p.isHidden('#to-zoola'),'sits in the window',q)}await shot('5-seat');
await p.evaluate(()=>{document.getElementById('place-10').click();run(420);put(.02,3.42,1.86,.75,3.62)});await tap(box.width*.42,box.height*.55);await p.evaluate(()=>run(420));q=await st();ok(Math.abs(q.x-2.36)<.02,'a click on the cushions sits down',q);
}catch(e){bad.push(e.message.slice(0,300))}console.log(name,JSON.stringify(bad));await b.close()};
await Promise.all([run('desk',{viewport:{width:1000,height:640}}),run('phone',devices['iPhone 13'])]);s.close()})()
