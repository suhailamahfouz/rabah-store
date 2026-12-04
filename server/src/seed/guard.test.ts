import test from 'node:test';
import assert from 'node:assert/strict';
import { isLocalDemoSeedTarget } from './guard.js';

const confirmation = 'I_UNDERSTAND_THIS_RESETS_RABAH_DEMO';

test('demo seed target requires a confirmed local rabah_demo database in development', () => {
  assert.equal(isLocalDemoSeedTarget('development', 'mongodb://localhost/rabah_demo', confirmation), true);
  assert.equal(isLocalDemoSeedTarget('development', 'mongodb://[::1]/rabah_demo', confirmation), true);
  assert.equal(isLocalDemoSeedTarget('development', 'https://localhost/rabah_demo', confirmation), false);
  assert.equal(isLocalDemoSeedTarget('development', 'mongodb+srv://cluster.example.mongodb.net/rabah_demo', confirmation), false);
  assert.equal(isLocalDemoSeedTarget('production', 'mongodb://localhost/rabah_demo', confirmation), false);
  assert.equal(isLocalDemoSeedTarget('development', 'mongodb://localhost/rabah_store', confirmation), false);
  assert.equal(isLocalDemoSeedTarget('development', 'mongodb://localhost/rabah_demo', undefined), false);
});
