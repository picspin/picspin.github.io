# 接入自研小程序
`feed.cjs` 可作为小程序列表页的数据层，用 `loadPosts(wx)` 读取公开 JSON Feed。不公开用户身份，也不需要 AppSecret。正式版需在小程序后台配置 HTTPS request 合法域名；如不允许直接登记 GitHub Pages，走你已有的自有域名后端转发。若展示全文，用自有后端拉取受信任内容并经过净化后渲染，不能把任何外链都交给 web-view。
如已有内容 API，支持接入反向同步：接收来自你自有的 worker 的 `POST`：
- `Authorization: Bearer …`、`Idempotency-Key` 为编码后的文章 URL。
- JSON `{type:"article.published",version:1,data:{id,url,title,summary}}`。
- 验证令牌、版本和站点 URL，对 Idempotency-Key 唯一约束，落库成功或已有该 key 时返回 `{"accepted":true,"id":"…"}`。
- 列表同步与微信通知分开。用户在小程序内主动同意、模板/字段满足微信要求时，才由你的后端发订阅消息。平台文档：https://developers.weixin.qq.com/miniprogram/dev/api/open-api/subscribe-message/wx.requestSubscribeMessage.html 。没有默认群发。

## 公众号关注

网页版不替访客执行关注，也不把小程序的订阅消息当作公众号关注。
请从官方公众号后台下载 Hilbert-Hotel 的关注二维码，确认名称和主体正确，
再转换成 `public/ps/wechat-official-qr.webp` 提交。Astro 构建检测到此文件会自动
展示扫码入口；没有文件时仍显示复制公众号名称的入口。关注由访客在微信内完成。
不要把公众号 AppSecret、Access Token 或 JS SDK 的私密签名凭据放到 Pages。
