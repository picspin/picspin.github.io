import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {answerPortfolio} from './answer.mjs';
const sameSite='https://picspin.github.io';
const MAX=4096;
export function createBridge({model,key,fetcher=fetch}={}){
 if(!model||!key)throw Error('Configure the server-side model and credential.');
 let active=0, budget=0, start=Date.now();
 return http.createServer(async(req,res)=>{
   const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','Vary':'Origin','X-Content-Type-Options':'nosniff'};
   const send=(status,body)=>{res.writeHead(status,headers);res.end(body===undefined?'':JSON.stringify(body))};
   if(req.url!=='/portfolio-chat')return send(404,{error:'not_found'});
   if(req.headers.origin!==sameSite)return send(403,{error:'origin'});
   headers['Access-Control-Allow-Origin']=sameSite;
   if(req.method==='OPTIONS'){
     headers['Access-Control-Allow-Methods']='POST, OPTIONS';
     headers['Access-Control-Allow-Headers']='Content-Type';
     return send(204);
   }
   if(req.method!=='POST')return send(405,{error:'method'});
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'content_type'});
   if(Date.now()-start>60000){start=Date.now();budget=0}
   if(active>=2||budget>=12){req.resume();return send(429,{error:'capacity'})}
   if(Number(req.headers['content-length'])>MAX){req.resume();return send(413,{error:'size'})}
   active++;budget++;
   try{
     const buffers=[];let size=0,oversize=false;
     for await(const chunk of req){size+=chunk.length;if(size>MAX){oversize=true;break}buffers.push(chunk)}
     if(oversize){if(!res.destroyed)send(413,{error:'size'});return}
     let body;try{body=JSON.parse(Buffer.concat(buffers).toString())}catch{return send(400,{error:'json'})}
     const question=typeof body?.question==='string'?body.question.trim():'';
     if(!question||question.length>500)return send(400,{error:'question'});
     const {status,data}=await answerPortfolio({question,language:body.language,model,key,fetcher});
     return send(status,data);
   }catch{if(!res.destroyed&&!res.headersSent)send(502,{error:'gateway_unavailable'})}
   finally{active--}
 }).setTimeout(10500);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=createBridge({model:process.env.PORTFOLIO_MAGPIE_MODEL,key:process.env.PORTFOLIO_MAGPIE_API_KEY});
 server.requestTimeout=12000;
 server.listen(Number(process.env.PORT||8877),'127.0.0.1');
}
