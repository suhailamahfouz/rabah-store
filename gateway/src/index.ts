/**
 * RABAH Store API gateway.
 *
 * The gateway deliberately proxies only the Store API and its public media/SEO
 * endpoints. It is not a general-purpose forward proxy.
 */

export type Backend = 'primary' | 'fallback';

export interface Env {
  /** Set as Worker secrets, never in wrangler.toml. */
  PRIMARY_ORIGIN: string;
  /** Set as Worker secrets, never in wrangler.toml. */
  FALLBACK_ORIGIN: string;
  UPLOAD_MAX_BYTES?: string;
  UPSTREAM_TIMEOUT_MS?: string;
  FALLBACK_TIMEOUT_MS?: string;
  CIRCUIT_FAILURE_THRESHOLD?: string;
  CIRCUIT_COOLDOWN_MS?: string;
  CIRCUIT_BREAKER: DurableObjectNamespace;
}

interface CircuitBackendState {
  failures: number;
  /** null means closed; a timestamp means open. */
  openedAt: number | null;
  probeInFlight: boolean;
}

interface CircuitState {
  primary: CircuitBackendState;
  fallback: CircuitBackendState;
}

export interface CircuitDecision {
  backend?: Backend;
  /** A health request must succeed before client traffic may use this backend. */
  probeBackend?: Backend;
  /** The caller should clear prior failure state after a normal response. */
  reportSuccess?: boolean;
}

export interface CircuitClient {
  select(forceFallback: boolean): Promise<CircuitDecision>;
  report(backend: Backend, outcome: 'success' | 'failure'): Promise<void>;
}

export interface GatewayDependencies {
  fetch?: typeof fetch;
  circuit?: CircuitClient;
}

const HOP_BY_HOP_HEADERS = [
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade',
];
const SAFE_REPLAY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const FAILURE_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524, 525, 526]);
const DEFAULT_UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_FALLBACK_TIMEOUT_MS = 30_000;
const DEFAULT_FAILURE_THRESHOLD = 3;
const DEFAULT_COOLDOWN_MS = 30_000;

function freshBackendState(): CircuitBackendState {
  return { failures: 0, openedAt: null, probeInFlight: false };
}

function freshCircuitState(): CircuitState {
  return { primary: freshBackendState(), fallback: freshBackendState() };
}

function boundedInt(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

/**
 * Durable Objects give the circuit breaker one strongly-consistent decision
 * point instead of relying on per-isolate Worker memory.
 */
export class CircuitBreaker {
  constructor(private readonly state: DurableObjectState, private readonly env: Env) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/select') {
      const result = await this.select(url.searchParams.get('force') === 'fallback');
      return json(result);
    }

    if (request.method === 'POST' && url.pathname === '/report') {
      const body = await request.json<{ backend?: Backend; outcome?: 'success' | 'failure' }>();
      if ((body.backend !== 'primary' && body.backend !== 'fallback')
        || (body.outcome !== 'success' && body.outcome !== 'failure')) {
        return json({ error: 'Invalid circuit report' }, 400);
      }
      await this.report(body.backend, body.outcome);
      return new Response(null, { status: 204 });
    }

    return new Response('Not found', { status: 404 });
  }

  private async read(): Promise<CircuitState> {
    return (await this.state.storage.get<CircuitState>('state')) ?? freshCircuitState();
  }

  private async select(forceFallback: boolean): Promise<CircuitDecision> {
    const circuit = await this.read();
    const now = Date.now();
    const first: Backend = forceFallback ? 'fallback' : 'primary';
    const second: Backend | undefined = forceFallback ? undefined : 'fallback';

    const firstDecision = this.inspect(first, circuit[first], now);
    if (firstDecision.probeBackend || firstDecision.backend) {
      if (firstDecision.probeBackend) await this.state.storage.put('state', circuit);
      return firstDecision;
    }

    if (second) {
      const secondDecision = this.inspect(second, circuit[second], now);
      if (secondDecision.probeBackend) await this.state.storage.put('state', circuit);
      return secondDecision;
    }

    return {};
  }

  private inspect(backend: Backend, state: CircuitBackendState, now: number): CircuitDecision {
    if (state.openedAt === null) {
      return { backend, reportSuccess: state.failures > 0 };
    }

    const cooldown = boundedInt(this.env.CIRCUIT_COOLDOWN_MS, DEFAULT_COOLDOWN_MS, 1_000, 10 * 60_000);
    if (!state.probeInFlight && now - state.openedAt >= cooldown) {
      state.probeInFlight = true;
      return { probeBackend: backend };
    }
    return {};
  }

  private async report(backend: Backend, outcome: 'success' | 'failure'): Promise<void> {
    const circuit = await this.read();
    const target = circuit[backend];
    if (outcome === 'success') {
      if (target.failures === 0 && target.openedAt === null && !target.probeInFlight) return;
      circuit[backend] = freshBackendState();
      await this.state.storage.put('state', circuit);
      return;
    }

    target.failures += 1;
    target.probeInFlight = false;
    const threshold = boundedInt(this.env.CIRCUIT_FAILURE_THRESHOLD, DEFAULT_FAILURE_THRESHOLD, 1, 20);
    if (target.openedAt !== null || target.failures >= threshold) target.openedAt = Date.now();
    await this.state.storage.put('state', circuit);
  }
}

