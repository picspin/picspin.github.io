// Only the public bridge URL is allowed in the generated site. The key is never read here.
export function publicGateway(value){
 if(!value)return '';
 try{
  const u=new URL(value);
  const vercel=u.hostname==='pic-spin-visual-preview.vercel.app'&&u.pathname==='/api/portfolio-chat';
  const own=/(^|\.)hilbert-space\.store$/i.test(u.hostname)&&u.pathname==='/portfolio-chat';
  if(u.protocol!=='https:'||(!vercel&&!own)||u.port||u.username||u.password||u.search||u.hash)return '';
  return u.href;
 }catch{return '';}
}
