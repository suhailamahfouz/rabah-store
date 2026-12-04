import { describe, expect, it, vi } from 'vitest';
import {
  type Backend,
  type CircuitClient,
  type CircuitDecision,
  type Env,
  createGateway,
} from '../src/index.js';

class ScriptedCircuit implements CircuitClient {
  readonly reports: Array<{ backend: Backend; outcome: 'success' | 'failure' }> = [];
  readonly forces: boolean[] = [];

  constructor(private readonly decisions: CircuitDecision[] = [{ backend: 'primary' }]) {}

  async select(forceFallback: boolean): Promise<CircuitDecision> {
    this.forces.push(forceFallback);
    return this.decisions.shift() ?? { backend: forceFallback ? 'fallback' : 'primary' };
  }

  async report(backend: Backend, outcome: 'success' | 'failure'): Promise<void> {
    this.reports.push({ backend, outcome });
  }
}

const env: Env = {
  PRIMARY_ORIGIN: 'https://rabah-store-api.vercel.app',
  FALLBACK_ORIGIN: 'https://rabah-store-api.onrender.com',
  CIRCUIT_BREAKER: {} as DurableObjectNamespace,
};

function getSetCookies(headers: Headers): string[] {
  const extended = headers as Headers & { getSetCookie?: () => string[] };
  return extended.getSetCookie?.() ?? (headers.get('set-cookie') ? [headers.get('set-cookie')!] : []);
}

