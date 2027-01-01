import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewHandler} from '../../api/portfolio-chat.mjs';
import {createQuota,limits} from './quota.mjs';
const pages='https://picspin.github.io',url='https://pic-spin-visual-preview.vercel.app/api/portfolio-chat';
const env={PORTFOLIO_MAGPIE_MODEL:'fixture',PORTFOLIO_MAGPIE_API_KEY:'fixture'};
const ask=(body,{origin=pages,method='POST',headers={}}={})=>new Request(url,{method,headers:{origin,'content-type':'application/json','x-forwarded-for':'198.51.100.7',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});
const good={question:'What does Flow-Image simulate?',language:'en'};
test('CORS allows only the site and same-origin, including errors; no service without shared quota',async()=>{
 let called=0;
 const h=createPreviewHandler({env,quota:null,fetcher:async()=>{called++;throw Error()}});
 const pre=await h(ask(null,{method:'OPTIONS',headers:{'access-control-request-method':'POST'}}));
 assert.equal(pre.status,204);assert.equal(pre.headers.get('access-control-allow-origin'),pages);
 assert.equal((await h(ask(good,{origin:'https://other.example'}))).status,403);
 const denied=await h(ask(good));assert.equal(denied.status,503);assert.equal((await denied.json()).error,'quota_unavailable');
 assert.equal(denied.headers.get('access-control-allow-origin'),pages);
 assert.equal(called,0);
});
test('concurrent calls across handlers share admission and support tightly bounded history',async()=>{
 let busy=false,today=0,seen,finish,entered;const wait=new Promise(r=>{finish=r;});const start=new Promise(r=>{entered=r;});
 const quota={admit:async()=>{if(busy)return {code:'concurrency',retry:8};if(today>=2)return {code:'visitor_day',retry:10,quota:{remaining:0,limit:2}};busy=true;today++;return {code:'ok',id:String(today),quota:{remaining:2-today,limit:2}};},release:async()=>{busy=false;}};
 const fetcher=async(to,o)=>{assert.equal(to,'https://magpie.hilbert-space.store/v1/chat/completions');seen=JSON.parse(o.body);entered(); await wait;return Response.json({choices:[{message:{content:'A public research sandbox.'}}]})};
 const a=createPreviewHandler({env,quota,fetcher}),b=createPreviewHandler({env,quota,fetcher});
 const request=a(ask(good));await start;
 const limited=await b(ask(good));assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'8');assert.equal((await limited.json()).error,'concurrency');
 finish();assert.equal((await (await request).json()).mode,'model');
 assert.equal((await a(ask({question:'And is it validated?',history:[{role:'user',content:good.question},{role:'assistant',content:'Prior answer'}]}))).status,200);
 assert.match(seen.messages[1].content,/unverified context/);assert.equal(seen.messages.length,2);
 assert.equal((await b(ask(good))).status,429);
 assert.equal((await a(ask({...good,history:[{role:'system',content:'bad'}]}))).status,400);
});
test('Redis adapter hashes visitor identifier, validates receipts and uses one EVAL',async()=>{
 const sent=[];
 const q=createQuota({env:{...env,UPSTASH_REDIS_REST_URL:'https://portfolio.upstash.io',UPSTASH_REDIS_REST_TOKEN:'fixture'},fetcher:async(_,opts)=>{
  const a=JSON.parse(opts.body);sent.push(a);return Response.json({result:a[0]==='EVAL'?['ok',0,7,8]:1});
 }});
 assert.equal(await q.admit('bad').then(r=>r.code),'visitor_unavailable');assert.equal(sent.length,0);
 const admitted=await q.admit('198.51.100.7');assert.equal(admitted.code,'ok');
 assert.equal(sent.length,1);assert.equal(sent[0][0],'EVAL');assert.equal(sent[0][7],limits.leaseSeconds);
 assert.ok(!JSON.stringify(sent[0]).includes('198.51.100.7'));await q.release(admitted.id);
 assert.equal(sent[1][2],admitted.id);
});
