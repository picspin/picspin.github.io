# Pic Spin 博客：写作和发布

编辑 GitHub 的 `pic-spin-astro` 分支。在 `src/content/posts/` 新建 `your-post.md`。
文件名会成为文章地址的一部分：`/blog/your-post/`，发布后尽量不要改名。

```md
---
title: "文章标题"
description: "在目录和订阅中显示的一句话"
published: 2026-12-30T21:00:00+08:00
lang: zh-CN
draft: true
syndicate: []
---

正文从这里开始。
```

- 预览用 Node 24：`npm ci`、`npm run dev`。当前网站不渲染草稿或未来发布时间的文章。若要预览，可在本地临时设 `draft: false` 并使用已到时间的日期，不必提交。
- 配图上传至 `public/blog-media/`，正文写 `![可读的图片说明](/blog-media/example.webp)`。
- 上线前把 `draft` 改为 `false`，指定带时区的实际发布时间。运行 `npm test` 和 `npm run build`（GitHub Actions 会重复这些检查）。
- GitHub Actions 的 `Picture Spin Astro` 在源码分支的 push 上运行。只有 `PICTURE_PAGES_PUBLISH=1` 且 Pages 推送凭据有效才会同步 `main`，否则只产出构建文件。未来日期不会单靠到点自动触发构建。
- 验证直接文章 URL、[海下目录](https://picspin.github.io/#sea-blog) 和 [RSS](https://picspin.github.io/rss.xml)。今日博文按北京时间分日；文章是 Astro Markdown，旧文另列。请勿为发文手改静态 `main/index.html`。
- `syndicate: []` 表示不向其他渠道推送；Telegram、Discord、微信配置独立于发博客。
