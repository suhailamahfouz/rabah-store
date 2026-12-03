import { describe, expect, it } from 'vitest';
import { CircuitBreaker, type Env } from '../src/index.js';

class MemoryStorage {
  private readonly values = new Map<string, unknown>();

  async get<T>(key: string): Promise<T | undefined> {
    return this.values.get(key) as T | undefined;
  }

  async put<T>(key: string, value: T): Promise<void> {
    this.values.set(key, value);
  }
}

describe('CircuitBreaker', () => {
  it('opens the primary circuit after its configured failure threshold', async () => {
    const storage = new MemoryStorage();
    const env: Env = {
      PRIMARY_ORIGIN: 'https://rabah-store-api.vercel.app',
      FALLBACK_ORIGIN: 'https://rabah-store-api.onrender.com',
      CIRCUIT_FAILURE_THRESHOLD: '2',
      CIRCUIT_BREAKER: {} as DurableObjectNamespace,
    };
    const breaker = new CircuitBreaker({ storage } as unknown as DurableObjectState, env);

    await breaker.fetch(new Request('https://circuit.internal/report', {
      method: 'POST', body: JSON.stringify({ backend: 'primary', outcome: 'failure' }),
    }));
    await breaker.fetch(new Request('https://circuit.internal/report', {
      method: 'POST', body: JSON.stringify({ backend: 'primary', outcome: 'failure' }),
    }));
    const response = await breaker.fetch(new Request('https://circuit.internal/select?force=primary'));

    await expect(response.json()).resolves.toEqual({ backend: 'fallback', reportSuccess: false });
  });
});
