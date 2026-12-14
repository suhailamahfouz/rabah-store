import { InferSchemaType, Schema, model } from 'mongoose';

/**
 * A single fixed-window counter used by every API process. The `_id` embeds a
 * namespace, window, and keyed digest so an IP address is never retained in
 * plaintext and every increment is an atomic single-document operation.
 */
const rateLimitCounterSchema = new Schema(
  {
    _id: { type: String, required: true },
    namespace: { type: String, required: true, index: true },
    keyDigest: { type: String, required: true },
    hits: { type: Number, required: true, default: 0, min: 0 },
    resetAt: { type: Date, required: true },
    // MongoDB's TTL monitor removes expired windows eventually. Correctness
    // does not depend on that timing because each window has a distinct _id.
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

rateLimitCounterSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type RateLimitCounterDoc = InferSchemaType<typeof rateLimitCounterSchema>;
export const RateLimitCounter = model('RateLimitCounter', rateLimitCounterSchema);
