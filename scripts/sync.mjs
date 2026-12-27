import * as fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const cfg=process.env;
const channels=['telegram','discord','wechat'];
const base='https://picspin.github.io/';
const origin=new URL(cfg.PICTURE_PUBLIC_URL||base);
const dir=cfg.PICTURE_STATE_DIR;
const cut=(s,n)=>Array.from(String(s??'')).slice(0,n).join('');
const https=(s)=>{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password)throw Error('HTTPS required');return u;};
const canonical=(s)=>{const u=https(s);if(u.origin!==origin.origin||!u.pathname.startsWith(origin.pathname+'blog/')||u.search||u.hash)throw Error('Unexpected article URL');return u.href;};
const read=async f=>{try{return JSON.parse(await fs.readFile(f,'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}};
const write=async(f,o)=>{await fs.writeFile(f+'.tmp',JSON.stringify(o,null,2)+'\n',{mode:0o600});await fs.rename(f+'.tmp',f)};
const http=async(fetcher,url,options={})=>{
 let res;try{res=await fetcher(url,{redirect:'error',signal:AbortSignal.timeout(15000),...options})}catch{throw Error('Remote request failed or timed out (outcome unknown)')}
 if(!res.ok)throw Error('HTTP '+res.status);return res;
};
const post=async(fetcher,url,body,headers={})=>http(fetcher,url,{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json',...headers}});
const token=(t)=>{if(!/^\d+:[\w-]+$/.test(t||''))throw Error('Bot token not configured');return t};
export const keyFor=(entry,ch)=>ch+'|'+canonical(entry.url);
export const targets=(entries)=>entries.flatMap(e=>[...new Set(e.channels)].filter(c=>channels.includes(c)).map(c=>[e,c]));
export async function send(entry,ch,{env=cfg,fetcher=fetch}={}){
 const url=canonical(entry.url),title=cut(entry.title,210),summary=cut(entry.summary,1100);
 const msg=title+'\n\n'+summary+'\n\n'+url;
 if(ch==='telegram'){
  if(!/^(?:-100\d+|@[A-Za-z0-9_]{5,})$/.test(env.TELEGRAM_CHAT_ID||''))throw Error('Missing Telegram target');
  const res=await post(fetcher,'https://api.telegram.org/bot'+token(env.TELEGRAM_BOT_TOKEN)+'/sendMessage',{chat_id:env.TELEGRAM_CHAT_ID,text:msg,link_preview_options:{is_disabled:true}});
  const body=await res.json();if(!body.ok||!body.result?.message_id)throw Error('Telegram did not confirm message');
  return String(body.result.message_id);
 }
 if(ch==='discord'){
  const endpoint=https(env.DISCORD_WEBHOOK_URL);
  if(endpoint.hostname!=='discord.com'||!/^\/api\/webhooks\/\d+\/[\w-]+$/.test(endpoint.pathname)||endpoint.hash||endpoint.search)throw Error('Unexpected Discord webhook URL');
  endpoint.searchParams.set('wait','true');
  const res=await post(fetcher,endpoint,{content:msg,allowed_mentions:{parse:[]}});
  const body=await res.json();if(!body.id)throw Error('Discord did not confirm message');
  return String(body.id);
 }
 if(ch!=='wechat'||!env.MINI_SYNC_TOKEN)throw Error('Mini Program backend not configured');
 const endpoint=https(env.MINI_SYNC_URL);
 const res=await post(fetcher,endpoint,{type:'article.published',version:1,data:{id:entry.id,url,title,summary}}, {authorization:'Bearer '+env.MINI_SYNC_TOKEN,'idempotency-key':encodeURIComponent(url)});
 const body=await res.json();if(body.accepted!==true)throw Error('Mini Program backend did not confirm sync');
 return String(body.id??'accepted');
}
export function telegramDraft(update,channelId) {
 const p=update.channel_post;
 if(!p||String(p.chat?.id)!==channelId||!Number.isSafeInteger(p.message_id)||!Number.isSafeInteger(p.date)||p.forward_origin) return null;
 const text=(p.text??p.caption??'').trim();
 if(!text||text.includes(origin.href))return null;
 const line=text.split('\n').find(x=>x.trim())?.trim();
 // Make user text literal, not frontmatter, HTML or inline Markdown.
 const literal=text.replace(/[\\`*_{}\[\]()<>#+.!|~=-]/g,'\\$&');
 const slug='tg-'+channelId.replace(/^-/, '')+'-'+p.message_id;
 return {slug,body:'---\ntitle: '+JSON.stringify(cut(line,150))+'\ndescription: '+JSON.stringify(cut(line,180))+'\npublished: '+new Date(p.date*1000).toISOString()+'\nlang: zh-CN\ndraft: true\norigin: telegram\nsyndicate: []\n---\n\n'+literal+'\n'};
}
async function inbound(){
 if(!cfg.TELEGRAM_IMPORT_DIR||!/^\-100\d+$/.test(cfg.TELEGRAM_SOURCE_CHAT_ID||''))throw Error('Set approved channel and private draft directory');
 const bot=token(cfg.TELEGRAM_IMPORT_BOT_TOKEN);
 if(bot===cfg.TELEGRAM_BOT_TOKEN)throw Error('Use a dedicated importer bot');
 const f=path.join(dir,'telegram-offset.json'), cursor=await read(f);
 const endpoint='https://api.telegram.org/bot'+bot+'/getUpdates';
 const r=await post(fetch,endpoint,{offset:cursor?.next,limit:100,timeout:0,allowed_updates:['channel_post']});
 const body=await r.json();if(!body.ok||!Array.isArray(body.result))throw Error('Invalid Telegram response');
 for(const u of body.result.sort((a,b)=>a.update_id-b.update_id)){
  if(!Number.isSafeInteger(u.update_id))throw Error('Invalid update ID');
  const draft=telegramDraft(u,cfg.TELEGRAM_SOURCE_CHAT_ID);
  if(draft){
   await fs.mkdir(cfg.TELEGRAM_IMPORT_DIR,{mode:0o700,recursive:true});
   try{await fs.writeFile(path.join(cfg.TELEGRAM_IMPORT_DIR,draft.slug+'.md'),draft.body,{flag:'wx',mode:0o600})}catch(e){if(e.code!=='EEXIST')throw e}
  }
  await write(f,{next:u.update_id+1});
 }
}
async function main(){
 if(!dir||!origin.pathname.endsWith('/'))throw Error('Configure persistent PICTURE_STATE_DIR and canonical site directory URL');
 const cmd=process.argv[2];await fs.mkdir(dir,{mode:0o700,recursive:true});
 const lock=path.join(dir,'lock');let fd;
 try{fd=await fs.open(lock,'wx',0o600)}catch{throw Error('Another sync is running or stale lock needs reconciliation')}
 try {
  if(cmd==='import-telegram'){await inbound();return}
  const file=path.join(dir,'outbox.json');let state=await read(file);
  if(cmd==='resolve'){
   if(!state)throw Error('Outbox is not initialized');
   const [, , ,ch,url,resolution]=process.argv,key=keyFor({url},ch);
   if(state[key]?.status!=='uncertain'||!['delivered','retry'].includes(resolution))throw Error('Resolve only a known uncertain delivery');
   if(resolution==='delivered')state[key]={status:'delivered',receipt:'operator-verified'};else delete state[key];
   await write(file,state);return;
  }
  if(!['baseline','send','dry-run'].includes(cmd))throw Error('Use baseline, send, dry-run, import-telegram or resolve');
  const manifest=await (await http(fetch,new URL('publish-manifest.json',origin))).json();
  if(!Array.isArray(manifest.entries))throw Error('Invalid manifest');
  const pairs=targets(manifest.entries);
  if(cmd==='baseline'){if(state)throw Error('Outbox already initialized');state={};for(const [e,ch] of pairs)state[keyFor(e,ch)]={status:'baseline'};await write(file,state);return}
  if(!state)throw Error('Initialize baseline first to avoid backfill');
  let failed=0;
  for(const [e,ch] of pairs){
   const key=keyFor(e,ch);
   if(state[key])continue;
   if(cmd==='dry-run'){console.log(ch,canonical(e.url));continue}
   if(!cfg.PICTURE_ENABLED_CHANNELS?.split(',').includes(ch))continue;
   await http(fetch,canonical(e.url),{method:'HEAD'});
   state[key]={status:'uncertain'};await write(file,state);
   try{const receipt=await send(e,ch);state[key]={status:'delivered',receipt};await write(file,state);console.log('delivered',ch,e.id)}
   catch(e){failed++;console.error('Delivery needs reconciliation:',ch,e.message)}
  }
  if(failed||Object.values(state).some(v=>v.status==='uncertain'))process.exitCode=1;
 }finally{await fd.close();await fs.unlink(lock)}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1});
