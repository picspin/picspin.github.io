import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
const posts=defineCollection({loader:glob({pattern:'**/*.md',base:'./src/content/posts'}),schema:z.object({
 title:z.string().min(1), description:z.string().min(1), published:z.coerce.date(),
 lang:z.enum(['zh-CN','en']).default('zh-CN'), draft:z.boolean().default(true),
 syndicate:z.array(z.enum(['telegram','discord','wechat'])).default([]),
 origin:z.enum(['markdown','telegram']).default('markdown')
})});
export const collections={posts};
