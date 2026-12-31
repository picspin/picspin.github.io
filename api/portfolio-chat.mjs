import {answerPortfolio} from '../integrations/portfolio-agent/answer.mjs';

const MAX=4096;
const json=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function readQuestion(request){
  const reader=request.body?.getReader();
  if(!reader)throw 400;
  let size=0;
  const chunks=[];
  try {
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>MAX){void reader.cancel().catch(()=>{});throw 413}
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }finally{reader.releaseLock()}
}

// This handler is for Vercel Authentication-protected preview deployments.
// Origin checks prevent cross-site browser requests. They are not an access token.
export function createPreviewHandler({env=process.env,fetcher=fetch,now=Date.now}={}){
  let active=0,budget=0,start=now();
  return async request=>{
    if(request.method!=='POST')return json(405,{error:'method'});
    const site=request.headers.get('sec-fetch-site');
    if(request.headers.get('origin')!==new URL(request.url).origin||(site&&site!=='same-origin'))
      return json(403,{error:'origin'});
    if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return json(415,{error:'content_type'});
    if(Number(request.headers.get('content-length'))>MAX)return json(413,{error:'size'});
    const model=env.PORTFOLIO_MAGPIE_MODEL?.trim(),key=env.PORTFOLIO_MAGPIE_API_KEY?.trim();
    if(!model||!key)return json(503,{error:'model_not_configured'});
    if(now()-start>=60000){start=now();budget=0}
    if(active>=2||budget>=12)return json(429,{error:'capacity'});
    budget++;active++;
    try {
      let body;
      try{body=await readQuestion(request)}catch(e){return e===413?json(413,{error:'size'}):json(400,{error:'json'})}
      const question=typeof body?.question==='string'?body.question.trim():'';
      if(!question||question.length>500)return json(400,{error:'question'});
      const {status,data,upstreamStatus}=await answerPortfolio({question,language:body.language,model,key,fetcher});
      if(upstreamStatus)console.warn('portfolio-chat upstream HTTP '+upstreamStatus);\n      return json(status,upstreamStatus?{...data,upstreamStatus}:data);
    }catch(e){const timeout=e?.name==='TimeoutError';console.warn('portfolio-chat '+(timeout?'upstream_timeout':'transport_error'));return json(502,{error:timeout?'upstream_timeout':'gateway_unavailable'})}
    finally{active--}
  };
}
export default {fetch:createPreviewHandler()};
