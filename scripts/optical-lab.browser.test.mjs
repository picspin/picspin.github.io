import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {existsSync} from 'node:fs';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
const chrome=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium-browser','/usr/bin/chromium'].find(x=>x&&existsSync(x));
const delay=n=>new Promise(r=>setTimeout(r,n));
test('browser: lunar clock, relighting, descent, spectrum, gallery and return', {timeout:68000,skip: !chrome&&!process.env.CI}, async t=>{
 assert.ok(chrome,'Browser CI requires runner Chrome');
 const home=(await readFile('src/home.html','utf8')).replaceAll('__BASE__','');
 const root=path.resolve('public');
 const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'};
 const app=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  if(pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(home);return}
  const p=path.resolve(root,'.'+pathname);
  if(!p.startsWith(root+path.sep)){res.writeHead(404);return res.end()}
  try{const bytes=await readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(bytes)}
  catch{res.writeHead(404);res.end()}
 }).listen(0,'127.0.0.1');
 t.after(()=>{app.closeAllConnections();app.close()});await once(app,'listening');
 const profile=await mkdtemp(path.join(tmpdir(),'picspin-'));
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank','--disable-background-networking','--disable-component-update','--no-first-run'],{stdio:['ignore','ignore','pipe']});
 let startup='';browser.stderr.on('data',chunk=>{startup=(startup+chunk.toString()).slice(-1800)});
 browser.on('error',()=>{});
 t.after(()=>{browser.kill();void rm(profile,{recursive:true,force:true}).catch(()=>{})});
 let port=0;
 for(let i=0;i<136;i++){
  try{port=Number((await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break}catch{await delay(180)}
 }
 assert.ok(port,'Chrome exposed CDP: '+startup);
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json')).json();
 const ws=new WebSocket(pages.find(o=>o.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
 t.after(()=>ws.close());
 let id=0;const pending=new Map,errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p[1](m.error):p[0](m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text)};
 const c=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,[r,j]);ws.send(JSON.stringify({id:n,method,params}))});
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});assert.equal(r.exceptionDetails,undefined,JSON.stringify(r.exceptionDetails));return r.result.value};
 const confirm=async expression=>{for(let i=0;i<65;i++){if(await ev(expression))return;await delay(100)}assert.fail(expression)};
 await c('Runtime.enable');
 const wide=process.env.QA_DESKTOP==='1';
 await c('Emulation.setDeviceMetricsOverride',{width:wide?1360:390,height:844,deviceScaleFactor:1,mobile:!wide});
 await c('Emulation.setTouchEmulationEnabled',{enabled:!wide});
 await c('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await c('Page.navigate',{url:'http://127.0.0.1:'+app.address().port+'/?hero=classic'});
 await confirm("document.querySelector('#lunar-surface')?.hidden===false && !!document.querySelector('#ocean-gl').dataset.ready");
 assert.equal(await ev("typeof Astronomy.MoonPhase"),'function','pinned ephemeris loaded locally');
 assert.equal(await ev("getComputedStyle(document.querySelector('#prism-act')).display"),'none');
 assert.equal(await ev("document.querySelector('#lunar-sound').getAttribute('aria-pressed')"),'false');
 const moon="(()=>{const c=document.querySelector('#lunar-surface'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let l=0,r=0;for(let y=70;y<360;y+=5)for(let x=38;x<395;x+=5){const v=d[(y*c.width+x)*4];if(x<215)l+=v;else r+=v}return l-r})()";
 const changeLight=n=>ev("(el=>{el.value="+n+";el.dispatchEvent(new Event('input'))})(document.querySelector('#lunar-angle'))");
 await changeLight(-90);assert.ok(await ev(moon)>30000);
 await changeLight(90);assert.ok(await ev(moon)<-30000);
 await ev("document.querySelector('#lunar-live').click()");
 assert.ok(await ev("document.querySelector('#moon-state').textContent!=='Light study'"));
 if(process.env.QA_SCREENSHOT){
  const ss=await c('Page.captureScreenshot',{format:'png'});await writeFile(process.env.QA_SCREENSHOT+'.moon.png',Buffer.from(ss.data,'base64'));
 }
 await changeLight(-70);
 const [cx,cy]=await ev("(()=>{const b=document.querySelector('.lunar-gesture').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()");
 if(wide){
  for(let i=0;i<3;i++)await c('Input.dispatchMouseEvent',{type:'mouseWheel',x:cx,y:cy,deltaX:0,deltaY:240});
 }else{
  const touch=d=>[{x:cx-d,y:cy,id:1},{x:cx+d,y:cy,id:2}];
  await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touch(22)});
  await c('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touch(76)});
  await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 await confirm("document.querySelector('#spectrum').dataset.act==='dive'");
 await confirm("document.querySelector('#spectrum').dataset.act==='prism'");
 assert.equal(await ev("getComputedStyle(document.querySelector('#lunar-act')).display"),'none');
 assert.equal(await ev("document.querySelector('.glass-housing').hasAttribute('data-webgl')"),true,'3D shader compiled');
 assert.equal(await ev("document.querySelectorAll('.lens-panel[data-open]').length"),0);
 assert.equal(await ev("[...document.querySelectorAll('.channel-ray')].every(p=>/^M[\\d. -]+ L[\\d. -]+$/.test(p.getAttribute('d')))"),true,'outgoing ray is a straight segment');
 if(process.env.GITHUB_ACTIONS==='true'){
   // JPEG of the empty public viewport only, to support review of shader and contrast.
   const {data}=await c('Page.captureScreenshot',{format:'jpeg',quality:38});
   for(const [i,line] of (data.match(/.{1,660}/g)||[]).entries())console.log('OPTICS_QA_JPEG '+i+' '+line);
 }
 await ev("document.querySelector('[data-mode=particle]').click()");
 assert.equal(await ev("document.querySelector('#spectrum').dataset.lightMode"),'particle');
 assert.equal(await ev("!!document.querySelector('.matrix-key')"),false,'Matrix has no separate UI');
 assert.equal(await ev("document.documentElement.scrollWidth===document.documentElement.clientWidth"),true);
 const gap=await ev("(()=>{const r=[...document.querySelectorAll('.beam-port')].map(x=>x.getBoundingClientRect()); return Math.min(...r.slice(1).map((p,i)=>p.top-r[i].top))})()");
 assert.ok(gap>=41,gap);
 assert.equal(await ev("document.querySelectorAll('.channel-band').length"),7);
 if(process.env.QA_SCREENSHOT){
   await ev("document.querySelector('[data-mode=wave]').click()");const {data}=await c('Page.captureScreenshot',{format:'png'});await writeFile(process.env.QA_SCREENSHOT,Buffer.from(data,'base64'));
 }
 const [x,y]=await ev("(()=>{const b=document.querySelector('.beam-port[href=\"#projects\"]').getBoundingClientRect();return [b.x+b.width*.44,b.y+b.height/2]})()");
 if(wide){
  await c('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await c('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
 }else{
  await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 await confirm("document.querySelector('#spectrum').hasAttribute('data-flight')");
 await delay(360);
 assert.equal(await ev("document.querySelector('#projects').hasAttribute('data-open')"),false,'let the flight finish first');
 await ev("document.querySelector('.beam-port[href=\"#broadcast\"]').click()");
 await confirm("document.querySelector('#broadcast').hasAttribute('data-open')");
 assert.equal(await ev("document.querySelectorAll('.lens-panel[data-open]').length"),1);
 assert.equal(await ev("document.querySelectorAll('#broadcast .channel-editorial img').length"),3);
 assert.equal(await ev("!!document.querySelector('#broadcast a[href=\"/blog/\"]') && !!document.querySelector('.header-blog[href=\"/blog/\"]')"),true);
 await ev("document.querySelector('#broadcast .back-to-lens').click()");
 await confirm("document.querySelectorAll('.lens-panel[data-open]').length===0");
 await ev("document.querySelector('.beam-port[href=\"#about\"]').click()");
 await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
 await delay(860);
 assert.equal(await ev("document.querySelectorAll('.lens-panel[data-open]').length"),0);
 await ev("document.querySelector('.beam-port[href=\"#about\"]').click()");
 await confirm("document.querySelector('#about').hasAttribute('data-open')");
 const photos=await ev(`Promise.all([...document.querySelectorAll('.personal-gallery img')].map(async img=>{
  const photo=new Image();photo.src=img.src;await photo.decode();return [photo.naturalWidth,photo.naturalHeight];
 }))`);
 assert.equal(photos.length,3);assert.deepEqual(photos.slice(1),[[1280,720],[960,1280]]);
 assert.equal(await ev("[...document.querySelectorAll('.personal-gallery img')].every(img=>getComputedStyle(img).objectFit==='contain')"),true);
 assert.match(await ev("document.querySelector('#about').innerText"),/Radiohead/);
 await ev("document.querySelector('#about .back-to-lens').click()");
 const before=await ev("document.querySelector('.channel-ray').getAttribute('d')");
 await ev("document.querySelector('.lens-grab').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
 await confirm("document.querySelector('.channel-ray').getAttribute('d')!=="+JSON.stringify(before));
 await ev("document.querySelector('#lens-motion').click()");
 await confirm("document.documentElement.hasAttribute('data-prism-quiet')");
 const pathBefore=await ev("document.querySelector('#incoming').getAttribute('d')");
 await ev("document.querySelector('.lunar-back').click()");
 await confirm("document.querySelector('#spectrum').dataset.act==='moon'");
 await changeLight(92);
 await ev("document.querySelector('.lunar-dive').click()");
 await confirm("document.querySelector('#spectrum').dataset.act==='prism'");
 assert.notEqual(await ev("document.querySelector('#incoming').getAttribute('d')"),pathBefore,'light direction survives descent and changes the traced beam');
 assert.deepEqual(errors,[]);
});
