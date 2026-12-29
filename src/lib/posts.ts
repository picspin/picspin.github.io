import {getCollection} from 'astro:content';
export const livePosts=async()=> (await getCollection('posts',({data})=>!data.draft&&data.published.valueOf()<=Date.now())).sort((a,b)=>b.data.published.valueOf()-a.data.published.valueOf());
export const blogPath=(id='')=>import.meta.env.BASE_URL.replace(/\/$/,'')+'/blog/'+(id?id.split('/').map(encodeURIComponent).join('/')+'/':'');
export const legacyPosts=[
 {title:'Spectrum Flow',url:'/blog/Spectrum-flow/',archive:true},
 {title:'Hilbert Space',url:'/blog/Hilbert-Space/',archive:true}
];
export const blogSiteDay=(date:Date)=>{
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(p=>[p.type,p.value]));
 return `${parts.year}-${parts.month}-${parts.day}`;
};
