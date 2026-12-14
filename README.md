# RABAH Store

RABAH is a bilingual Arabic/English storefront with an Angular client, an Express/TypeScript API, MongoDB Atlas persistence, and Cloudinary product media. The live storefront remains at `https://rabah-store.onrender.com`.

## Architecture

- **Storefront:** Angular SPA. API calls remain relative (`/api/*`) and are served through the existing Render rewrites.
- **API:** Express 5 / TypeScript, deployed to Vercel as primary and Render as fallback.
- **Gateway:** Cloudflare Worker with a Durable Object circuit breaker. It can select Render for uploads before forwarding a body, health-check a recovering backend, and only fail over safe-to-replay methods.
- **Data and media:** MongoDB Atlas and Cloudinary. Payment proofs remain in protected API storage; product media uses Cloudinary in production.
- **SEO:** Existing canonical storefront origin, sitemap, robots, verification assets, and storefront routes are preserved. Public policy pages have been added in Arabic and English; their content is marked as a draft until the owner approves it.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/OPERATIONS.md](docs/OPERATIONS.md) for verified behavior, operational limitations, migration, backup, and recovery procedures.

## Local development

Requirements: Node.js `>=22.12` and npm. Install dependencies separately in each package:

```powershell
cd server
npm ci
cd ..\client
npm ci
cd ..\gateway
npm ci
```

Configure the API environment in `server/.env` (see [server/README.md](server/README.md)); never commit that file. Start the API and client in separate terminals:

```powershell
cd server
npm run dev
```

```powershell
cd client
npm start
```

The Angular development server proxies relative `/api` requests to the local API. The gateway can be run separately with Wrangler after configuring its local Worker bindings and origins.

## Validation

Run package checks from each package directory:

```powershell
# client
npm test -- --watch=false
npm run build

# server
npm run typecheck
npm test
npm run build

# gateway
npm run check
```

GitHub Actions runs these checks and dependency audits. It contains no production deployment job. No MongoDB integration test is run by default; `server` documents the separately configured integration test.
There is no configured lint or browser end-to-end test runner in the package manifests, so CI does not claim either check.

## Security and production configuration

Production needs `MONGODB_URI`, a strong `JWT_SECRET` (at least 32 characters), explicit `CLIENT_ORIGIN`, and all three Cloudinary settings: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Set `NODE_ENV=production` and review cookie settings and `SITE_URL`. See [server/README.md](server/README.md) for the full variable list.

The API now has separate `/api/live` and `/api/ready` checks, correlation IDs, structured request logs without request bodies or query values, no-store headers for API responses, and signature-based image validation. The gateway forwards a generated `x-request-id` and gives Render a longer default timeout for cold starts.

**Known production blockers (not silently solved):**

- Rate limits use the existing shared MongoDB deployment, with one atomic fixed-window counter per action/client/window. Vercel and Render must keep the same `MONGODB_URI` and `JWT_SECRET`; the database role must be allowed to create/maintain the TTL index on `ratelimitcounters`. This adds MongoDB write load but no new service or environment variable. Direct backend requests receive the same application-level limits, but the backend URLs are not origin-restricted; an approved platform/proxy restriction remains a separate infrastructure decision.
- Atlas network access must be reviewed and restricted to supported backend egress or a private connectivity option. Do not use `0.0.0.0/0`.
- Policy pages are drafts with owner/legal approval placeholders, not approved store terms.
- The database migration is dry-run by default and was not run. No production records, indexes, or settings were changed.
- Component stylesheet warnings remain for the admin dashboard (11.30 kB), product detail (10.27 kB), and homepage (9.24 kB) against the 8 kB warning budget; budgets were not increased.

## Deployment and rollback

Deployments and production infrastructure changes are intentionally not automated or performed here. Before a release, use the checklist in [docs/OPERATIONS.md](docs/OPERATIONS.md): verify backups, run CI, review environment settings and platform health checks, and have a tested rollback artifact. Preserve the existing Render, Vercel, Cloudflare, Atlas, Cloudinary, and same-origin `/api` topology.

Do not treat this repository as production-ready until the blockers above and all owner approvals are resolved and verified.
