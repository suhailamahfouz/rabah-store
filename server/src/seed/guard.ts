import { env } from '../config/env.js';

export function isLocalDemoSeedTarget(nodeEnv: string, mongodbUri: string, confirmation: string | undefined): boolean {
  let uri: URL;
  try {
    uri = new URL(mongodbUri);
  } catch {
    return false;
  }
  const database = uri.pathname.slice(1).split('/')[0];
  const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  return (uri.protocol === 'mongodb:' || uri.protocol === 'mongodb+srv:')
    && nodeEnv === 'development'
    && loopbackHosts.has(uri.hostname)
    && database === 'rabah_demo'
    && confirmation === 'I_UNDERSTAND_THIS_RESETS_RABAH_DEMO';
}

export function assertDemoSeedTarget(): void {
  if (!isLocalDemoSeedTarget(env.NODE_ENV, env.MONGODB_URI, process.env.DEMO_SEED_CONFIRM)) {
    throw new Error('Demo seed commands require NODE_ENV=development, a local loopback database named rabah_demo, and explicit confirmation.');
  }
}
