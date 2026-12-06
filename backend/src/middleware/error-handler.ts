import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../lib/errors.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} tidak ditemukan`));
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const requestId = (req as Request & { id?: string }).id ?? '-';

  if (err instanceof ZodError) {
    return res.status(422).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Input tidak valid',
        request_id: requestId,
        details: err.flatten().fieldErrors,
      },
    });
  }

  if (err instanceof ApiError) {
    if (err.status >= 500) console.error(`[${requestId}] ${err.code}: ${err.message}`, err.details ?? '');
    return res.status(err.status).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        request_id: requestId,
        ...(err.details === undefined ? {} : { details: err.details }),
      },
    });
  }

  console.error(`[${requestId}] Unhandled error:`, err);
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server', request_id: requestId },
  });
}

export function asyncHandler<T extends (req: Request, res: Response, next: NextFunction) => Promise<unknown>>(
  fn: T,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
