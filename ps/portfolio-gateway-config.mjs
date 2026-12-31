// Only the public bridge URL is allowed in the generated site. The key is never read here.
export function publicGateway(value){
 if(!value)return '';
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||!/(^|\.)hilbert-space\.store$/i.test(u.hostname)
    ||u.port||u.username||u.password||u.search||u.hash||u.pathname!=='/portfolio-chat')return '';
  return u.href;
 }catch{return '';}
}
