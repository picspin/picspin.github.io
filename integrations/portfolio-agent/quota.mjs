import {createHmac,randomUUID} from 'node:crypto';
import {isIP} from 'node:net';

export const limits=Object.freeze({concurrent:1,daily:40,visitorDaily:8,leaseSeconds:180});
const keys=['picspin:{portfolio}:active','picspin:{portfolio}:day'];
export const admitLua=`
local t=redis.call('TIME'); local now=tonumber(t[1]); local day=math.floor(now/86400); local reset=(day+1)*86400;
local visitor='v:'..ARGV[1]; local ttl=tonumber(ARGV[3]); local cap=tonumber(ARGV[6]);
redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',now);
if tonumber(redis.call('HGET',KEYS[2],'day') or '-1')~=day then redis.call('DEL',KEYS[2]); redis.call('HSET',KEYS[2],'day',day); redis.call('EXPIREAT',KEYS[2],reset+60) end;
local used=tonumber(redis.call('HGET',KEYS[2],visitor) or '0');
if used>=cap then return {'visitor_day',reset-now,0,cap} end;
if tonumber(redis.call('HGET',KEYS[2],'all') or '0')>=tonumber(ARGV[5]) then return {'global_day',reset-now,cap-used,cap} end;
if redis.call('ZCARD',KEYS[1])>=tonumber(ARGV[4]) then return {'concurrency',8,cap-used,cap} end;
redis.call('HINCRBY',KEYS[2],'all',1); used=redis.call('HINCRBY',KEYS[2],visitor,1);
redis.call('ZADD',KEYS[1],now+ttl,ARGV[2]); redis.call('EXPIRE',KEYS[1],ttl+5);
return {'ok',0,cap-used,cap};
`;
export function createQuota({env=process.env,fetcher=fetch}={}){
 const rest=env.PORTFOLIO_REDIS_REST_URL||env.UPSTASH_REDIS_REST_URL;
 const key=env.PORTFOLIO_REDIS_REST_TOKEN||env.UPSTASH_REDIS_REST_TOKEN;
 const salt=env.PORTFOLIO_VISITOR_SALT||env.PORTFOLIO_MAGPIE_API_KEY;
 if(!rest||!key||!salt)return null;
 let u;try{u=new URL(rest)}catch{return null}
 if(u.protocol!=='https:'||!u.hostname.endsWith('.upstash.io')||u.username||u.password||u.port||u.search||u.hash||u.pathname!=='/')return null;
 const hashKey=createHmac('sha256',salt).update('picspin/visitor/v1').digest();
 const command=async arg=>{
  const response=await fetcher(u.href,{method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(arg)});
  if(!response.ok)throw Error('quota store');
  const body=await response.json();if(body.error||!('result' in body))throw Error('quota contract');return body.result;
 };
 return {
  async admit(ip){
   if(!isIP(ip||''))return {code:'visitor_unavailable'};
   const visitor=createHmac('sha256',hashKey).update(ip).digest('hex'),id=randomUUID();
   const result=await command(['EVAL',admitLua,keys.length,...keys,visitor,id,limits.leaseSeconds,limits.concurrent,limits.daily,limits.visitorDaily]);
   if(!Array.isArray(result)||result.length!==4||!['ok','global_day','visitor_day','concurrency'].includes(result[0])
     ||!result.slice(1).every(Number.isInteger))throw Error('invalid quota receipt');
   return {id,code:result[0],retry:result[1],quota:{remaining:result[2],limit:result[3]}};
  },
  release(id){return command(['ZREM',keys[0],id]);}
 };
}