class DurableCircuitClient implements CircuitClient {
  private readonly stub: DurableObjectStub;

  constructor(env: Env) {
    this.stub = env.CIRCUIT_BREAKER.get(env.CIRCUIT_BREAKER.idFromName('rabah-api-gateway'));
  }

  async select(forceFallback: boolean): Promise<CircuitDecision> {
    const response = await this.stub.fetch(`https://circuit.internal/select?force=${forceFallback ? 'fallback' : 'primary'}`);
    if (!response.ok) throw new Error('Circuit breaker unavailable');
    return response.json<CircuitDecision>();
  }

  async report(backend: Backend, outcome: 'success' | 'failure'): Promise<void> {
    const response = await this.stub.fetch('https://circuit.internal/report', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ backend, outcome }),
    });
    if (!response.ok) throw new Error('Circuit breaker report failed');
  }
}

export function createGateway(dependencies: GatewayDependencies = {}) {
  const fetchImpl = dependencies.fetch ?? fetch;

  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const requestId = crypto.randomUUID();
      if (!isGatewayPath(new URL(request.url).pathname)) return notFound(requestId);

      let config: GatewayConfig;
      try {
        config = getConfig(env);
      } catch {
        return gatewayError('GATEWAY_CONFIGURATION_ERROR', 'The API gateway is not configured.', 503, undefined, requestId);
      }

      const circuit = dependencies.circuit ?? new DurableCircuitClient(env);
      const forceFallback = shouldUseFallbackBeforeTransmission(request, config.uploadMaxBytes);
      let decision: CircuitDecision;
      try {
        decision = await selectHealthyBackend(circuit, config, forceFallback, fetchImpl);
      } catch {
        // A circuit-storage outage must not cause mutations to be replayed. The
        // primary remains the conservative single-attempt destination.
        decision = { backend: forceFallback ? 'fallback' : 'primary' };
      }

      if (!decision.backend) {
        return gatewayError('UPSTREAM_UNAVAILABLE', 'The service is temporarily unavailable. Please try again.', 503, '3', requestId);
      }

      const selected = decision.backend;
      const origin = selected === 'primary' ? config.primaryOrigin : config.fallbackOrigin;
      let upstream: Response;
      try {
        upstream = await fetchUpstream(request, origin, fetchImpl, timeoutForBackend(config, selected), requestId);
      } catch {
        await reportBestEffort(circuit, selected, 'failure');
        if (!SAFE_REPLAY_METHODS.has(request.method)) {
          return gatewayError(
            'UPSTREAM_UNCERTAIN',
            'The request outcome is unknown. Retry the checkout with the same idempotency key.',
            503,
            '1',
            requestId,
          );
        }
        return trySafeFailover(request, config, selected, circuit, fetchImpl, requestId);
      }

      if (isBackendFailure(upstream)) {
        await reportBestEffort(circuit, selected, 'failure');
        if (SAFE_REPLAY_METHODS.has(request.method)) {
          return trySafeFailover(request, config, selected, circuit, fetchImpl, requestId);
        }
        // The upstream did receive the mutation. Return its response verbatim;
        // do not submit that body to a second backend.
        return proxyResponse(upstream, new URL(request.url).pathname, requestId);
      }

      if (decision.reportSuccess) await reportBestEffort(circuit, selected, 'success');
      return proxyResponse(upstream, new URL(request.url).pathname, requestId);
    },
  };
}

interface GatewayConfig {
  primaryOrigin: URL;
  fallbackOrigin: URL;
  uploadMaxBytes: number;
  timeoutMs: number;
  fallbackTimeoutMs: number;
}

function getConfig(env: Env): GatewayConfig {
  return {
    primaryOrigin: trustedOrigin(env.PRIMARY_ORIGIN),
    fallbackOrigin: trustedOrigin(env.FALLBACK_ORIGIN),
    uploadMaxBytes: boundedInt(env.UPLOAD_MAX_BYTES, DEFAULT_UPLOAD_MAX_BYTES, 1, 100 * 1024 * 1024),
    timeoutMs: boundedInt(env.UPSTREAM_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, 1_000, 60_000),
    fallbackTimeoutMs: boundedInt(env.FALLBACK_TIMEOUT_MS, DEFAULT_FALLBACK_TIMEOUT_MS, 1_000, 60_000),
  };
}

