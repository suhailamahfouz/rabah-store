import path from 'node:path';
import express from 'express';
import type { RequestHandler } from 'express';
import { default as helmet } from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { noSqlSanitize } from './middleware/sanitize.js';
import { csrfGuard } from './middleware/csrf.js';
import { requestContext } from './middleware/requestContext.js';
import { errorHandler, notFound } from './middleware/error.js';
import { catalogRouter } from './routes/catalog.routes.js';
import { orderRouter } from './routes/order.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { adminRouter } from './routes/admin.routes.js';
import { seoRouter } from './routes/seo.routes.js';

const ensureDatabaseConnection: RequestHandler = (_req, _res, next) => {
  void connectDb().then(() => next(), next);
};

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.isProd) app.set('trust proxy', 1); // correct client IPs behind Render/Railway/Nginx

  app.use(requestContext);
  app.use('/api', (_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store, private, max-age=0', Pragma: 'no-cache', Expires: '0' });
    next();
  });
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // product images are loaded by the client origin
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, // pure JSON API
    }),
  );
  app.get('/api/live', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ success: true, status: 'ok' });
  });
  app.get('/api/ready', (_req, res) => {
    const ready = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
    res.set('Cache-Control', 'no-store')
      .status(ready ? 200 : 503)
      .json({ success: ready, status: ready ? 'ready' : 'not_ready' });
  });
  // Render connects during its explicit server startup. Vercel invokes the
  // exported Express handler directly, so it connects lazily per warm runtime.
  app.use(ensureDatabaseConnection);
  app.use(cors({
    origin(origin, callback) {
      // Requests without an Origin are non-browser/server-to-server requests.
      // Browser credential requests are limited to the explicit allow-list.
      callback(null, !origin || env.corsOrigins.includes(origin));
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
    maxAge: 600,
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(noSqlSanitize);
  app.use('/api', apiLimiter);
  app.use('/api', csrfGuard);

  // Public, non-sensitive images only. Payment proofs are NOT here (admin-gated route).
  // Product uploads have UUID filenames, so they can be cached aggressively
  // without risking an old image after an admin upload replaces it.
  app.use('/media', express.static(path.resolve(env.UPLOAD_DIR, 'public'), {
    maxAge: '1y',
    immutable: true,
    etag: true,
    index: false,
  }));

  // Expose these at the public root for production reverse proxies and under
  // /api for a static Angular deployment that already proxies API requests.
  app.use(seoRouter);
  app.use('/api', seoRouter);

  app.get('/api/health', (_req, res) => { res.set('Cache-Control', 'no-store').json({ success: true, status: 'ok' }); });

  // Public storefront API (no auth). Order creation is rate-limited at the route level.
  app.use('/api', authRouter);
  app.use('/api', adminRouter);
  app.use('/api', catalogRouter);
  app.use('/api', orderRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

// Vercel requires the module's default export to be a request handler. Keeping
// createApp named preserves Render's existing process-based startup path.
const app = createApp();
export default app;
