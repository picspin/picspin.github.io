import {blogPath,livePosts} from '../lib/posts';
export async function GET({site}){
 return Response.json({entries:(await livePosts()).filter(({data})=>data.syndicate.length).map(({id,data})=>({id,url:new URL(blogPath(id),site).href,title:data.title,summary:data.description,channels:data.syndicate.filter(ch=>ch!=='telegram'||data.origin!=='telegram')}))});
}
