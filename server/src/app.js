// Vercel's Express builder prefers JavaScript entrypoints and requires an Express import.
import 'express';
import app from '../dist/app.js';

export default app;
