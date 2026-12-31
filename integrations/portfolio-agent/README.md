# Pic Spin portfolio agent

The live GitHub Pages build runs a local public-project search. It does not send prompts or make requests to Magpie. To enable the optional model backend:

1. Run `node integrations/portfolio-agent/bridge.mjs` on an owner-controlled host. Set `PORTFOLIO_MAGPIE_MODEL` and `PORTFOLIO_MAGPIE_API_KEY` as **server secrets**. The process only binds to loopback and calls the fixed OpenAI-compatible upstream.
2. Put `/portfolio-chat` behind the owner's HTTPS reverse proxy with request-size limits, per-client rate limiting and bot/access protection appropriate for Magpie's capacity. CORS is not authentication; the process cap is an additional budget, not a substitute for these checks. Configure access and prompt retention before publishing.
3. Put the approved gateway URL (not the upstream API or a key) in `data-agent-endpoint` on the chat card in `src/home.html`. Replace the local-only copy with accurate wording and a privacy notice identifying the external request. Rebuild and test from the public origin.
4. Public-only curated sources live in `public/ps/portfolio-kb.mjs`. The bridge retrieves only matched entries, never reads private repositories or the personal CV, and does not grant tools or site/admin operations to the model.

The bridge intentionally accepts only one user question per request. Configure no prompt logging at the proxy, and use a dedicated upstream credential and budget.

## Build-time configuration

After verifying the bridge's public HTTPS route, set only
`PICSPIN_CHAT_GATEWAY=https://<owned-subdomain>.hilbert-space.store/portfolio-chat`
in the Astro **build** environment. The build accepts only a clean HTTPS route on
the owner's domain, with the fixed path `/portfolio-chat`; no credential,
query string, raw model endpoint, or password is accepted. If missing or invalid,
the static site continues to search public notes locally.

GitHub Actions can supply that public value from a repository variable using
`PICSPIN_CHAT_GATEWAY: ${{ vars.PICSPIN_CHAT_GATEWAY }}` on the build step.
Keep `PORTFOLIO_MAGPIE_API_KEY` as a **runtime** secret at the host running Node.
If CI deploys that host in the future, use a protected environment secret only
in the deployment step, never in the Astro build or generated files. The upstream
model ID also must match the deployed model. The actual gateway has not been
configured until a request from the public site has been verified.

### 私有 Vercel 验收版
预览站的 `/api/portfolio-chat` 由 Vercel Function 处理。项目必须保持 Vercel Authentication
保护全部部署；同源校验与单实例配额不能代替访问控制，也不应直接将此预览 API 公之于众。
在 Vercel 项目 Settings → Environment Variables 中设置 `PORTFOLIO_MAGPIE_API_KEY`（Sensitive）
和 `PORTFOLIO_MAGPIE_MODEL`（Magpie 服务实际模型 ID）。变量须覆盖此项目部署所用的环境，
保存后重新部署；不将 key 放进 GitHub Pages、静态构建或公开仓库。未配置时 API 返回 503，
页面回退为站内检索。GitHub Pages 仍使用上文单独配置的自托管代理。

The proxy uses only Magpie's OpenAI-compatible Chat Completions route. Do not reuse a Qwen key. Keep the public gateway separate from the Vercel Authentication-protected preview; a public deployment needs shared rate/budget controls and may not expose the upstream credential.
