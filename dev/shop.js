// Opens each showcase like a visitor, on a desktop and a phone, and checks every piece.
const {chromium,devices}=require('playwright'),serve=require('./serve.js'),fs=require('fs');(async()=>{const s=await serve(__dirname+'/../web');const out=__dirname+'/t_shop';fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
const run=async(name,opt,kase='W1')=>{name+='-'+kase;const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await(await b.newContext(opt)).newPage();const bad=[];p.on('pageerror',e=>bad.push('ERR '+e.message));p.on('response',r=>r.status()>=400&&bad.push(r.status()+' '+r.url()));
await p.goto(`http://127.0.0.1:${s.address().port}/index.html`);await p.waitForFunction('window.studio',null,{timeout:50000});
await p.evaluate(k=>{window.requestAnimationFrame=()=>0;window.run=n=>{for(let i=0;i<n;i++)studio.update(1/30);studio.render()};const q=studio.places.find(q=>q.kase==k);Object.assign(studio.me,{x:q.x-.6,d:q.d,yaw:q.yaw,pitch:q.pitch});run(2)},kase);
const shot=f=>p.screenshot({path:`${out}/${name}-${f}.png`,scale:'css'});await shot('0tag');
await p.click('#tag');await p.evaluate(()=>run(400));await p.waitForTimeout(150);await p.evaluate(()=>run(90));await shot('1list');
const rows=await p.$$eval('#shop .row',r=>r.map(x=>x.dataset.id));const res=[];const dots=await p.$$eval('#marks i',r=>r.map(x=>x.dataset.id));if(rows.some(r=>!dots.includes(r)))bad.push('no marker');
// tap each marker in the 3D view
for(let i=0;i<dots.length;i++){const m=await p.evaluate(i=>{const a=document.querySelectorAll('#marks i')[i].getBoundingClientRect();return [a.x+a.width/2,a.y+a.height/2]},i);await p.mouse.click(...m);await p.evaluate(()=>run(90));
 const h=await p.evaluate(()=>[studio.shop.item?.id,document.querySelector('#shop .buy')?.href,document.querySelector('#marks i.on')&&!document.querySelector('#marks i.on').hidden]);if(h[0]!==dots[i]||!h[2])bad.push(`marker ${i} ${dots[i]} opened ${h}`);if(!h[1]?.endsWith('/products/'+(dots[i]=='baby-heart'?'heart':dots[i])))bad.push('link '+h[1]);res.push(h[1]);if([1,7,9,16].includes(i)){await p.waitForTimeout(150);await shot('2item'+i)}
 await p.keyboard.press('Escape');await p.evaluate(()=>run(90))}
for(const q of kase=='W2'?await p.evaluate(async()=>(await import('./products.js')).SHOWCASES.W2.unlisted):[])if(await p.evaluate(q=>{const c=studio.S.cases.find(c=>c.id=='W2');return studio.shop.hit(...q,c.hh/c.w)},q))bad.push('unlisted '+q);
for(const id of rows){await p.click(`.row[data-id="${id}"]`);if(await p.evaluate(()=>studio.shop.item?.id)!==id)bad.push('row '+id);const n=await p.$$eval('#shop .thumbs button',b=>b.length);if(n)await p.click(`#shop .thumbs button:nth-child(${n})`);await p.waitForFunction(()=>{const i=document.querySelector('#shop .big');return i.complete&&i.naturalWidth>0});await p.click('#shop .back')}
await p.click('#shopclose');await p.evaluate(()=>run(90));const end=await p.evaluate(()=>[studio.shop.kase,document.getElementById('shop').hidden,document.querySelectorAll('#marks i').length]);await shot('3closed');
console.log(name,JSON.stringify({pieces:rows.length,markers:dots.length,bad,end,links:res.length},null,1));await b.close()};
const D={viewport:{width:1100,height:680}},F=devices['iPhone 13'];await Promise.all([run('desk',D),run('phone',F),run('desk',D,'W2'),run('phone',F,'W2')]);s.close()})()
