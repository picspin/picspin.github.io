// Only display publication links within this site's own Astro/legacy directory.
export function blogEntries(feed,origin){
 if(!Array.isArray(feed?.items))return [];
 const unique=new Set();
 return feed.items.flatMap(item=>{
  if(typeof item?.title!=='string'||!item.title.trim())return [];
  try{
   const url=new URL(item.url,origin);
   if(url.origin!==origin||!url.pathname.startsWith('/blog/')||url.pathname==='/blog/'||unique.has(url.pathname))return [];
   unique.add(url.pathname);
   const date=new Date(item.date_published);
   return [{title:item.title,summary:typeof item.summary==='string'?item.summary:'',url:url.pathname+url.search+url.hash,
    ...(Number.isFinite(date.getTime())?{published:date.toISOString()}:{}),...(item.archive?{archive:true}:{})}];
  }catch{return [];}
 });
}