describe('RABAH API gateway', () => {
  it('preserves authentication, CSRF headers, and every HttpOnly Set-Cookie header', async () => {
    const circuit = new ScriptedCircuit();
    let forwardedRequestId: string | null = null;
    const upstream = vi.fn(async (request: Request) => {
      forwardedRequestId = request.headers.get('x-request-id');
      expect(request.url).toBe('https://rabah-store-api.vercel.app/api/auth/login');
      expect(request.headers.get('cookie')).toBe('rabah_customer=old-session');
      expect(request.headers.get('origin')).toBe('https://rabah-store.onrender.com');
      expect(request.headers.get('x-requested-with')).toBe('XMLHttpRequest');
      expect(request.headers.get('host')).toBeNull();
      expect(request.headers.get('cf-connecting-ip')).toBeNull();
      expect(request.headers.get('x-forwarded-for')).toBe('198.51.100.10');
      const headers = new Headers({ 'access-control-allow-credentials': 'true' });
      headers.append('set-cookie', 'rabah_customer=new-session; Path=/; HttpOnly; Secure; SameSite=Lax');
      headers.append('set-cookie', 'rabah_admin=; Path=/; HttpOnly; Secure; Max-Age=0');
      return new Response(JSON.stringify({ success: true }), { headers });
    });
    const gateway = createGateway({ fetch: upstream as unknown as typeof fetch, circuit });

    const response = await gateway.fetch(new Request('https://rabah-store.onrender.com/api/auth/login', {
      method: 'POST',
      headers: {
        cookie: 'rabah_customer=old-session',
        origin: 'https://rabah-store.onrender.com',
        'x-requested-with': 'XMLHttpRequest',
        'cf-connecting-ip': '198.51.100.10',
        'x-forwarded-for': 'attacker-controlled',
        'content-type': 'application/json',
      },
      body: '{"identifier":"customer@example.test","password":"secret"}',
    }), env);

    expect(response.status).toBe(200);
    expect(getSetCookies(response.headers)).toEqual([
      'rabah_customer=new-session; Path=/; HttpOnly; Secure; SameSite=Lax',
      'rabah_admin=; Path=/; HttpOnly; Secure; Max-Age=0',
    ]);
    expect(response.headers.get('cache-control')).toBe('no-store, private, max-age=0');
    expect(response.headers.get('access-control-allow-credentials')).toBe('true');
    expect(forwardedRequestId).toBeTruthy();
    expect(response.headers.get('x-request-id')).toBe(forwardedRequestId);
  });

  it('sends multipart and known upload routes to Render before Vercel receives a body', async () => {
    const circuit = new ScriptedCircuit([{ backend: 'fallback' }]);
    const received: Array<{ url: string; body: string }> = [];
    const upstream = vi.fn(async (request: Request) => {
      received.push({ url: request.url, body: await request.clone().text() });
      return new Response('{"success":true}', { status: 201 });
    });
    const gateway = createGateway({ fetch: upstream as unknown as typeof fetch, circuit });
    const form = new FormData();
    form.set('proof', new Blob(['proof bytes'], { type: 'image/png' }), 'proof.png');

    const response = await gateway.fetch(new Request('https://rabah-store.onrender.com/api/orders/RBAH-1/proof', {
      method: 'POST',
      body: form,
    }), env);

    expect(response.status).toBe(201);
    expect(received).toHaveLength(1);
    expect(received[0].url).toBe('https://rabah-store-api.onrender.com/api/orders/RBAH-1/proof');
    expect(received[0].body).toContain('proof bytes');

    // A body that is too large for the Vercel upload policy is also selected
    // for Render before the primary is contacted, even on a non-upload path.
    const oversized = await gateway.fetch(new Request('https://rabah-store.onrender.com/api/orders/track', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': '4194305' },
      body: '{}',
    }), env);
    expect(oversized.status).toBe(201);
    expect(received[1].url).toBe('https://rabah-store-api.onrender.com/api/orders/track');
    expect(circuit.forces).toEqual([true, true]);
  });

  it('does not replay a failed checkout and tells the client to retain its idempotency key', async () => {
    const circuit = new ScriptedCircuit([{ backend: 'primary' }]);
    const upstream = vi.fn(async () => { throw new Error('connection reset after upload'); });
    const gateway = createGateway({ fetch: upstream as unknown as typeof fetch, circuit });

    const response = await gateway.fetch(new Request('https://rabah-store.onrender.com/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest' },
      body: JSON.stringify({ idempotencyKey: 'order-attempt-42', items: [] }),
    }), env);

    expect(upstream).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'UPSTREAM_UNCERTAIN' } });
    expect(circuit.reports).toEqual([{ backend: 'primary', outcome: 'failure' }]);
  });

  it('uses Render for a new checkout only after the primary circuit is already open', async () => {
    const circuit = new ScriptedCircuit([{ backend: 'fallback' }]);
    const received: Array<{ url: string; body: string }> = [];
    const upstream = vi.fn(async (request: Request) => {
      received.push({ url: request.url, body: await request.clone().text() });
      return new Response('{"success":true,"data":{"orderNumber":"RBAH-1"}}', { status: 201 });
    });
    const gateway = createGateway({ fetch: upstream as unknown as typeof fetch, circuit });

    const response = await gateway.fetch(new Request('https://rabah-store.onrender.com/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest' },
      body: '{"idempotencyKey":"order-attempt-42","items":[]}',
    }), env);

    expect(response.status).toBe(201);
    expect(received).toEqual([{
      url: 'https://rabah-store-api.onrender.com/api/orders',
      body: '{"idempotencyKey":"order-attempt-42","items":[]}',
    }]);
  });

  it('fails over safe reads and health-checks Vercel before returning it to service', async () => {
    const circuit = new ScriptedCircuit([
      { backend: 'primary' },
      { backend: 'fallback' },
      { probeBackend: 'primary' },
    ]);
    const calls: string[] = [];
    let primaryProductCalls = 0;
    const upstream = vi.fn(async (request: Request) => {
      calls.push(request.url);
      if (request.url === 'https://rabah-store-api.vercel.app/api/products') {
        primaryProductCalls += 1;
        return primaryProductCalls === 1
          ? new Response('unavailable', { status: 503 })
          : new Response('{"success":true,"source":"vercel"}');
      }
      if (request.url === 'https://rabah-store-api.onrender.com/api/products') {
        return new Response('{"success":true,"source":"render"}');
      }
      if (request.url === 'https://rabah-store-api.vercel.app/api/health') {
        return new Response('{"success":true}');
      }
      return new Response('unexpected', { status: 500 });
    });
    const gateway = createGateway({ fetch: upstream as unknown as typeof fetch, circuit });

    const failedOver = await gateway.fetch(new Request('https://rabah-store.onrender.com/api/products'), env);
    expect(failedOver.status).toBe(200);
    expect(await failedOver.json()).toMatchObject({ source: 'render' });

    // The next selection is a half-open primary. A health probe happens before
    // the client read is allowed back to Vercel.
    const recovered = await gateway.fetch(new Request('https://rabah-store.onrender.com/api/products'), env);
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toMatchObject({ source: 'vercel' });
    expect(calls).toEqual([
      'https://rabah-store-api.vercel.app/api/products',
      'https://rabah-store-api.onrender.com/api/products',
      'https://rabah-store-api.vercel.app/api/health',
      'https://rabah-store-api.vercel.app/api/products',
    ]);
    expect(circuit.reports).toContainEqual({ backend: 'primary', outcome: 'success' });
  });
});
