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
test('browser: calendar feed refresh on focus, entry and after failure', {timeout:210000,skip: !chrome&&!process.env.CI}, async t=>{
 assert.ok(chrome,'Browser CI requires runner Chrome');
 const home=(await readFile('src/home.html','utf8')).replaceAll('__BASE__','');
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
 await c('Page.addScriptToEvaluateOnNewDocument',{source:`
  window.qa={clock:0,count:0,fail:new URLSearchParams(location.search).has('initialFailure'),calls:0};
  const nativeNow=performance.now.bind(performance);
  performance.now=()=>nativeNow()+qa.clock;
  const ActualDate=Date,fixedDate='2026-12-30T03:00:00Z';
  globalThis.Date=class extends ActualDate {constructor(...args){super(...(args.length?args:[fixedDate]))}static now(){return +new ActualDate(fixedDate);}};
  const normalFetch=window.fetch.bind(window);
  window.fetch=(request,...options)=>{
   if(new URL(request,location.href).pathname!='/feed.json')return normalFetch(request,...options);
   qa.calls++;
   if(qa.fail)return Promise.reject(new Error('local feed fixture'));
   return Promise.resolve(Response.json({items:Array.from({length:qa.count},(_,i)=>({url:'/blog/stub-'+i+'/',title:'Fixture '+i,date_published:fixedDate}))}));
  };
 `});
 const url='http://127.0.0.1:'+app.address().port+'/';
 await c('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await c('Page.navigate',{url});
 await confirm("document.querySelector('.hero3d__today-posts b')?.textContent==='0'");
 await ev("qa.count=1;qa.clock+=31000;window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('focus'));void 0");
 await confirm("document.querySelector('.hero3d__today-posts a')?.getAttribute('href')==='/blog/stub-0/'",4500);
 assert.equal(await ev('qa.calls'),2);
 await ev("qa.count=2;qa.clock+=31000;window.dispatchEvent(new Event('focus'));void 0");
 await confirm("document.querySelector('.hero3d__today-posts a')?.getAttribute('href')==='/blog/date/2026-12-30/'");
 assert.equal(await ev("document.querySelector('.hero3d__today-posts a').textContent"),'2');
 await ev("qa.fail=true;qa.clock+=31000;window.dispatchEvent(new Event('focus'));void 0");
 await confirm("qa.calls===4");
 assert.equal(await ev("document.querySelector('.hero3d__today-posts a').textContent"),'2','failed refresh preserves previous count');
 await c('Page.navigate',{url:url+'?initialFailure=1'});
 await confirm("document.querySelector('.hero3d__today-posts b')?.textContent==='–'");
 await ev("qa.fail=false;qa.count=2;qa.clock+=5000;document.querySelector('.header-blog').click();void 0");
 await confirm("document.querySelectorAll('.hero3d__sea-items a').length===2");
 assert.equal(await ev("document.querySelector('.hero3d__sea-blog').hidden"),false);
 assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
});