function timeoutForBackend(config: GatewayConfig, backend: Backend): number {
  return backend === 'fallback' ? config.fallbackTimeoutMs : config.timeoutMs;
}

function trustedOrigin(value: string | undefined): URL {
  if (!value) throw new Error('missing origin');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('unsafe origin');
  }
  return url;
}

async function selectHealthyBackend(
  circuit: CircuitClient,
  config: GatewayConfig,
  forceFallback: boolean,
  fetchImpl: typeof fetch,
): Promise<CircuitDecision> {
  // At most two health probes: the selected backend, then its counterpart.
  // Client traffic is never sent to an open circuit before its probe succeeds.
  for (let attempts = 0; attempts < 2; attempts += 1) {
    const decision = await circuit.select(forceFallback);
    if (decision.backend) return decision;
    if (!decision.probeBackend) return decision;

    const origin = decision.probeBackend === 'primary' ? config.primaryOrigin : config.fallbackOrigin;
    const healthy = await probe(origin, fetchImpl, timeoutForBackend(config, decision.probeBackend));
    await circuit.report(decision.probeBackend, healthy ? 'success' : 'failure');
    if (healthy) return { backend: decision.probeBackend };
  }
  return {};
}

async function probe(origin: URL, fetchImpl: typeof fetch, timeoutMs: number): Promise<boolean> {
  const headers = new Headers({ accept: 'application/json', 'cache-control': 'no-store', 'x-rabah-gateway-probe': '1' });
  try {
    const response = await fetchWithTimeout(new Request(new URL('/api/health', origin), { headers }), fetchImpl, timeoutMs);
    return response.ok;
  } catch {
    return false;
  }
}

async function trySafeFailover(
  request: Request,
  config: GatewayConfig,
  attempted: Backend,
  circuit: CircuitClient,
  fetchImpl: typeof fetch,
  requestId: string,
): Promise<Response> {
  // Do not bounce a read from a known-failed fallback back to Vercel, and never
  // send an upload to Vercel. The only automatic replay is primary -> Render.
  if (attempted !== 'primary') {
    return gatewayError('UPSTREAM_UNAVAILABLE', 'The service is temporarily unavailable. Please try again.', 503, '3', requestId);
  }

  let fallbackDecision: CircuitDecision;
  try {
    fallbackDecision = await selectHealthyBackend(circuit, config, true, fetchImpl);
  } catch {
    fallbackDecision = { backend: 'fallback' };
  }
  if (fallbackDecision.backend !== 'fallback') {
    return gatewayError('UPSTREAM_UNAVAILABLE', 'The service is temporarily unavailable. Please try again.', 503, '3', requestId);
  }

  const fallback: Backend = 'fallback';
  const origin = config.fallbackOrigin;
  try {
    const response = await fetchUpstream(request, origin, fetchImpl, config.fallbackTimeoutMs, requestId);
    if (isBackendFailure(response)) {
      await reportBestEffort(circuit, fallback, 'failure');
      return gatewayError('UPSTREAM_UNAVAILABLE', 'The service is temporarily unavailable. Please try again.', 503, '3', requestId);
    }
    await reportBestEffort(circuit, fallback, 'success');
    return proxyResponse(response, new URL(request.url).pathname, requestId);
  } catch {
    await reportBestEffort(circuit, fallback, 'failure');
    return gatewayError('UPSTREAM_UNAVAILABLE', 'The service is temporarily unavailable. Please try again.', 503, '3', requestId);
  }
}

async function reportBestEffort(circuit: CircuitClient, backend: Backend, outcome: 'success' | 'failure'): Promise<void> {
  try {
    await circuit.report(backend, outcome);
  } catch {
    // The response safety policy does not depend on an observability write.
  }
}

function isGatewayPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/')
    || pathname === '/media' || pathname.startsWith('/media/')
    || pathname === '/sitemap.xml' || pathname === '/robots.txt';
}

function shouldUseFallbackBeforeTransmission(request: Request, maxBytes: number): boolean {
  const pathname = new URL(request.url).pathname;
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  const contentLength = request.headers.get('content-length');
  const length = contentLength && /^\d+$/.test(contentLength) ? Number(contentLength) : undefined;
  const knownUploadRoute = pathname === '/api/admin/images'
    || pathname === '/api/admin/product-images'
    || /^\/api\/orders\/[^/]+\/proof$/.test(pathname);

  // Known upload routes always use Render. This also protects chunked uploads,
  // which intentionally have no trustworthy Content-Length header.
  return knownUploadRoute || contentType.startsWith('multipart/form-data')
    || (request.method !== 'GET' && request.method !== 'HEAD' && length !== undefined && length > maxBytes);
}

