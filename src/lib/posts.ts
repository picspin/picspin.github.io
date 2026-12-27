import {getCollection} from 'astro:content';
export const livePosts=async()=> (await getCollection('posts',({data})=>!data.draft&&data.published.valueOf()<=Date.now())).sort((a,b)=>b.data.published.valueOf()-a.data.published.valueOf());
export const blogPath=(id='')=>import.meta.env.BASE_URL.replace(/\/$/,'')+'/blog/'+(id?id.split('/').map(encodeURIComponent).join('/')+'/':'');
