import {blogPath,legacyPosts,livePosts} from '../lib/posts';
export async function GET({site}){
 const posts=await livePosts(), url=(path)=>new URL(path,site).href;
 return Response.json({version:'https://jsonfeed.org/version/1.1',title:'Pic Spin',home_page_url:url(blogPath()),feed_url:url(import.meta.env.BASE_URL+'feed.json'),_picspin_archive:legacyPosts,items:posts.map(({id,data})=>({id:url(blogPath(id)),url:url(blogPath(id)),title:data.title,summary:data.description,content_text:data.description,date_published:data.published.toISOString(),language:data.lang}))});
}