function isBackendFailure(response: Response): boolean {
  return FAILURE_STATUSES.has(response.status);
}

async function fetchUpstream(request: Request, origin: URL, fetchImpl: typeof fetch, timeoutMs: number, requestId: string): Promise<Response> {
  const upstreamUrl = new URL(new URL(request.url).pathname + new URL(request.url).search, origin);
  const headers = requestHeaders(request, requestId);
  if (new URL(request.url).pathname.startsWith('/api/')) headers.set('cache-control', 'no-store');

  const init: RequestInit & { duplex?: 'half' } = {
    method: request.method,
    headers,
    redirect: 'manual',
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body;
    // Required by Node's Fetch implementation in tests; ignored by Workers.
    init.duplex = 'half';
  }
  return fetchWithTimeout(new Request(upstreamUrl, init), fetchImpl, timeoutMs);
}

function requestHeaders(request: Request, requestId: string): Headers {
  const headers = new Headers(request.headers);
  for (const header of HOP_BY_HOP_HEADERS) headers.delete(header);
  headers.delete('host');
  headers.delete('forwarded');
  headers.delete('x-real-ip');
  headers.delete('x-forwarded-host');
  headers.delete('x-forwarded-proto');
  // Do not let a caller choose the address seen by the upstream rate limiter.
  headers.delete('x-forwarded-for');
  const clientIp = request.headers.get('cf-connecting-ip');
  const cloudflareHeaders: string[] = [];
  headers.forEach((_value, name) => {
    if (name.toLowerCase().startsWith('cf-')) cloudflareHeaders.push(name);
  });
  for (const header of cloudflareHeaders) headers.delete(header);
  if (clientIp) headers.set('x-forwarded-for', clientIp);
  const clientUrl = new URL(request.url);
  headers.set('x-forwarded-host', clientUrl.host);
  headers.set('x-forwarded-proto', clientUrl.protocol.slice(0, -1));
  headers.set('x-rabah-gateway', 'cloudflare-worker');
  headers.set('x-request-id', requestId);
  return headers;
}

async function fetchWithTimeout(request: Request, fetchImpl: typeof fetch, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort('upstream timeout'), timeoutMs);
  try {
    return await fetchImpl(new Request(request, { signal: controller.signal }));
  } finally {
    clearTimeout(timeout);
  }
}

function proxyResponse(upstream: Response, pathname: string, requestId: string): Response {
  const headers = copyResponseHeaders(upstream.headers);
  headers.set('x-request-id', requestId);
  const hasCookies = getSetCookieValues(upstream.headers).length > 0;
  for (const header of HOP_BY_HOP_HEADERS) headers.delete(header);

  // Every API response may contain an account, order, or admin payload. Do not
  // rely on a route allow-list to decide whether it is safe for a shared cache.
  if (pathname === '/api' || pathname.startsWith('/api/') || hasCookies) {
    headers.set('cache-control', 'no-store, private, max-age=0');
    headers.set('pragma', 'no-cache');
    headers.set('expires', '0');
  }
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
}

function copyResponseHeaders(source: Headers): Headers {
  const headers = new Headers();
  source.forEach((value, name) => {
    if (name.toLowerCase() !== 'set-cookie') headers.append(name, value);
  });
  // Cloudflare and current Fetch implementations expose each cookie separately.
  // Appending instead of setting is essential for login/logout responses.
  for (const cookie of getSetCookieValues(source)) headers.append('set-cookie', cookie);
  return headers;
}

function getSetCookieValues(headers: Headers): string[] {
  const extended = headers as Headers & { getSetCookie?: () => string[] };
  const values = extended.getSetCookie?.();
  if (values?.length) return values;
  const value = headers.get('set-cookie');
  return value ? [value] : [];
}

function notFound(requestId: string): Response {
  return gatewayError('NOT_FOUND', 'Gateway route not found.', 404, undefined, requestId);
}

function gatewayError(code: string, message: string, status: number, retryAfter?: string, requestId?: string): Response {
  const headers = new Headers({
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store, private, max-age=0',
    pragma: 'no-cache',
  });
  if (retryAfter) headers.set('retry-after', retryAfter);
  if (requestId) headers.set('x-request-id', requestId);
  return new Response(JSON.stringify({ success: false, error: { code, message } }), { status, headers });
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return createGateway().fetch(request, env);
  },
} satisfies ExportedHandler<Env>;
