// Unlike the visualized tide, the links are first-party, live blog entries.
export function blogEntries(feed,origin){
 if(!Array.isArray(feed?.items))return [];
 return feed.items.flatMap(item=>{
  if(typeof item?.title!=='string'||!item.title.trim())return [];
  try{
   const url=new URL(item.url,origin);
   if(url.origin!==origin||!url.pathname.startsWith('/blog/')||url.pathname==='/blog/')return [];
   return [{title:item.title,summary:typeof item.summary==='string'?item.summary:'',url:url.pathname+url.search+url.hash}];
  }catch{return [];}
 }).slice(0,4);
}
