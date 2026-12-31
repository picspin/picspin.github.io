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
test('browser: graybox camera, four solar phases, scene continuity, deep link, history and fallback', {timeout:210000,skip: !chrome&&!process.env.CI}, async t=>{
 assert.ok(chrome,'Browser CI requires runner Chrome');
 const home=(await readFile('src/home.html','utf8')).replaceAll('__BASE__','');
 const root=path.resolve('public');
 const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'};
 const app=createServer(async(req,res)=>{
  if(new URL(req.url,'http://127.0.0.1').pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(home);return}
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
 let id=0;const pending=new Map,errors=[],shaderErrors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p[1](m.error):p[0](m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);
 else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'){
 const message=m.params.args.map(a=>a.value??a.description).join(' ');
 if(/shader error|VALIDATE_STATUS|ShaderMaterial/i.test(message))shaderErrors.push(message);
 }
 else if(m.method==='Log.entryAdded'&&/shader error|VALIDATE_STATUS|ShaderMaterial/i.test(m.params.entry.text))shaderErrors.push(m.params.entry.text);};
 const c=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,[r,j]);ws.send(JSON.stringify({id:n,method,params}))});
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});assert.equal(r.exceptionDetails,undefined,JSON.stringify(r.exceptionDetails));return r.result.value};
 const confirm=async (expression,ms=14000)=>{const deadline=Date.now()+ms;do{if(await ev(expression))return;await delay(100)}while(Date.now()<deadline);assert.fail(expression+' '+JSON.stringify(await ev("({...document.querySelector('.hero3d')?.dataset})")))};

 await c('Runtime.enable');await c('Page.enable');await c('Log.enable');
 const wide=process.env.QA_DESKTOP==='1';
 await c('Emulation.setDeviceMetricsOverride',{width:wide?(process.env.QA_COMPACT?920:1360):390,height:process.env.QA_COMPACT?690:844,deviceScaleFactor:1,mobile:!wide});
 await c('Emulation.setTouchEmulationEnabled',{enabled:!wide});
 if(process.env.QA_RELEASE){
  const rootUrl='http://127.0.0.1:'+app.address().port+'/';
  await c('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await c('Page.navigate',{url:rootUrl});
  await confirm("document.querySelector('.hero3d')?.dataset.p==='0'");
  assert.equal(await ev("document.querySelector('.hero3d').dataset.moonAlbedo"),'world');
  assert.ok(await ev(`['.hero3d__title','#hero-p','#hero-light','#hero-stop'].every(sel=>!document.querySelector(sel).getClientRects().length)`));
  assert.ok(await ev("document.querySelector('#hero-go').getBoundingClientRect().width>20"));
  const shot=async label=>{if(process.env.QA_SCREENSHOT){const {data}=await c('Page.captureScreenshot',{format:'png'});await writeFile(process.env.QA_SCREENSHOT+'-'+label+'.png',Buffer.from(data,'base64'));}};
  await shot('orbit');
  const sun=await ev("document.querySelector('.hero3d').dataset.light");
  await ev("document.querySelector('.hero3d__viewport').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))");
  assert.notEqual(await ev("document.querySelector('.hero3d').dataset.light"),sun);
  await ev("document.querySelector('.hero3d__settings summary').click()");
  assert.ok(await ev("document.querySelector('#hero-sound').getBoundingClientRect().width>20"));
  await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
  assert.ok(await ev("!document.querySelector('.hero3d__settings').open"));
  await ev("document.querySelector('#hero-go').click()");
  await confirm("document.querySelector('.hero3d').dataset.p==='1'");
  assert.ok(await ev("Number(document.querySelector('.hero3d').dataset.entryError)<.001"));
  assert.deepEqual(await ev(`[...document.querySelectorAll('.hero3d__links a')].map(a=>a.hash)`),['#about','#projects','#lab','#science','#broadcast','#cv','#ask']);
  assert.ok(await ev(`Array.from(document.querySelectorAll('.hero3d__links a')).every(a=>{
   const r=a.getBoundingClientRect();return document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2)?.closest('a')===a;
  })`),'all seven cards accept clicks');
  await shot('surface');
  await ev("document.querySelector('.hero3d__links a[href=\"#projects\"]').click()");
  await confirm("location.hash==='#projects' && document.querySelector('#projects').hasAttribute('data-open')");
  await ev("history.back()");await confirm("location.hash==='#spectrum' && !document.querySelector('#projects').hasAttribute('data-open')");
  await ev("history.back()");await confirm("!location.hash && document.querySelector('.hero3d').dataset.p==='0'");
  await c('Page.navigate',{url:rootUrl+'?direct=1#writing'});
  await confirm("document.querySelector('#broadcast')?.hasAttribute('data-open')");
  await c('Page.navigate',{url:rootUrl+'?hero=classic'});
  await confirm("document.querySelector('#spectrum')?.dataset.act==='moon' && !document.querySelector('.hero3d')");
  await c('Page.addScriptToEvaluateOnNewDocument',{source:`const original=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==='webgl2')return null;return original.call(this,type,...args);};`});
  await c('Page.navigate',{url:rootUrl+'?fallback=1'});
  await confirm("document.querySelector('#spectrum')?.dataset.act==='moon' && !document.querySelector('.hero3d')");
  assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
  return;
 }
 const url='http://127.0.0.1:'+app.address().port+'/?hero=3d&debug=1';
 await c('Page.navigate',{url});
 const attr=k=>ev("document.querySelector('.hero3d')?.dataset."+k);
 await confirm("document.querySelector('.hero3d')?.dataset.p==='0'");
 assert.equal(await ev("document.querySelectorAll('#spectrum canvas').length"),5,'only one Three canvas, plus a 2D sampler and inert legacy canvases');
 assert.equal(await ev("document.querySelectorAll('.hero3d__viewport canvas').length"),1);
 assert.equal(await attr('moonAlbedo'),'world','existing lunar-world texture loaded');assert.deepEqual(shaderErrors,[]);
 const scrub=x=>ev("(e=>{e.value="+x+"; e.dispatchEvent(new Event('input'))})(document.querySelector('#hero-p'))");
 const phase=value=>ev("(e=>{e.value='"+value+"';e.dispatchEvent(new Event('change'))})(document.querySelector('#hero-light'))");
 const shot=async label=>{if(process.env.QA_SCREENSHOT){const {data}=await c('Page.captureScreenshot',{format:'png'});await writeFile(process.env.QA_SCREENSHOT+'-'+label+'.png',Buffer.from(data,'base64'));}};
 let maxError=0;const phases=new Set(),surfacePaths=new Set();
 for(const scene of ['q1','new','full','q3']){
  await scrub(0);await phase(scene);await shot('orbit-'+scene);
  for(const value of [0,.25,.5,.75,.88,.96,1,.88,.75,.5,.25,0]){
   await scrub(value);
   assert.ok(Math.abs(Number(await attr('p'))-value)<1e-7);
   const err=Number(await attr('entryError'));
   maxError=Math.max(maxError,err);assert.ok(err<1,scene+' '+value+': '+err);
   if(value===1){
    phases.add(await attr('incidence'));
    surfacePaths.add(await ev("document.querySelector('.hero3d [data-ray=\"3\"] .channel-ray').getAttribute('d')"));
    await shot('surface-'+scene);
   }
   if(scene==='q1' &&[0,.25,.5,.75,.88,.96,1].includes(value))await shot('p'+(value*100));
  }
 }
 assert.equal(phases.size,4,'phase changes prism-local incidence');
 assert.equal(surfacePaths.size,4,'the physical ray changes the visible path');
 console.log('Maximum light-entry alignment error:', maxError.toFixed(6),'CSS px');
 await scrub(0);await phase('q1');await scrub(1);
 const startTime=Number(await attr('beamTime'));
 await confirm(`Number(document.querySelector('.hero3d').dataset.beamTime)>${startTime}+.09`);
 assert.equal(await attr('p'),'1','ambient motion leaves the camera unchanged');
 await ev("document.querySelector('#hero-stop').click()");
 const still=[await attr('frame'),await attr('beamTime')];
 await delay(160);assert.deepEqual([await attr('frame'),await attr('beamTime')],still,'pause stops ambient rendering');
 await shot('detail');
 await ev("document.querySelector('#hero-stop').click()");
 await confirm(`Number(document.querySelector('.hero3d').dataset.beamTime)>${Number(still[1])}+.06`);
 await scrub(0);await phase('now');
 const [cx,cy]=await ev("(()=>{const b=document.querySelector('.hero3d__viewport').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height*.37]})()");
 const bearing=await attr('light'),beforeIncidence=await attr('incidence');
 if(wide){
  await c('Input.dispatchMouseEvent',{type:'mousePressed',x:cx,y:cy,button:'left',buttons:1,clickCount:1});
  await c('Input.dispatchMouseEvent',{type:'mouseMoved',x:cx+48,y:cy-34,button:'none',buttons:1});
  await confirm("document.querySelector('#hero-light').value === 'manual'");
  await c('Input.dispatchMouseEvent',{type:'mouseReleased',x:cx+48,y:cy-34,button:'left',clickCount:1});
 }else{
  const pt=(dx,dy)=>[{x:cx+dx,y:cy+dy,id:1}];
  await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(0,0)});
  await c('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(46,-36)});
  await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 assert.notEqual(await attr('light'),bearing,'drag moves sun in the 3D scene');
 assert.equal(await ev("document.querySelector('#hero-light').value"),'manual');
 const locked=await attr('light'),incidence=await attr('incidence');
 assert.notEqual(incidence,beforeIncidence);
 await scrub(.85);assert.equal(await attr('light'),locked);assert.equal(await attr('incidence'),incidence);await scrub(0);
 if(wide){
  await c('Input.dispatchMouseEvent',{type:'mousePressed',x:cx,y:cy,button:'left',clickCount:2});
  await c('Input.dispatchMouseEvent',{type:'mouseReleased',x:cx,y:cy,button:'left',clickCount:2});
 }else{
  const pts=d=>[{x:cx-d,y:cy,id:1},{x:cx+d,y:cy,id:2}];
  await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pts(22)});
  await c('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pts(96)});
  await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 await confirm("Number(document.querySelector('.hero3d').dataset.p)>.12");
 await ev("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))");
 const frozen=await attr('frame');await delay(135);assert.equal(await attr('frame'),frozen);
 await ev("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");
 await confirm("document.querySelector('.hero3d').dataset.state==='surface'",50000);
 const shapes=await ev(`[...document.querySelectorAll('.hero3d .channel-ray')].map(e=>e.getAttribute('d'))`);
 assert.equal(shapes.length,7);assert.ok(shapes.every(path=>path.startsWith('M')&&path.includes(' C')));
 await ev("document.querySelector('.hero3d [data-mode=particle]').click()");
 assert.equal(await attr('lightMode'),'particle');
 await shot('particle');
 await ev("document.querySelector('.hero3d [data-mode=wave]').click()");
 assert.equal(await attr('lightMode'),'wave');
 assert.equal(await ev("location.hash"),'#spectrum');
 const ports=await ev(`[...document.querySelectorAll('.hero3d__links a')].map(a=>{
  const b=a.getBoundingClientRect(),x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
  return {x,y,top:b.top,bottom:b.bottom,hit:document.elementFromPoint(x,y)?.closest('a')===a,
          nm:a.querySelector('small').textContent,hash:a.hash};
 })`);
 assert.deepEqual(ports.map(x=>x.nm),[650,610,575,535,500,460,420].map(n=>n+' nm'));
 assert.deepEqual(ports.map(x=>x.hash),['#about','#projects','#lab','#science','#broadcast','#cv','#ask']);
 for(let i=0;i<7;i++){assert.ok(ports[i].hit,'channel '+i+' available');if(i)assert.ok(ports[i].top>ports[i-1].bottom,'channels do not overlap');}
 // A hit on the spectral ribbon, not its DOM card, must start the same transition.
 const [x,y]=await ev(`(()=>{const e=document.querySelector('.hero3d [data-ray="1"] .channel-hit');
  const p=e.getPointAtLength(e.getTotalLength()*.93),b=e.ownerSVGElement.getBoundingClientRect();
  return [p.x+b.left,p.y+b.top];})()`);
 assert.equal(await ev(`document.elementFromPoint(${x},${y})?.closest('[data-ray]')?.dataset.ray`),'1');
 if(wide){
  await c('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await c('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
 }else{
  await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 assert.equal(await ev("document.querySelector('.hero3d').hasAttribute('data-flight')"),true);
 assert.equal(await ev("document.querySelector('#projects').hasAttribute('data-open')"),false,'panel waits for the selection to arrive');
 if(process.env.QA_SCREENSHOT){
  await ev(`(()=>{const a=document.querySelector('.hero3d__flight').getAnimations()[0];a.pause();a.currentTime=380})()`);
  await shot('flight');await ev("document.querySelector('.hero3d__flight').getAnimations()[0]?.play()");
 }
 await confirm("document.querySelector('#projects').hasAttribute('data-open')");
 await ev("history.back()");await confirm("!document.querySelector('#projects').hasAttribute('data-open') && location.hash==='#spectrum'");
 await ev("history.back()");await confirm("!location.hash && Number(document.querySelector('.hero3d').dataset.p)<.02");
 await c('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await delay(100);await ev("document.querySelector('#hero-go').click()");
 assert.equal(await attr('p'),'1');
 const readRender=()=>ev(`(()=>{const {frame,beamTime}=document.querySelector('.hero3d').dataset;return {frame:Number(frame),beamTime}})()`);
 const layoutTurn=()=>ev(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))`);
 const atEntry=await readRender();
 // Instant navigation still scrolls into view. Let viewport observers finish any static draw
 // before checking idle frames, but require the beam clock to be frozen throughout.
 await layoutTurn();
 const settled=await readRender();
 assert.equal(settled.beamTime,atEntry.beamTime,'reduced motion freezes the beam during entry layout');
 await delay(250);
 assert.deepEqual(await readRender(),settled,'reduced motion leaves the settled scene idle');
 // A real viewport change must still repaint the static scene without advancing the beam.
 const width=wide?(process.env.QA_COMPACT?920:1360):390;
 const height=process.env.QA_COMPACT?690:844;
 await c('Emulation.setDeviceMetricsOverride',{width:width+16,height,deviceScaleFactor:1,mobile:!wide});
 await confirm(`Number(document.querySelector('.hero3d').dataset.frame)>${settled.frame}`);
 assert.equal((await readRender()).beamTime,atEntry.beamTime,'static resize must not restart ambient motion');
 await c('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:!wide});
 await layoutTurn();
 await ev("document.querySelector('.hero3d__links a[href=\"#projects\"]').click()");
 assert.equal(await ev("document.querySelector('#projects').hasAttribute('data-open') && !document.querySelector('.hero3d').hasAttribute('data-flight')"),true);
 await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");assert.equal(await attr('p'),'1');
 await ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");assert.equal(await attr('p'),'0');
 await confirm("document.querySelector('.hero3d').dataset.state==='orbit'");
 assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
 await c('Page.addScriptToEvaluateOnNewDocument',{source:`const original=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(type,...args){ if(type==='webgl2')return null;return original.call(this,type,...args);};`});
 await c('Page.navigate',{url:url+'&fallback=1'});
 await confirm("document.querySelector('#spectrum')?.dataset.act==='moon' && !document.querySelector('.hero3d')");
});
