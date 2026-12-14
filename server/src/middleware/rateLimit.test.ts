import assert from 'node:assert/strict';
import test from 'node:test';
import { RateLimitCounter } from '../models/RateLimitCounter.js';
import { MongoRateLimitStore } from './rateLimit.js';

test('two API instances consume one shared atomic rate-limit counter', async () => {
  const original = (RateLimitCounter as any).findOneAndUpdate;
  const counters = new Map<string, { _id: string; hits: number; namespace: string; keyDigest: string; resetAt: Date; expiresAt: Date }>();
  (RateLimitCounter as any).findOneAndUpdate = async (filter: { _id: string }, update: any) => {
    const current = counters.get(filter._id) ?? { _id: filter._id, hits: 0, ...update.$setOnInsert };
    current.hits += update.$inc.hits;
    counters.set(filter._id, current);
    return { ...current };
  };

  try {
    // Separate store objects stand in for two separately deployed processes.
    const instanceA = new MongoRateLimitStore('tracking-test', 60_000);
    const instanceB = new MongoRateLimitStore('tracking-test', 60_000);
    const results = await Promise.all([
      instanceA.increment('client-ip'),
      instanceB.increment('client-ip'),
    ]);

    assert.deepEqual(results.map(result => result.totalHits).sort(), [1, 2]);
    assert.equal(counters.size, 1);
    assert.equal((await instanceA.increment('client-ip')).totalHits, 3);
  } finally {
    (RateLimitCounter as any).findOneAndUpdate = original;
  }
});

test('a shared-store failure rejects the request instead of allowing an uncounted hit', async () => {
  const original = (RateLimitCounter as any).findOneAndUpdate;
  (RateLimitCounter as any).findOneAndUpdate = async () => { throw new Error('database unavailable'); };

  try {
    const store = new MongoRateLimitStore('tracking-test', 60_000);
    await assert.rejects(
      () => store.increment('client-ip'),
      (error: any) => error?.statusCode === 503 && error?.code === 'SERVICE_UNAVAILABLE',
    );
  } finally {
    (RateLimitCounter as any).findOneAndUpdate = original;
  }
});
