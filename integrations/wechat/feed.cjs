// 小程序公共内容缓存；不包含 AppSecret 或用户数据。
const BLOG='https://picspin.github.io/';
function loadPosts(wx){
 return new Promise((resolve,reject)=>wx.request({
   url:BLOG+'feed.json',method:'GET',timeout:8000,
   success({statusCode,data}){
     if(statusCode!==200||data?.version!=='https://jsonfeed.org/version/1.1'||!Array.isArray(data.items))return reject(new Error('Invalid feed'));
     resolve(data.items.filter(i=>typeof i.title==='string'&&typeof i.url==='string'&&i.url.startsWith(BLOG+'blog/')).map(i=>({id:i.id,title:i.title,summary:i.summary,url:i.url,date:i.date_published})));
   },fail(){reject(new Error('Feed unavailable'))}
 }));
}
module.exports={loadPosts};
