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
test('browser: lunar prism, straight rays, tidal motion, wave/photon switch and mobile detector', {timeout:68000,skip: !chrome&&!process.env.CI}, async t=>{
 assert.ok(chrome,'Browser CI requires runner Chrome');
 const home=(await readFile('src/home.html','utf8')).replaceAll('__BASE__','');
 const root=path.resolve('public');
 const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'};
 const app=createServer(async(req,res)=>{
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(home);return}
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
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
 await c('Page.navigate',{url:'http://127.0.0.1:'+app.address().port+'/'});
 await confirm("document.querySelectorAll('.channel-ray').length===7 && !!document.querySelector('.lunar-tide')");
 assert.equal(await ev("document.querySelector('.glass-housing').hasAttribute('data-webgl')"),true,'3D shader compiled');
 assert.equal(await ev("document.querySelectorAll('.lens-panel[data-open]').length"),0);
 assert.equal(await ev("[...document.querySelectorAll('.channel-ray')].every(p=>/^M[\\d. -]+ L[\\d. -]+$/.test(p.getAttribute('d')))"),true,'outgoing ray is a straight segment');
 if(process.env.GITHUB_ACTIONS==='true'){
   // JPEG of the empty public viewport only, to support review of shader and contrast.
   const {data}=await c('Page.captureScreenshot',{format:'jpeg',quality:38});
   for(const [i,line] of (data.match(/.{1,660}/g)||[]).entries())console.log('OPTICS_QA_JPEG '+i+' '+line);
 }
 const pix="(()=>{const c=document.querySelector('.lunar-tide'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,s=0;for(let i=3;i<d.length;i+=4){n+=d[i]>10;s=(s+d[i]*(i%1097))>>>0}return [n,s]})()";
 const a=await ev(pix);
 assert.ok(a[0]>400,JSON.stringify(a));
 await confirm('('+pix+')[1]!=='+a[1]);
 await ev("document.querySelector('[data-mode=particle]').click()");
 assert.equal(await ev("document.querySelector('#spectrum').dataset.lightMode"),'particle');
 assert.equal(await ev("!!document.querySelector('.matrix-key')"),false,'Matrix has no separate UI');
 assert.equal(await ev("document.documentElement.scrollWidth===document.documentElement.clientWidth"),true);
 const gap=await ev("(()=>{const r=[...document.querySelectorAll('.beam-port')].map(x=>x.getBoundingClientRect()); return Math.min(...r.slice(1).map((p,i)=>p.top-r[i].top))})()");
 assert.ok(gap>=41,gap);
 await confirm("!!document.querySelector('.lunar-disc').naturalWidth");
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
 await confirm('new Promise(resolve=>{const a='+pix+';setTimeout(()=>resolve(JSON.stringify(a)===JSON.stringify('+pix+')),250)})');
 const still=await ev(pix);
 await confirm("!document.querySelector('#lunar-surface').hidden");
 const moonPixels="(()=>{const c=document.querySelector('#lunar-surface'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let l=0,r=0;for(let y=55;y<250;y+=3)for(let x=28;x<292;x+=3){const v=d[(y*c.width+x)*4];if(x<160)l+=v;else r+=v}return l-r})()";
 assert.ok(await ev(moonPixels)>3000,'Moon starts illuminated from the left');
 await ev("(()=>{const range=document.querySelector('#lunar-angle');range.value=75;range.dispatchEvent(new Event('input',{bubbles:true}));})()");
 await confirm('('+moonPixels+') < -3000');
 assert.notDeepEqual(await ev(pix),still,'silver reflection follows the light even with motion off');
 const [mx,my]=await ev("(()=>{const b=document.querySelector('.moon-drag').getBoundingClientRect();return [b.x+b.width*.75,b.y+b.height*.37]})()");
 if(wide){
  await c('Input.dispatchMouseEvent',{type:'mousePressed',x:mx,y:my,button:'left',clickCount:1});
  await c('Input.dispatchMouseEvent',{type:'mouseMoved',x:mx-142,y:my,buttons:1});
  await c('Input.dispatchMouseEvent',{type:'mouseReleased',x:mx-142,y:my,button:'left',clickCount:1});
 }else{
  await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:mx,y:my}]});
  await c('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx-142,y:my}]});
  await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 await confirm('('+moonPixels+') > 3000');
 assert.deepEqual(errors,[]);
});
