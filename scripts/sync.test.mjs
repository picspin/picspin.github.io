import {test} from 'node:test';import assert from 'node:assert/strict';
import {send,telegramDraft,targets,keyFor} from './sync.mjs';
const entry={id:'post',title:'@everyone',summary:'content',url:'https://picspin.github.io/blog/post/',channels:['telegram','telegram','discord','wechat']};
test('dedupe channels and URLs cannot leave publish path',()=>{assert.equal(targets([entry]).length,3);assert.throws(()=>keyFor({...entry,url:'https://elsewhere.test/'},'discord'))});
test('Discord suppresses mentions and requires receipt',async()=>{
 const out=await send(entry,'discord',{env:{DISCORD_WEBHOOK_URL:'https://discord.com/api/webhooks/123/test'},fetcher:async(url,options)=>{
  assert.equal(url.search,'?wait=true');assert.deepEqual(JSON.parse(options.body).allowed_mentions,{parse:[]});
  return Response.json({id:'d'});
 }});assert.equal(out,'d');
});
test('Telegram posts plain text and requires a message receipt',async()=>{
 const out=await send(entry,'telegram',{env:{TELEGRAM_BOT_TOKEN:'1:test',TELEGRAM_CHAT_ID:'-100123'},fetcher:async(url,options)=>{
  assert.match(url,/\/sendMessage$/);assert.equal(JSON.parse(options.body).parse_mode,undefined);
  return Response.json({ok:true,result:{message_id:42}});
 }});assert.equal(out,'42')
});
test('mini program uses explicit acceptance and stable idempotency',async()=>{
 const env={MINI_SYNC_URL:'https://mini.example/api',MINI_SYNC_TOKEN:'test'};
 await assert.rejects(send(entry,'wechat',{env,fetcher:async()=>Response.json({ok:true})}));
 assert.equal(await send(entry,'wechat',{env,fetcher:async(_,o)=>{assert.equal(o.headers['idempotency-key'],encodeURIComponent(entry.url));return Response.json({accepted:true,id:'x'})}}),'x')
});
test('Telegram only imports allowlisted text to draft and avoids loops',()=>{
 const p={chat:{id:-100123},message_id:5,date:1798416000,text:'---\n<script>x</script>'};
 const x=telegramDraft({channel_post:p},'-100123');assert.match(x.body,/draft: true/);assert.doesNotMatch(x.body,/<script>/);
 assert.equal(telegramDraft({channel_post:p},'-100999'),null);
 assert.equal(telegramDraft({channel_post:{...p,text:entry.url}},'-100123'),null);
});
