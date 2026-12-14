# Operations, database safety, and release checklist

This runbook documents operator-controlled procedures. No production deployment, database migration, Atlas network change, or backup/restore operation has been performed by this repository change.

## Environment and secret handling

Use the platform secret manager for Vercel and Render. Required API variables are documented in [server/README.md](../server/README.md). In production, Cloudinary's cloud name, API key, and API secret are all mandatory. Do not put credentials in the client, command history, logs, support tickets, or committed files. Rotate any credential suspected of exposure using the provider's supported process.

Configure gateway Worker variables `PRIMARY_ORIGIN`, `FALLBACK_ORIGIN`, `UPLOAD_MAX_BYTES`, `UPSTREAM_TIMEOUT_MS`, and `FALLBACK_TIMEOUT_MS`; the checked-in defaults are 4 MiB, 10 seconds, and 30 seconds respectively. The Durable Object binding and circuit settings are in `gateway/wrangler.toml`. This checked-in file has no production route attachment.

## Atlas network access

Review Atlas Network Access and database users without relaxing access as a troubleshooting shortcut. Allow only currently supported outbound IP ranges for the backend platforms, or use an approved private connectivity/static-egress option. Platform egress ranges and Atlas plan availability can change; confirm them directly with platform operators before applying a rule. Do not use `0.0.0.0/0`. Use separate least-privilege database credentials for production and test databases, and never use the production URI in tests.

## Encrypted backup and restore verification

Before any destructive database operation:

1. Confirm the target database/account and maintenance/approval window with the store owner.
2. Create a consistent Atlas snapshot or an encrypted `mongodump` archive according to the active Atlas plan and operational policy. Store the artifact only in access-controlled encrypted storage; keep encryption keys separately in the approved key manager.
3. Verify the archive can be listed/read and record its checksum, timestamp, database identity, and retention expiry. A command exit code or a file existing is not sufficient verification.
4. Restore the backup to a separate, access-restricted test database with a separate URI. Validate collections, document counts, indexes, representative order/customer relationships, and a sampled application read path. Do not point the restore target at production.
5. Keep the pre-change backup until the change is accepted and the retention period expires.

If using `mongodump`/`mongorestore`, supply the URI through a protected environment or credential mechanism and encrypt the archive before storage. Do not paste a URI containing credentials into a terminal command, CI log, issue, or documentation. Restore procedures depend on the cluster tier and selected backup method; verify Atlas-specific options before use.

## Order idempotency index migration

`order-idempotency-index-v2` replaces the global unique `idempotencyKey_1` index with a unique sparse compound `customerId_1_idempotencyKey_1` index. It does not alter order documents. It first checks for duplicate customer-scoped keys and creates/verifies the replacement before dropping the legacy index.

1. Run the default dry-run against a non-production test database and inspect the output:

   ```powershell
   cd server
   npm run migrate:order-idempotency-index
   ```

2. Restore a recent verified backup to an isolated database and test apply/checkout compatibility there first.
3. Confirm expected index behavior for guest orders and customer retries with the application owner. The `--backup-verified` option is an operator assertion, not automated evidence.
4. Only after explicit production approval, verified backup, a maintenance window, and successful isolated test, an operator may run:

   ```powershell
   npm run migrate:order-idempotency-index -- --apply --backup-verified
   ```

5. Verify the resulting indexes and checkout retry behavior, then retain migration output with the change record.

Do not run the migration as part of normal startup or deployment automation. If a rollback is needed, pause writes and assess actual index/data state. Recreating the old global index can fail if keys are duplicated across customers; restore or index recovery must be planned against a verified backup and reviewed by the database owner. Do not drop indexes or rewrite records speculatively.

## Rate limiting and direct backend access

The API limiter stores atomic fixed-window counters in the shared MongoDB database, so Vercel, Render, and direct backend requests consume the same action-specific quota. Counter keys are HMAC digests; no plaintext client IP is stored. The TTL index on `ratelimitcounters.expiresAt` should be created by the application role (or an approved deployment migration); it only cleans stale counters and is not needed for correct enforcement. If MongoDB cannot record a hit, protected requests fail closed with a generic 503 rather than bypassing the limiter.

This does not restrict public reachability of Vercel or Render backend URLs, and does not make the Cloudflare Durable Object an authorization boundary. Before requiring traffic to pass through a gateway, obtain approval for a platform-supported origin restriction or authenticated reverse proxy, test it in staging, and confirm pricing on the selected platform. No such infrastructure change is made here. MongoDB is already required; the incremental cost is its additional counter-write volume and depends on the current Atlas tier and traffic.

## Release and rollback checklist

### Before release

- Obtain store-owner approval for policy copy and contact details.
- Verify production env vars on both backends, especially database URI, JWT secret, CORS origin, cookie settings, and Cloudinary credentials. Do not copy secrets into GitHub Actions.
- Review Atlas network access and backup freshness; confirm the restore test is current.
- Run all CI checks and review dependency audit results.
- Review the deployment diff, build output, static SEO files, canonical URLs, and sitemap without changing the existing public origin or `/api` rewrite.
- Verify `/api/live`, `/api/ready`, `/api/health`, authenticated admin flows, checkout idempotency, inventory reservation/rollback, upload validation, cookies, and backend failover in a staging environment.
- Confirm rollback artifacts and the responsible operator for each platform. No automatic production deployment is configured by this repository.

### Rollback

1. Stop/hold further rollout and capture request IDs plus status/latency metrics. Logs intentionally exclude request bodies and query strings.
2. Roll back the affected application deployment using its platform's previous known-good deployment controls. Keep the same public host and rewrite/gateway architecture.
3. Re-run health, login/cookie, read-only catalog, checkout idempotency, and order/inventory checks against the rolled-back version.
4. If data or indexes changed, do not assume app rollback reverses them. Follow a separately approved backup restore/index recovery plan, tested on an isolated copy first.
5. Record the deployment/version, observed failure, request IDs, rollback, and verification outcome. Do not report the incident resolved until verified.

## Costs

No paid service, plan, or infrastructure setting was changed. Additional recurring cost for a future distributed limiter, static egress, or private Atlas connectivity cannot be estimated reliably until the provider, traffic, and current plan are selected.
