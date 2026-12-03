# RABAH Store Cloudflare API Gateway

This directory is a standalone Cloudflare Worker project. It has **no
production route** in `wrangler.toml`, so nothing here changes the current
storefront, API routing, SEO files, database, or UI.

## What it proxies

The Worker accepts every method for the existing API surface:

- `/api` and `/api/*`
- `/media` and `/media/*`
- `/sitemap.xml` and `/robots.txt`

The path and query string are sent unchanged to the selected upstream. It is
not an open proxy: all other paths return a gateway 404.

`PRIMARY_ORIGIN` is Vercel and `FALLBACK_ORIGIN` is Render. Both values must be
root HTTPS origins. They are intentionally Worker secrets, rather than values
committed to `wrangler.toml`.

## Safety behavior

- Request headers and streaming bodies are forwarded unchanged apart from
  hop-by-hop and spoofable forwarding headers. `Cookie`, `Origin`,
  `X-Requested-With`, CSRF headers, and idempotency keys pass through
  untouched; the Worker supplies trusted client forwarding headers itself.
- All individual `Set-Cookie` fields are appended to the response, preserving
  HttpOnly attributes and login/logout's multiple-cookie responses.
- Every `/api` response is `Cache-Control: no-store, private`; the Worker does
  not use the Cache API. Media and SEO responses retain the upstream cache
  policy unless they set a cookie.
- GET, HEAD, and OPTIONS are the only requests replayed after an upstream
  connection failure or gateway-class 5xx response. POST, PATCH, PUT, and
  DELETE are never replayed. A mutation with an uncertain outcome gets a 503
  with `UPSTREAM_UNCERTAIN`, instructing checkout clients to reuse the same
  order idempotency key.
- Known image/proof upload routes, all `multipart/form-data` requests, and
  requests above `UPLOAD_MAX_BYTES` go directly to Render before any Vercel
  transmission. The default is 4 MiB. Known upload paths also cover chunked
  requests with no `Content-Length`.
- A Durable Object maintains strongly consistent per-backend circuit state.
  Three consecutive gateway-class failures open a circuit for 30 seconds by
  default. When its cool-down ends, `/api/health` must succeed before any
  client request is returned to that backend.

The breaker only treats network errors and 502/503/504/520–526 as availability
failures. Application responses such as a 400 validation error, 401 login
failure, or 500 business error are returned directly and do not trigger
failover.

## Prerequisites before any cutover

Vercel and Render must be two deployments of the same backend release and
must use the **same** production `MONGODB_URI`, `JWT_SECRET`, cookie settings,
and media configuration. That shared database and key are what make an order
idempotency key and atomic inventory decrement valid across the two upstreams.
The Worker deliberately does not manufacture or rewrite either value.

Keep `CLIENT_ORIGIN=https://rabah-store.onrender.com` (and
`SITE_URL=https://rabah-store.onrender.com`) in both backends. The Worker
preserves the browser `Origin`, so the existing Express CORS and CSRF controls
continue to make the authorization decision.

## Local verification

```powershell
cd gateway
Copy-Item .dev.vars.example .dev.vars
npm install
npm run check
npx wrangler dev
```

The automated suite covers login cookie/CSRF forwarding, upload selection,
checkout no-replay behavior, safe read failover, circuit opening, and health
recovery.

## Deployment and reversible routing plan

These are instructions only; they have **not** been run.

1. Set the two secrets (not `vars`) and deploy the Worker after review:

   ```powershell
   npx wrangler secret put PRIMARY_ORIGIN
   npx wrangler secret put FALLBACK_ORIGIN
   npx wrangler deploy
   ```

2. Exercise the workers.dev endpoint with non-production accounts first. Do
   not point the browser storefront to that hostname: host-only auth cookies
   would belong to `workers.dev`, not `rabah-store.onrender.com`.

3. For a production same-origin cutover, attach `/api/*`, `/media/*`,
   `/sitemap.xml`, and `/robots.txt` only at a Cloudflare-proxied storefront
   hostname. Start with `/api/health`, catalog GETs, then the remaining paths.
   Keep the frontend's relative URLs exactly as they are.

4. Roll back by removing those Worker routes (or restoring their prior origin
   rule). Existing frontend files, sitemap, robots file, database records, and
   browser routes are unaffected. If a Worker deployment itself needs to be
   reverted, select the prior deployment in Cloudflare or run
   `npx wrangler rollback <deployment-id>`.

`rabah-store.onrender.com` is a Render-owned hostname, so Cloudflare cannot
attach a Worker route directly to it. Preserving that exact URL and same-origin
cookies requires an existing reverse-proxy rule at Render, or a future custom
domain proxied through Cloudflare. This project intentionally does not make
that routing change.
