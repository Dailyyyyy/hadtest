const {chromium}=require('playwright'),serve=require('./serve.js');(async()=>{const s=await serve(__dirname+'/../web');const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:960,height:600}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://127.0.0.1:${s.address().port}/index.html`);await p.waitForFunction('window.studio',null,{timeout:50000});
console.log(await p.evaluate(()=>{window.requestAnimationFrame=()=>0;
const S=studio.S.solids,me=studio.me;let cross=[],far=[];const X=(a,b,s)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);const c=[s[0],s[1]],d=[s[2],s[3]];return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
const K=['ArrowUp','ArrowUp','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyD'];me.x=.5;me.d=1;
for(let i=0;i<4500;i++){if(i==3300){me.x=-2.5;me.d=-7.55} // the front door stays shut, so the street gets a walk of its own
const k=K[Math.random()*8|0];dispatchEvent(new KeyboardEvent('keydown',{code:k}));for(let j=0;j<14;j++){const a=[me.x,me.d];studio.update(1/30);const c=[me.x,me.d];for(const s of S)if(X(a,c,s))cross.push([...a,...c,...s].map(v=>+v.toFixed(2)))}dispatchEvent(new KeyboardEvent('keyup',{code:k}));const q=studio.pos(studio.nearest(me.x,me.d)),e=Math.hypot(q.x-me.x,q.d-me.d);if(e>.15)far.push([me.x,me.d,e].map(v=>+v.toFixed(2)))}
const u=[...new Set(far.map(String))];
// tour
document.getElementById('tour').click();const notes=[];let t=0;for(;t<36000;t++){studio.update(1/30);const n=document.getElementById('note').textContent;if(n!==notes[notes.length-1])notes.push(n);if(t>300&&document.getElementById('tour').textContent==='Guided tour')break}
return JSON.stringify({crossings:cross.length,cross:cross.slice(0,5),far:far.length,where:u.slice(0,25),tourSeconds:t/30,notes,end:[me.x,me.d]},null,1)}));await b.close();s.close()})()
