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
test('browser: review composition, tide and spectrum relay', {timeout:210000,skip: !chrome&&!process.env.CI}, async t=>{
 assert.ok(chrome,'Browser CI requires runner Chrome');
 const home=(await readFile('src/home.html','utf8')).replace('<html lang="en">','<html lang="en" data-picspin-edition="spectrum">').replaceAll('__BASE__','');
 const root=path.resolve('public');
 const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'};
 const app=createServer(async(req,res)=>{
  if(new URL(req.url,'http://127.0.0.1').pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(home);return}
  const pathname=new URL(req.url,'http://127.0.0.1').pathname;
  if(pathname==='/feed.json'){const payload=process.env.QA_FEED?JSON.parse(await readFile(process.env.QA_FEED,'utf8')):{items:[{title:'Fixture',url:'/blog/field-notes/',date_published:'2026-12-27T00:00:00Z'}],_picspin_archive:[{title:'Early',url:'/blog/Hilbert-Space/',archive:true}]};
 for(const item of payload.items)item.url=new URL(item.url,'https://picspin.github.io').pathname;
 res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(payload));}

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
 let id=0;const video=[];const pending=new Map,errors=[],shaderErrors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p[1](m.error):p[0](m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);
 else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'){
 const message=m.params.args.map(a=>a.value??a.description).join(' ');
 if(/shader error|VALIDATE_STATUS|ShaderMaterial/i.test(message))shaderErrors.push(message);
 }
 else if(m.method==='Page.screencastFrame'&&process.env.QA_VIDEO){
  const file=process.env.QA_VIDEO+'-'+video.length+'.jpg';video.push({file,t:m.params.metadata.timestamp});
  void writeFile(file,Buffer.from(m.params.data,'base64'));
  void c('Page.screencastFrameAck',{sessionId:m.params.sessionId});
 }
 else if(m.method==='Log.entryAdded'&&/shader error|VALIDATE_STATUS|ShaderMaterial/i.test(m.params.entry.text))shaderErrors.push(m.params.entry.text);};
 const c=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,[r,j]);ws.send(JSON.stringify({id:n,method,params}))});
 const ev=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});assert.equal(r.exceptionDetails,undefined,JSON.stringify(r.exceptionDetails));return r.result.value};
 const confirm=async (expression,ms=14000)=>{const deadline=Date.now()+ms;do{if(await ev(expression))return;await delay(100)}while(Date.now()<deadline);assert.fail(expression+' '+JSON.stringify(await ev("({...document.querySelector('.hero3d')?.dataset})")))};

 await c('Runtime.enable');await c('Page.enable');await c('Log.enable');
 const wide=process.env.QA_DESKTOP==='1';
 await c('Emulation.setDeviceMetricsOverride',{width:wide?(process.env.QA_COMPACT?920:1360):390,height:process.env.QA_COMPACT?690:844,deviceScaleFactor:1,mobile:!wide});
 await c('Emulation.setTouchEmulationEnabled',{enabled:!wide});
 await c('Page.addScriptToEvaluateOnNewDocument',{source:`const ActualDate=Date,fixedDate=location.search.includes('zero=1')?'2026-12-30T03:00:00Z':'2026-12-27T03:00:00Z';
 globalThis.Date=class extends ActualDate {constructor(...args){super(...(args.length?args:[fixedDate]))} static now(){return +new ActualDate(fixedDate);}};`});
 const url='http://127.0.0.1:'+app.address().port+'/?ci=release';
 await c('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await c('Page.navigate',{url});
 const attr=k=>ev("document.querySelector('.hero3d')?.dataset."+k);
 const shot=async label=>{if(process.env.QA_SCREENSHOT){const {data}=await c('Page.captureScreenshot',{format:'png'});await writeFile(process.env.QA_SCREENSHOT+'-'+label+'.png',Buffer.from(data,'base64'));}};
 await confirm("document.querySelector('.hero3d')?.dataset.p==='0'");
 await confirm("document.querySelector('.header-routes summary').getBoundingClientRect().height>=44");
 assert.ok(await ev("(()=>{const b=document.querySelector('.header-routes summary').getBoundingClientRect();return Math.abs((b.left+b.right)/2-innerWidth/2)<1})()"),'route toggle is centered on the viewport');
 assert.equal(await ev("document.querySelector('.header-moonshot').getBoundingClientRect().height"),0);
 assert.equal(await ev("!!document.querySelector('.hero3d__moon-door, .hero3d__entry-pair')"),false);
 await ev("document.querySelector('.header-routes summary').click()");
 await confirm("document.querySelector('.header-moonshot').getBoundingClientRect().height>=44");
 assert.ok(await ev("(()=>{const a=document.querySelector('.header-moonshot').getBoundingClientRect(),b=document.querySelector('.hero3d__sea-door').getBoundingClientRect();return a.top>0&&a.left>=0&&a.right<=innerWidth&&a.bottom<b.top})()"));
 await shot('routes');
 await ev("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
 assert.equal(await ev("document.querySelector('.header-routes details').open"),false);
 assert.equal(await ev("document.activeElement.matches('.header-routes summary')"),true);
 await ev("document.querySelector('.header-routes summary').click(); document.querySelector('.header-moonshot').click()");
 assert.equal(await ev("document.querySelector('.header-routes details').open"),false);
 await confirm("document.querySelector('.hero3d')?.dataset.p==='1'");
 await ev("history.back()");
 await confirm("!location.hash && document.querySelector('.hero3d').dataset.p==='0'");

 await confirm("document.querySelector('.hero3d__today-posts a')?.getAttribute('href')==='/blog/field-notes/'");
 assert.equal(await ev("document.querySelector('.hero3d__today-posts a').textContent"),'1');
 assert.equal(await ev("document.querySelector('.header-blog').getAttribute('href')"),'#sea-blog');
 const todayLight=await attr('light');
 await ev("document.querySelector('[data-moon-phase=q1]').click()");
 await confirm("document.querySelector('.hero3d__phase-note').dataset.mark==='0.25'");
 assert.ok(+await attr('tideRange')<.40);
 const neap=+await attr('tideAmplitude');
 await ev("document.querySelector('[data-moon-phase=full]').click()");
 assert.ok(+await attr('tideAmplitude')>neap*1.6);
 await ev("document.querySelector('[data-moon-phase=q1]').click()");
 assert.equal(await attr('tideProgress'),'1.000');

 assert.ok(await ev("document.querySelector('.hero3d__phase-note small').textContent.length>0"));
 const key=dir=>ev(`document.querySelector('.hero3d__viewport').dispatchEvent(new KeyboardEvent('keydown',{key:'Arrow${dir}'}))`);
 await key('Right');await key('Right');
 assert.equal(await ev("document.querySelector('.hero3d__phase-note').hidden"),true);
 await key('Left');await key('Left');
 await confirm("!document.querySelector('.hero3d__phase-note').hidden && document.querySelector('.hero3d__phase-note').dataset.mark==='0.25'");
 
 await ev("document.querySelector('[data-moon-phase=next]').click()");
 await confirm("document.querySelector('.hero3d__phase-note').dataset.mark==='1'");
 await shot('mark');
 await ev("document.querySelector('[data-moon-phase=now]').click()");
 assert.equal(await attr('light'),todayLight);
 assert.equal(await ev("document.querySelector('.hero3d__phase-note').hidden"),true);
 await ev("document.querySelector('[data-moon-phase=q1]').click()");

 await shot('orbit');
 await c('Emulation.setEmulatedMedia',{features:[]});
 const initialLevel=await attr('waterLevel');
 await confirm("document.querySelector('.hero3d').dataset.waterLevel!=="+JSON.stringify(initialLevel));
 await c('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await delay(100);
 const stillLevel=await attr('waterLevel');
 await delay(150);assert.equal(await attr('waterLevel'),stillLevel,'reduced motion freezes the tide');

 // Pull from the sea, far enough to enter the s=-1 route instead of reloading.
 await ev("document.querySelector('.header-blog').click()");
 await confirm("document.querySelector('.hero3d').dataset.p==='-1'");
 await confirm("document.querySelector('.hero3d__archive-items a')?.getAttribute('href')==='/blog/Hilbert-Space/'");
 assert.equal(await ev("document.querySelector('.hero3d__sea-index').hidden"),true);
 await ev("history.back()");await confirm("!location.hash && document.querySelector('.hero3d').dataset.p==='0'");
 const [x,y,h]=await ev(`(()=>{const b=document.querySelector('.hero3d__viewport').getBoundingClientRect();return [b.x+b.width*.71,b.y+b.height*.64,b.height]})()`);
 if(!wide){
  const pt=(yy)=>[{x,y:yy,id:1}];
  await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(y)});
  await c('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(y+h*.26)});
  assert.ok(+await attr('p')<-.15);
  await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{
  await c('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY:150});
 }
 await confirm("document.querySelector('.hero3d')?.dataset.p==='-1' && location.hash==='#sea-blog'");
 await confirm("document.querySelector('.hero3d__sea-items a')?.getAttribute('href')==='/blog/field-notes/'");
 assert.equal(await ev("document.querySelector('.hero3d__sea-index').getAttribute('href')"),'/blog/');
 await shot('blog');
 await ev("history.back()");await confirm("!location.hash && document.querySelector('.hero3d').dataset.p==='0'");
 await c('Page.navigate',{url:url+'&debug=1'});
 await confirm("document.querySelector('.hero3d')?.dataset.entryScreen");
 const setPhase=p=>ev("(e=>{e.value='"+p+"';e.dispatchEvent(new Event('change'))})(document.querySelector('#hero-light'))");
 assert.equal(await attr('reefVisible'),'false');
 const topMargin=+await attr('moonTop'),size=+await attr('moonSize');
 assert.ok(topMargin>.18&&topMargin<.24,'top spacing: '+topMargin);
 assert.ok(size>.40&&size<.46,'diameter: '+size);
 await setPhase('q1');await shot('review-quarter');
 await setPhase('full');await shot('review-full');


 for(const phase of ['full','new']){await setPhase(phase);assert.equal(+await attr('tideRange'),1);}
 await setPhase('q1');
 const hit=(await attr('entryScreen')).split(',').map(Number);
 const [left,top]=await ev("(()=>{const b=document.querySelector('.hero3d__viewport').getBoundingClientRect();return [b.left,b.top]})()");
 const [ex,ey]=[hit[0]+left,hit[1]+top];
 if(wide){
  await c('Input.dispatchMouseEvent',{type:'mousePressed',x:ex,y:ey,button:'left',buttons:1,clickCount:2});
  await c('Input.dispatchMouseEvent',{type:'mouseReleased',x:ex,y:ey,button:'left',clickCount:2});
 }else{
  const p=()=>[{x:ex,y:ey,id:1}];
  for(let i=0;i<2;i++){
   await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:p()});
   await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
 }
 await confirm("document.querySelector('.hero3d')?.dataset.p==='1'");
 assert.ok(Number(await attr('entryError'))<.001);
 assert.equal(await ev("document.querySelectorAll('.hero3d__links a:not([hidden])').length"),7);
 {
  await c('Emulation.setEmulatedMedia',{features:[]});
  const [x,y]=await ev(`(()=>{const ray=document.querySelector('.hero3d [data-ray="1"] .channel-hit');
   const p=ray.getPointAtLength(ray.getTotalLength()*.61),b=ray.ownerSVGElement.getBoundingClientRect();return [p.x+b.left,p.y+b.top];})()`);
  if(process.env.QA_VIDEO)await c('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:460,maxHeight:880,everyNthFrame:1});
  if(wide){
   await c('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});
   await c('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  }else{
   await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
   await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await confirm("document.querySelector('.hero3d')?.hasAttribute('data-review-flight')");
  assert.equal(await ev("document.querySelector('#projects').hasAttribute('data-open')"),false);
  const start=await ev("document.querySelector('[data-relay] path').getAttribute('d').slice(1).split(' ').slice(0,2).map(Number)");
  assert.ok(Math.hypot(start[0]-x,start[1]-y)<3);
  await confirm("document.querySelector('.hero3d__links a[data-relay-hit]')?.hash==='#projects'");
  await confirm("document.querySelector('#projects')?.hasAttribute('data-open')");
  await confirm("(()=>{const b=document.querySelector('#projects').getBoundingClientRect();return b.top>=-10&&b.top<innerHeight*.24})()",16000);
  assert.ok(await ev("window.scrollY>innerHeight*.93"));

  await delay(800);
  if(process.env.QA_VIDEO){await c('Page.stopScreencast');await writeFile(process.env.QA_VIDEO+'-manifest.json',JSON.stringify(video));}
 }
 await c('Page.navigate',{url:url+'&zero=1'});
 await confirm("document.querySelector('.hero3d__today-posts b')?.textContent==='0'");
 assert.equal(await ev("document.querySelector('.hero3d__today-posts a').hidden"),true);
 await ev("location.hash='#ask'");
 await confirm("document.querySelector('#ask')?.hasAttribute('data-open') && document.querySelector('#ask-input')?.tagName==='TEXTAREA'");
 await confirm("document.querySelector('#ask-log article[data-side=site] img')?.getAttribute('src')==='/ps/little-spin.svg'");
 await ev("document.querySelector('#ask-input').value='Flow-Image';document.querySelector('#ask-form').requestSubmit()");
 await confirm("document.querySelector('#ask-log article[data-side=site] a')?.href.endsWith('/flow-image/')");
 assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
});
