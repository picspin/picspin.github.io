import {answerPortfolio} from '../integrations/portfolio-agent/answer.mjs';
import {createQuota} from '../integrations/portfolio-agent/quota.mjs';
import {searchPortfolio} from '../public/ps/portfolio-kb.mjs';

const MAX=12000, pages='https://picspin.github.io';
const validBase='https://magpie.hilbert-space.store/v1';
async function readBody(request){
 const reader=request.body?.getReader();
 if(!reader)throw 400;
 const chunks=[];let size=0;
 try{
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   size+=value.byteLength;
   if(size>MAX){void reader.cancel().catch(()=>{});throw 413}
   chunks.push(Buffer.from(value));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
 }finally{reader.releaseLock()}
}
function historyOf(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>8||raw.length%2)return null;
 let total=0;const clean=[];
 for(let i=0;i<raw.length;i++){
  const t=raw[i],role=i%2===0?'user':'assistant';
  if(t?.role!==role||typeof t.content!=='string'||!t.content.trim()||t.content.length>(i%2===0?500:800))return null;
  total+=t.content.length;clean.push({role,content:t.content});
 }
 return total<=2500?clean:null;
}
export function createPreviewHandler({env=process.env,fetcher=fetch,quota=createQuota({env})}={}){
 return async request=>{
  const origin=request.headers.get('origin'),same=origin===new URL(request.url).origin;
  const headers={'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
  const json=(status,body)=>Response.json(body,{status,headers});
  if(origin!==pages&&!same)return json(403,{error:'origin'});
  headers['Access-Control-Allow-Origin']=origin;
  headers['Access-Control-Expose-Headers']='Retry-After';
  if(request.method==='OPTIONS'){
   if(request.headers.get('access-control-request-method')!=='POST')return json(405,{error:'method'});
   headers['Access-Control-Allow-Methods']='POST, OPTIONS';
   headers['Access-Control-Allow-Headers']='Content-Type';
   headers['Access-Control-Max-Age']='300';
   return new Response(null,{status:204,headers});
  }
  if(request.method!=='POST')return json(405,{error:'method'});
  const contentType=request.headers.get('content-type')||'';
  if(!/^application\/json(?:\s*;|$)/i.test(contentType))return json(415,{error:'content_type'});
  if(Number(request.headers.get('content-length'))>MAX)return json(413,{error:'size'});
  let body;try{body=await readBody(request)}catch(e){return e===413?json(413,{error:'size'}):json(400,{error:'json'})}
  const question=typeof body?.question==='string'?body.question.trim():'';
  if(!question||question.length>500)return json(400,{error:'question'});
  const history=historyOf(body.history);
  if(!history)return json(400,{error:'history'});
  const language=body.language==='zh'?'zh':'en';
  let matched=searchPortfolio(question);
  if(!matched.length){for(const h of history.slice().reverse()){if(h.role==='user')matched=searchPortfolio(h.content);if(matched.length)break;}}
  if(!matched.length)return json(200,{answer:language==='zh'?'没找到相关的公开项目资料。可以试试 Flow-Image 或 MRQLab。':'I did not find matching public project notes. Try Flow-Image or MRQLab.',sourceIds:[],mode:'local'});
  const model=env.PORTFOLIO_MAGPIE_MODEL?.trim(),key=env.PORTFOLIO_MAGPIE_API_KEY?.trim();
  const configuredBase=env.PORTFOLIO_MAGPIE_BASE_URL?.trim().replace(/\/$/,'')||validBase;
  if(!model||!key||configuredBase!==validBase)return json(503,{error:'model_not_configured'});
  if(!quota)return json(503,{error:'quota_unavailable'});
  let permit;try{permit=await quota.admit(request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-forwarded-for'));}catch{return json(503,{error:'quota_unavailable'})}
  if(permit.code==='visitor_unavailable')return json(503,{error:'visitor_unavailable'});
  if(permit.code!=='ok'){
   headers['Retry-After']=String(permit.retry);
   return json(429,{error:permit.code,quota:permit.quota});
  }
  try{
   const {status,data,upstreamStatus}=await answerPortfolio({question,language,history,matched,model,key,fetcher});
   // Keep an ambiguous upstream timeout/5xx lease until it expires. The local GPU may still be busy.
   if(!upstreamStatus||upstreamStatus<500)await quota.release(permit.id).catch(()=>{});
   if(status!==200){if(upstreamStatus)console.warn('PicSpin upstream HTTP '+upstreamStatus);return json(status,{error:data.error,quota:permit.quota});}
   return json(200,{...data,mode:'model',quota:permit.quota});
  }catch(e){const timeout=e?.name==='TimeoutError';return json(502,{error:timeout?'upstream_timeout':'model_unavailable',quota:permit.quota});}
 };
}
export default {fetch:createPreviewHandler()};
