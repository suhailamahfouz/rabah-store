import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const REQUEST_ID_PATTERN = /^[a-zA-Z0-9._:-]{8,128}$/;

function routeGroup(path: string): string {
  if (path.startsWith('/api/admin/')) return 'admin';
  if (path.startsWith('/api/orders/')) return 'orders';
  if (path.startsWith('/api/auth/')) return 'auth';
  if (path.startsWith('/api/products')) return 'products';
  if (path.startsWith('/api/categories')) return 'categories';
  if (path.startsWith('/media/')) return 'media';
  return 'other';
}

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.get('x-request-id') ?? '';
  const requestId = REQUEST_ID_PATTERN.test(incomingId) ? incomingId : randomUUID();
  const startedAt = performance.now();
  res.setHeader('x-request-id', requestId);
  res.on('finish', () => {
    console.info(JSON.stringify({
      level: 'info',
      event: 'http_request',
      requestId,
      method: req.method,
      routeGroup: routeGroup(req.path),
      statusCode: res.statusCode,
      durationMs: Math.max(0, Math.round(performance.now() - startedAt)),
    }));
  });
  next();
}
