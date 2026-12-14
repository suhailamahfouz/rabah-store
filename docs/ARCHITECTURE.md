# RABAH Store — verified architecture

## Production topology

```text
Browser
  └── https://rabah-store.onrender.com (Angular SPA)
        └── same-origin /api/* rewrite → API gateway
              ├── Vercel API (primary)
              └── Render API (fallback)
                    ├── MongoDB Atlas
                    └── Cloudinary (product media)
```

The deployed storefront URL, Render rewrites, Vercel primary API, Render fallback API, Cloudflare Worker gateway, MongoDB Atlas, Cloudinary, and the Durable Object circuit breaker are existing infrastructure and are not recreated by this repository change. The Worker has no public production route in its checked-in `wrangler.toml`; attaching routes is a separate manual infrastructure action.

## Responsibilities and controls

- **Client:** Angular SPA using relative `/api` requests. Admin routes are lazy-loaded. Admin state reflects API loading, empty, failure/offline, and retry conditions; demo localStorage persistence and fabricated admin data have been removed.
- **API:** Express 5, TypeScript, Mongoose, Zod, JWT cookies, Helmet, explicit CORS origins, CSRF guard, NoSQL sanitization, and MongoDB-backed route-level rate limits shared across API instances. Tracking requires an order capability or a verified customer session that owns the order; phone numbers are not ownership proof.
- **Gateway:** Cloudflare Worker selects the primary or fallback backend, routes upload requests to Render before sending their body, preserves multiple `Set-Cookie` headers, and uses a Durable Object circuit breaker. It does not replay non-idempotent methods. Render receives a separate 30-second default timeout for cold starts; primary remains 10 seconds. Request IDs are generated at the gateway and forwarded to the API.
- **Health:** `/api/live` reports process liveness independently of database connectivity. `/api/ready` reports the current Mongoose connection state. Gateway recovery probes `/api/health`, which triggers/validates database connection through the API middleware.
- **Media:** Product media must pass format signature, extension, MIME, and size checks, then uses Cloudinary in production. Payment proof handling remains separate and protected.
- **SEO:** Canonical public origin remains `https://rabah-store.onrender.com`; sitemap and robots endpoints/assets, verification assets, and prior storefront URLs are preserved. The five policy routes were added to API sitemap generation and static SEO validation.
- **Data safety:** The server does not run stock conversion at startup. The idempotency index migration is versioned and dry-run by default, with duplicate preflight and backup-confirmation guard before a destructive index drop. No migration or production data operation was run.

## Known gaps and operational constraints

1. The MongoDB-backed limiter is enforced inside each backend, so direct requests consume the same shared action counters. The backend URLs themselves are not origin-restricted, and the Durable Object is still a circuit breaker rather than an access-control boundary. Any backend-origin restriction, private connectivity, or proxy-only routing needs separate approval and platform configuration.
2. No Atlas access-list state was inspected or modified. Restrict connectivity to current supported backend egress ranges or use an approved private connectivity option. Do not use a public `0.0.0.0/0` rule.
3. Store policy text is a bilingual draft and includes explicit placeholders; owner and legal approval are required before treating it as binding or complete.
4. No verified encrypted backup/restore test against an isolated database was available in this local code review. See [OPERATIONS.md](OPERATIONS.md) for the required procedure.
5. Backend and gateway configuration changes here have not been deployed or verified against live infrastructure.

## Recovery shape

The application tier can be rolled back through the relevant platform's previous deployment/version controls; do not alter the public storefront route or same-origin `/api` rewrite during application rollback. For database recovery, restore an encrypted backup to an isolated database first and validate counts, indexes, authentication, checkout, inventory, and media references before an approved production restore. Index rollback is not assumed to be safe merely because a code deployment is rolled back.
