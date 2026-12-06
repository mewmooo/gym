import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../lib/errors.js';

/**
 * Idempotency for mutating endpoints (Agent Handoff §6 / TR-04).
 *
 * A client sends `Idempotency-Key` with a POST. The first request reserves the
 * key, executes, and stores the response; a replay with the same key and body
 * returns the stored response instead of running the side effects again.
 *
 * Duration: 24h. Rows are also pruned opportunistically by the running app.
 */

const HEADER = 'idempotency-key';
const MIN_LEN = 8;
const MAX_LEN = 120;
const TTL_MS = 86_400_000;

export function requestFingerprint(req: Request): string {
  const body = req.body ?? {};
  return crypto.createHash('sha256').update(`${req.method}:${req.baseUrl}${req.path}:${JSON.stringify(body)}`).digest('hex');
}

async function pruneExpired() {
  await prisma.apiIdempotencyKey
    .deleteMany({ where: { createdAt: { lt: new Date(Date.now() - TTL_MS) } } })
    .catch(() => undefined);
}

export function idempotency(options: { required?: boolean } = {}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const key = req.header(HEADER)?.trim();
    if (!key) {
      if (options.required) return next(ApiError.validation('Header Idempotency-Key wajib diisi'));
      return next();
    }
    if (key.length < MIN_LEN || key.length > MAX_LEN) {
      return next(ApiError.validation(`Idempotency-Key harus ${MIN_LEN}-${MAX_LEN} karakter`));
    }
    const userId = req.userId;
    if (!userId) return next(ApiError.auth());

    const fingerprint = requestFingerprint(req);

    try {
      // Reserve first so concurrent duplicates cannot both execute.
      await prisma.apiIdempotencyKey.create({
        data: {
          userId,
          key,
          method: req.method,
          path: `${req.baseUrl}${req.path}`,
          requestHash: fingerprint,
          statusCode: 0,
          response: {},
        },
      });
    } catch (err) {
      if ((err as { code?: string }).code !== 'P2002') return next(err);

      const existing = await prisma.apiIdempotencyKey.findUnique({
        where: { userId_key: { userId, key } },
      });
      if (!existing) return next(err);
      if (existing.requestHash !== fingerprint) {
        return next(
          new ApiError('SYNC_CONFLICT', 'Idempotency-Key sudah dipakai untuk request yang berbeda', {
            key,
          }),
        );
      }
      if (existing.statusCode === 0) {
        return next(new ApiError('SYNC_CONFLICT', 'Request dengan Idempotency-Key ini sedang diproses', { key }));
      }
      return res.status(existing.statusCode).json(existing.response);
    }

    // Store the response that the handler produces, then let it go out.
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      const statusCode = res.statusCode;
      prisma.apiIdempotencyKey
        .update({
          where: { userId_key: { userId, key } },
          data: { statusCode, response: body as object },
        })
        .catch((storeErr) => console.error('Failed to store idempotent response', storeErr))
        .finally(() => originalJson(body));
      return res;
    }) as Response['json'];

    // Best-effort cleanup; never blocks the request.
    void pruneExpired();
    return next();
  };
}
