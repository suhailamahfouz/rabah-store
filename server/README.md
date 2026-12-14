# RABAH API

Express 5 / TypeScript API for the online store. It is deployed to Vercel (primary) and Render (fallback); the Angular client continues to call relative `/api/*` URLs through the existing rewrites.

## Environment

Set these in the deployment platform's secret/environment manager; do not commit a `.env` file.

| Variable | Requirement | Purpose |
|---|---|---|
| `NODE_ENV` | `production` on both deployments | Enables production security behavior |
| `MONGODB_URI` | Required | MongoDB Atlas connection string; keep credentials private |
| `JWT_SECRET` | Required, minimum 32 characters | Signs and verifies session JWTs |
| `JWT_EXPIRES_IN` | Optional; default `7d`, maximum seven days | JWT lifetime, e.g. `12h` |
| `CLIENT_ORIGIN` | Explicit in production | Comma-separated HTTPS storefront origin(s), without paths |
| `SITE_URL` | Optional; production default is the live storefront | Canonical URL and SEO output |
| `PORT` | Optional; default `4000` | HTTP listener |
| `COOKIE_SECURE` | Optional; default `false`, production cookies are secure | Secure-cookie override |
| `COOKIE_SAMESITE` | Optional; default `lax` | Cookie SameSite policy; `none` requires secure cookies |
| `UPLOAD_DIR` | Optional; default `uploads` | Local proof storage path; product-media disk fallback is blocked in production |
| `MAX_UPLOAD_MB` | Optional; default `50`, maximum `100` | In-memory upload limit |
| `CLOUDINARY_CLOUD_NAME` | All three required in production | Cloudinary cloud |
| `CLOUDINARY_API_KEY` | All three required in production | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | All three required in production | Cloudinary signing secret |
| `INTEGRATION_MONGODB_URI` | Only for explicit integration tests | Isolated test database; never use production data |

Development defaults permit the local Angular origins `http://localhost:4200` and `http://127.0.0.1:4200`. Configure the local API's MongoDB URI and JWT secret before starting it.

## Commands

```powershell
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

`npm run test:integration` requires `INTEGRATION_MONGODB_URI` pointing to an isolated test database and must not be aimed at production.

## Admin and catalog operations

Create the first administrator only after confirming the API is connected to the intended database. Set `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_NAME`, and `ADMIN_PASSWORD` in the process environment, then run `npm run create-admin`. The password must be 12-72 characters. `npm run reset-admin-password` requires `ADMIN_EMAIL` and a new password and updates only the matching existing admin.

Catalog sync upserts the intended catalog records; do not assume seed or sync scripts are safe for production. The demo `seed` and `sync-catalog` commands are restricted to `NODE_ENV=development`, a loopback MongoDB host, database `rabah_demo`, and `DEMO_SEED_CONFIRM=I_UNDERSTAND_THIS_RESETS_RABAH_DEMO`. The demo seed resets only that local database.

Normal server startup no longer runs stock conversion. The color-inventory migration is a standalone dry-run-first operation; read its source and review its generated report and backup requirements before any apply operation.

## Health and storage behavior

- `/api/live` is a liveness endpoint and does not require a database connection.
- `/api/ready` reports the current Mongoose connection state; it does not initiate a connection.
- `/api/health` remains the gateway's database-dependent health probe.
- API responses are marked no-store. Payment proof images are served only through the protected admin route and are not exposed through public static media.
- Product image uploads are checked against file signatures and declared MIME type before Cloudinary storage. Production requires valid Cloudinary configuration; local-disk product media is not an allowed production fallback.
- Rate limiting uses MongoDB atomic fixed-window counters shared by all API instances. The stored client key is an HMAC digest, not a plaintext IP. A MongoDB TTL index on `ratelimitcounters.expiresAt` cleans expired windows; correct limiting does not depend on the TTL monitor's timing. Both backends must use the same `MONGODB_URI` and `JWT_SECRET`, and the database role must be allowed to create that index. Store failures return a generic 503 rather than allowing an uncounted request.
- Limits are: login/register 10 failed attempts per 15 minutes; order tracking 12 per 15 minutes; checkout 20 per hour; payment-proof uploads 15 per hour. The general API limit remains 600 per 15 minutes and shipping quotes remain 120 per hour.

## Further operations

The `order-idempotency-index-v2` migration defaults to dry-run. Read [docs/OPERATIONS.md](../docs/OPERATIONS.md) before considering it. Never run seeds, migrations, or restore procedures against production without an independently verified backup and explicit approval.
