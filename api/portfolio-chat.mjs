import {answerPortfolio} from '../integrations/portfolio-agent/answer.mjs';
import {ipLimiter, dailyGlobalLimiter} from '../lib/redis.mjs';

const MAX=4096;
const json=(status,body,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});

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

export function createPreviewHandler({env=process.env,fetcher=fetch,now=Date.now}={}){
  let active=0;
  return async request=>{
    if(request.method!=='POST')return json(405,{error:'method'});
    const site=request.headers.get('sec-fetch-site');
    if(request.headers.get('origin')!==new URL(request.url).origin||(site&&site!=='same-origin'))
      return json(403,{error:'origin'});
    if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return json(415,{error:'content_type'});
    if(Number(request.headers.get('content-length'))>MAX)return json(413,{error:'size'});
    const model=env.PORTFOLIO_MAGPIE_MODEL?.trim(),key=env.PORTFOLIO_MAGPIE_API_KEY?.trim();
    if(!model||!key)return json(503,{error:'model_not_configured'});

    // 1. 并发请求数保护 (单实例防重入)
    if(active>=2)return json(429,{error:'capacity',message:'Concurrent limit reached. Please retry.'});
    active++;

    try {
      // 2. Upstash Redis 分布式限流评估
      const rawIp = request.headers.get('x-forwarded-for')?.split(',')[0] || request.headers.get('x-real-ip') || 'anonymous';
      const clientIp = rawIp.trim();

      if (dailyGlobalLimiter) {
        try {
          const globalRes = await dailyGlobalLimiter.limit('global');
          if (!globalRes.success) {
            return json(429, {
              error: 'daily_quota_exceeded',
              message: 'Daily chatbot quota has been reached. Please come back tomorrow.'
            }, {
              'Retry-After': String(Math.ceil((globalRes.reset - now()) / 1000)),
              'X-RateLimit-Limit': String(globalRes.limit),
              'X-RateLimit-Remaining': String(globalRes.remaining),
              'X-RateLimit-Reset': String(globalRes.reset)
            });
          }
        } catch (e) {
          console.warn('Upstash global ratelimit check warning:', e?.message || e);
        }
      }

      if (ipLimiter) {
        try {
          const ipRes = await ipLimiter.limit(clientIp);
          if (!ipRes.success) {
            return json(429, {
              error: 'rate_limited',
              message: 'Too many requests from this IP. Please wait a moment before asking again.'
            }, {
              'Retry-After': String(Math.ceil((ipRes.reset - now()) / 1000)),
              'X-RateLimit-Limit': String(ipRes.limit),
              'X-RateLimit-Remaining': String(ipRes.remaining),
              'X-RateLimit-Reset': String(ipRes.reset)
            });
          }
        } catch (e) {
          console.warn('Upstash IP ratelimit check warning:', e?.message || e);
        }
      }

      let body;
      try{body=await readQuestion(request)}catch(e){return e===413?json(413,{error:'size'}):json(400,{error:'json'})}
      const question=typeof body?.question==='string'?body.question.trim():'';
      if(!question||question.length>500)return json(400,{error:'question'});
      const {status,data,upstreamStatus}=await answerPortfolio({question,language:body.language,model,key,fetcher});
      if(upstreamStatus)console.warn('portfolio-chat upstream HTTP '+upstreamStatus);
      return json(status,upstreamStatus?{...data,upstreamStatus}:data);
    }catch(e){
      const timeout=e?.name==='TimeoutError';
      console.warn('portfolio-chat '+(timeout?'upstream_timeout':'transport_error'));
      return json(502,{error:timeout?'upstream_timeout':'gateway_unavailable'})
    }finally{
      active--;
    }
  };
}
export default {fetch:createPreviewHandler()};
