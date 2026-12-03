import mongoose from 'mongoose';
import { env } from './env.js';

let pendingConnection: Promise<void> | undefined;

export async function connectDb(): Promise<void> {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) return;
  if (pendingConnection) return pendingConnection;

  mongoose.set('strictQuery', true);
  pendingConnection = mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 })
    .then(() => { console.log('MongoDB connected'); })
    .finally(() => { pendingConnection = undefined; });
  return pendingConnection;
}
