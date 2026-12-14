import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { track } from './order.controller.js';
import { Order } from '../models/Order.js';

const accessCode = 'a'.repeat(64);
const genericFailure = 'Order not found or verification failed';

function storedOrder(overrides: Record<string, unknown> = {}) {
  return {
    orderNumber: 'RBAH-2026-00001',
    customerId: 'customer-a',
    accessTokenHash: createHash('sha256').update(accessCode).digest('hex'),
    orderStatus: 'new',
    paymentStatus: 'pending',
    deliveryEstimate: { min: 1, max: 2 },
    trackingEvents: [],
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

async function run(body: unknown, customerId?: string, order = storedOrder()) {
  const originalFindOne = Order.findOne;
  let payload: unknown;
  let nextError: any;
  (Order as any).findOne = () => ({
    select: () => ({ lean: async () => order }),
  });

  try {
    await track(
      { body, customerId } as any,
      { json(value: unknown) { payload = value; } } as any,
      (error?: unknown) => { nextError = error; },
    );
  } finally {
    (Order as any).findOne = originalFindOne;
  }
  return { payload: payload as any, nextError };
}

test('POST /orders/track rejects a phone number as the only ownership proof', async () => {
  const result = await run({ orderNumber: 'RBAH-2026-00001', phone: '01000000000' });
  assert.equal(result.payload, undefined);
  assert.equal(result.nextError?.statusCode, 404);
  assert.equal(result.nextError?.message, genericFailure);
});

test('POST /orders/track accepts the correct order access code', async () => {
  const result = await run({ orderNumber: 'RBAH-2026-00001', accessCode });
  assert.equal(result.nextError, undefined);
  assert.equal(result.payload.success, true);
  assert.equal(result.payload.data.orderNumber, 'RBAH-2026-00001');
});

test('POST /orders/track gives the same generic result for a wrong access code', async () => {
  const result = await run({ orderNumber: 'RBAH-2026-00001', accessCode: 'b'.repeat(64) });
  assert.equal(result.payload, undefined);
  assert.equal(result.nextError?.statusCode, 404);
  assert.equal(result.nextError?.message, genericFailure);
});

test('POST /orders/track permits the owning customer session but not another customer', async () => {
  const owner = await run({ orderNumber: 'RBAH-2026-00001' }, 'customer-a');
  assert.equal(owner.nextError, undefined);
  assert.equal(owner.payload.success, true);

  const otherCustomer = await run({ orderNumber: 'RBAH-2026-00001' }, 'customer-b');
  assert.equal(otherCustomer.payload, undefined);
  assert.equal(otherCustomer.nextError?.statusCode, 404);
  assert.equal(otherCustomer.nextError?.message, genericFailure);
});
