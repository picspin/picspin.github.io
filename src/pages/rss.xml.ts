import rss from '@astrojs/rss';
import {blogPath,livePosts} from '../lib/posts';
export async function GET({site}){
 const posts=await livePosts();
 return rss({title:'Pic Spin',description:'医学影像、科学软件与自动化工作流',site:new URL(blogPath(),site),items:posts.map(({id,data})=>({title:data.title,description:data.description,pubDate:data.published,link:new URL(blogPath(id),site).href}))});
}
