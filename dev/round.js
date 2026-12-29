// The walk round the Cardo: every place can be reached on foot, nobody passes a wall, the floor under the feet is smooth, and the stairs change the level. node dev/round.js
const {chromium}=require('playwright'),serve=require('./serve.js');(async()=>{const s=await serve(__dirname+'/../web');const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:640,height:400}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(`http://127.0.0.1:${s.address().port}/index.html`);await p.waitForFunction('window.studio?.walk',null,{timeout:50000});
const r=await p.evaluate(async()=>{window.requestAnimationFrame=()=>0;const {me,walk,maps,places}=studio,out={places:[],cross:[],jumps:[],levels:[],stuck:[]};
const X=(a,b,s)=>{const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);const c=[s[0],s[1]],d=[s[2],s[3]];return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
for(const q of places)if(q.far){const n=studio.pos(studio.nearest(q.x,q.d,q.lv));out.places.push([q.name,+Math.hypot(n.x-q.x,n.d-q.d).toFixed(2),n.lv===q.lv])}
document.getElementById('round').click();let t=0,h=null,lv=me.lv,notes=[],far=0;const t0=performance.now();
for(;t<30*520;t++){const a=[me.x,me.d],l=me.lv;studio.update(1/30);const c=[me.x,me.d],g=walk.ground(me.x,me.d,me.lv);far+=Math.hypot(c[0]-a[0],c[1]-a[1]);
 if(l===me.lv)for(const s of maps.L[l].segs)if(X(a,c,s))out.cross.push([...a,l].map(v=>+v.toFixed(2)));
 if(h!==null&&Math.abs(g-h)>.09)out.jumps.push([me.x,me.d,me.lv,g-h].map(v=>+v.toFixed(2)));h=g;if(me.lv!==lv){lv=me.lv;out.levels.push([me.x,me.d,lv].map(v=>+v.toFixed(2)))}
 const n=document.getElementById('note').textContent;if(n!==notes[notes.length-1])notes.push(n);if(t>300&&document.getElementById('round').textContent==='Cardo walk'&&!studio.auto)break;if(t%300===0)await new Promise(r=>setTimeout(r))}
out.seconds=t/30;out.metres=+far.toFixed(1);out.notes=notes;out.end=[me.x,me.d,me.lv].map(v=>+v.toFixed(2));out.ms=Math.round(performance.now()-t0);out.crossings=out.cross.length;out.cross=out.cross.slice(0,6);out.jumps=out.jumps.slice(0,12);
// free walking with the keys on both levels
const K=['ArrowUp','ArrowUp','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyD'];let bad=0,where=[];for(const q of places.filter(q=>q.far))for(let i=0;i<40;i++){if(!i)Object.assign(me,{x:q.x,d:q.d,lv:q.lv});const k=K[Math.random()*8|0];dispatchEvent(new KeyboardEvent('keydown',{code:k}));for(let j=0;j<16;j++){const a=[me.x,me.d],l=me.lv;studio.update(1/30);if(l===me.lv)for(const s of maps.L[l].segs)if(X(a,[me.x,me.d],s)){bad++;where.push([q.name,...a,l].map(v=>v.toFixed?+v.toFixed(2):v))}}dispatchEvent(new KeyboardEvent('keyup',{code:k}));const n=studio.pos(studio.nearest(me.x,me.d,me.lv));if(Math.hypot(n.x-me.x,n.d-me.d)>.2)out.stuck.push([q.name,me.x,me.d,me.lv].map(v=>v.toFixed?+v.toFixed(1):v))}
out.keysThroughWalls=bad;out.where=where.slice(0,6);out.stuck=[...new Set(out.stuck.map(String))].slice(0,12);return out});
console.log(JSON.stringify(r,null,1).replace(/\n\s{3,}/g,' '),'errors',errs);await b.close();s.close();
const ok=!errs.length&&!r.crossings&&!r.keysThroughWalls&&!r.jumps.length&&r.levels.length===2&&r.places.every(p=>p[1]<.25&&p[2]);console.log(ok?'round: all good':'round: PROBLEMS');process.exit(ok?0:1)})();
