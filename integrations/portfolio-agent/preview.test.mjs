import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewHandler} from '../../api/portfolio-chat.mjs';

const origin='https://owner-preview.example.org';
const ask=(body,{headers={},method='POST'}={})=>new Request(origin+'/api/portfolio-chat',{
 method,headers:{origin,'content-type':'application/json','sec-fetch-site':'same-origin',...headers},
 ...(method==='POST'?{body}:{}),
});
test('protected-preview handler fails closed, bounds input and forwards only public context',async()=>{
 let called=0;
 const fetcher=async(url,options)=>{
   called++;
   assert.equal(url,'https://magpie.hilbert-space.store/v1/chat/completions');
   assert.equal(options.headers.Authorization,'Bearer fixture');
   assert.equal(options.redirect,'error');
   const sent=JSON.parse(options.body);
   assert.equal(sent.model,'fixture-model');
   assert.equal(sent.messages.length,2);
   assert.equal(sent.tools,undefined);
   assert.match(sent.messages[0].content,/合成算例/);
   assert.equal(sent.messages[1].content,'Flow-Image 能模拟什么？');
   return Response.json({choices:[{message:{content:'公开资料中的回答'}}]});
 };
 const env={PORTFOLIO_MAGPIE_MODEL:'fixture-model',PORTFOLIO_MAGPIE_API_KEY:'fixture'};
 const handle=createPreviewHandler({env,fetcher});
 const good=JSON.stringify({question:'Flow-Image 能模拟什么？',language:'zh',url:'https://ignored.example'});
 assert.equal((await handle(ask(null,{method:'GET'}))).status,405);
 assert.equal((await handle(ask(good,{headers:{origin:'https://unrelated.example'}}))).status,403);
 assert.equal((await handle(ask(good,{headers:{'sec-fetch-site':'cross-site'}}))).status,403);
 assert.equal((await createPreviewHandler({env:{},fetcher})(ask(good))).status,503);
 assert.equal((await handle(ask(good,{headers:{'content-type':'text/plain'}}))).status,415);
 assert.equal((await handle(ask('x'.repeat(4097)))).status,413);
 assert.equal((await handle(ask('not JSON'))).status,400);
 assert.equal((await handle(ask(JSON.stringify({question:'x'.repeat(501)})))).status,400);
 const noMatch=await handle(ask(JSON.stringify({question:'zzzzxxxxxxxx'})));
 assert.deepEqual((await noMatch.json()).sourceIds,[]);
 assert.equal(called,0);
 const answer=await handle(ask(good));
 assert.equal(answer.status,200);
 assert.equal(answer.headers.get('cache-control'),'no-store');
 assert.deepEqual(await answer.json(),{answer:'公开资料中的回答',sourceIds:['flow']});
 assert.equal(called,1);
});
