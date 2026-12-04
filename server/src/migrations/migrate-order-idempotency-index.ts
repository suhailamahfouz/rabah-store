import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import { Order } from '../models/Order.js';

const MIGRATION_VERSION = 'order-idempotency-index-v2';
const LEGACY_INDEX = 'idempotencyKey_1';
const TARGET_INDEX = 'customerId_1_idempotencyKey_1';
const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const backupVerified = args.has('--backup-verified');

async function main(): Promise<void> {
  if ([...args].some((arg) => !['--apply', '--backup-verified'].includes(arg))) {
    throw new Error('Supported options are --apply and --backup-verified.');
  }
  if (backupVerified && !apply) throw new Error('--backup-verified is valid only with --apply.');

  await connectDb();
  try {
    const indexes = await Order.collection.indexes();
    const hasLegacyIndex = indexes.some((index) => index.name === LEGACY_INDEX);
    const hasTargetIndex = indexes.some((index) => index.name === TARGET_INDEX);
    const duplicateGroups = await Order.collection.aggregate([
      { $match: { idempotencyKey: { $type: 'string' } } },
      { $group: { _id: { customerId: '$customerId', idempotencyKey: '$idempotencyKey' }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $limit: 10 },
    ]).toArray();

    console.log(JSON.stringify({
      migration: MIGRATION_VERSION,
      mode: apply ? 'apply' : 'dry-run',
      legacyIndexPresent: hasLegacyIndex,
      targetIndexPresent: hasTargetIndex,
      duplicateScopedKeys: duplicateGroups.length,
      changesRequired: !hasTargetIndex || hasLegacyIndex,
    }));

    if (!apply) return;
    if (duplicateGroups.length) throw new Error('Duplicate customer-scoped keys exist; resolve them before applying.');
    if (hasLegacyIndex && !backupVerified) {
      throw new Error('A verified backup is required before dropping the legacy index; rerun with --backup-verified.');
    }

    if (!hasTargetIndex) {
      await Order.collection.createIndex(
        { customerId: 1, idempotencyKey: 1 },
        { name: TARGET_INDEX, unique: true, sparse: true },
      );
    }

    const updatedIndexes = await Order.collection.indexes();
    if (!updatedIndexes.some((index) => index.name === TARGET_INDEX)) {
      throw new Error('Target index creation could not be verified; legacy index was not removed.');
    }
    if (hasLegacyIndex) await Order.collection.dropIndex(LEGACY_INDEX);
    console.log(JSON.stringify({ migration: MIGRATION_VERSION, status: 'complete' }));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(JSON.stringify({
    migration: MIGRATION_VERSION,
    status: 'failed',
    error: error instanceof Error ? error.name : 'Unknown error',
  }));
  process.exitCode = 1;
});
