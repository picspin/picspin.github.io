import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createBridge} from './bridge.mjs';
import {searchPortfolio} from '../../public/ps/portfolio-kb.mjs';
test('portfolio matches bilingual public topics, with no invented match',()=>{
 assert.equal(searchPortfolio('Flow-Image 能模拟什么？')[0][0],'flow');
 assert.equal(searchPortfolio('了解双势阱')[0][0],'lab');
 assert.deepEqual(searchPortfolio('zzzzxxxxxxxx'),[]);
});
test('bridge restricts origin, enforces inputs, and only sends public notes to fixed upstream',async t=>{
 const calls=[];
 const server=createBridge({model:'stub',key:'test-key',fetcher:async(url,opts)=>{calls.push([url,opts]);return new Response(JSON.stringify({choices:[{message:{content:'Grounded reply'}}]}))}});
 server.listen(0,'127.0.0.1');t.after(()=>server.close()); await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const headers={Origin:'https://picspin.github.io','Content-Type':'application/json'};
 const request=(body,h=headers)=>fetch(base+'/portfolio-chat',{method:'POST',body:JSON.stringify(body),headers:h});
 assert.equal((await fetch(base+'/portfolio-chat',{method:'OPTIONS',headers})).status,204);
 assert.equal((await request({question:'flow'},{...headers,Origin:'https://example.org'})).status,403);
 assert.equal((await request({question:'x'.repeat(1000)})).status,400);
 assert.equal((await request({question:'x'.repeat(5000)})).status,413);
 const miss=await request({question:'zzzzxxxxxxxx'}); assert.deepEqual((await miss.json()).sourceIds,[]);assert.equal(calls.length,0);
 const result=await request({question:'请介绍 Flow-Image',language:'zh'}); assert.equal(result.status,200);
 assert.equal(result.headers.get('access-control-allow-origin'),headers.Origin);
 assert.deepEqual(await result.json(),{answer:'Grounded reply',sourceIds:['flow']});
 assert.equal(calls[0][0],'https://magpie.hilbert-space.store/v1/chat/completions');
 const sent=JSON.parse(calls[0][1].body);
 assert.equal(sent.model,'stub');assert.equal(sent.tools,undefined);assert.match(sent.messages[0].content,/合成算例/);
});
