import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';

/**
 * Optional backend API key authentication middleware for mutation/admin endpoints.
 * If SKYTRACK_API_KEY is unset, local/demo mode permits client mutations scoped by x-client-id.
 */
export function requireApiKeyIfConfigured(req: Request, res: Response, next: NextFunction): void {
  if (!env.SKYTRACK_API_KEY) {
    next();
    return;
  }
  const provided = req.header('x-api-key') || req.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!provided || provided !== env.SKYTRACK_API_KEY) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Valid x-api-key header is required for this endpoint.',
    });
    return;
  }
  next();
}

export function getClientId(req: Request): string {
  const raw = req.header('x-client-id') || 'default';
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || 'default';
}
