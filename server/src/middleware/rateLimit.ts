import { createHmac } from 'node:crypto';
import rateLimit, { type Options, type Store } from 'express-rate-limit';
import { env } from '../config/env.js';
import { RateLimitCounter } from '../models/RateLimitCounter.js';
import { AppError } from '../utils/AppError.js';

/**
 * MongoDB-backed fixed-window store. Every deployed API instance already
 * shares MongoDB, so the counter is shared by Vercel, Render, and any scaled
 * process without introducing another production service.
 */
export class MongoRateLimitStore implements Store {
  readonly localKeys = false;
  readonly prefix: string;

  constructor(
    private readonly namespace: string,
    private windowMs: number,
  ) {
    this.prefix = `mongo:${namespace}:`;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<{ totalHits: number; resetTime: Date }> {
    const nowMs = Date.now();
    const windowStart = Math.floor(nowMs / this.windowMs) * this.windowMs;
    const resetTime = new Date(windowStart + this.windowMs);
    const keyDigest = this.digestKey(key);
    const id = `${this.namespace}:${windowStart}:${keyDigest}`;

    try {
      const counter = await RateLimitCounter.findOneAndUpdate(
        { _id: id },
        {
          $inc: { hits: 1 },
          $setOnInsert: {
            namespace: this.namespace,
            keyDigest,
            resetAt: resetTime,
            expiresAt: resetTime,
          },
        },
        { upsert: true, new: true },
      );
      if (!counter) throw new Error('Rate-limit counter was not returned');
      return { totalHits: counter.hits, resetTime };
    } catch {
      // A missing counter must never become permission to bypass a sensitive
      // limit. The error handler turns this into a generic 503, while liveness
      // and readiness endpoints remain available outside the limiter.
      throw AppError.unavailable('Request protection is temporarily unavailable');
    }
  }

  async decrement(key: string): Promise<void> {
    const nowMs = Date.now();
    const windowStart = Math.floor(nowMs / this.windowMs) * this.windowMs;
    try {
      await RateLimitCounter.updateOne(
        { _id: `${this.namespace}:${windowStart}:${this.digestKey(key)}`, hits: { $gt: 0 } },
        { $inc: { hits: -1 } },
      );
    } catch {
      // This is used only by skipSuccessfulRequests. The request was already
      // counted, so retaining that count is the safe failure mode.
    }
  }

  async resetKey(key: string): Promise<void> {
    try {
      await RateLimitCounter.deleteMany({ namespace: this.namespace, keyDigest: this.digestKey(key) });
    } catch {
      throw AppError.unavailable('Request protection is temporarily unavailable');
    }
  }

  async resetAll(): Promise<void> {
    try {
      await RateLimitCounter.deleteMany({ namespace: this.namespace });
    } catch {
      throw AppError.unavailable('Request protection is temporarily unavailable');
    }
  }

  private digestKey(key: string): string {
    return createHmac('sha256', env.JWT_SECRET).update(`${this.namespace}\u0000${key}`).digest('base64url');
  }
}

const base = {
  standardHeaders: 'draft-7' as const,
  legacyHeaders: false,
  // Keep IPv6 users grouped by network, rather than permitting an attacker to
  // evade a limiter by rotating privacy addresses.
  ipv6Subnet: 56,
  // The store throws a generic 503 when it is unavailable; never permit a
  // request without having atomically recorded its quota consumption.
  passOnStoreError: false,
};
const msg = (m: string) => ({ success: false, error: { code: 'RATE_LIMITED', message: m } });

function shared(windowMs: number, namespace: string) {
  return { ...base, windowMs, store: new MongoRateLimitStore(namespace, windowMs) };
}

export const apiLimiter = rateLimit({ ...shared(15 * 60_000, 'api'), limit: 600, message: msg('Too many requests') });
export const authLimiter = rateLimit({ ...shared(15 * 60_000, 'auth'), limit: 10, skipSuccessfulRequests: true, message: msg('Too many login attempts, try again later') });
export const orderLimiter = rateLimit({ ...shared(60 * 60_000, 'orders'), limit: 20, message: msg('Too many orders from this connection') });
// Shipping quotes and proof uploads have their own budgets so they cannot use up the order quota.
export const quoteLimiter = rateLimit({ ...shared(60 * 60_000, 'shipping-quote'), limit: 120, message: msg('Too many shipping quote requests') });
export const proofLimiter = rateLimit({ ...shared(60 * 60_000, 'payment-proof'), limit: 15, message: msg('Too many payment proof uploads') });
export const trackingLimiter = rateLimit({ ...shared(15 * 60_000, 'tracking'), limit: 12, message: msg('Too many tracking attempts, try again later') });
export const newsletterLimiter = rateLimit({ ...shared(60 * 60_000, 'newsletter'), limit: 10, message: msg('Too many requests') });
