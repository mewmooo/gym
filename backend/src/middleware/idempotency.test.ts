import { describe, expect, it } from 'vitest';
import { requestFingerprint } from './idempotency.js';
import { errorHandler } from './error-handler.js';
import { ApiError } from '../lib/errors.js';

const reqFor = (over: Record<string, unknown> = {}) =>
  ({ method: 'POST', baseUrl: '/api/v1', path: '/workouts/sessions', body: { name: 'A' }, ...over }) as never;

describe('idempotency fingerprint', () => {
  it('is stable for the same request', () => {
    expect(requestFingerprint(reqFor())).toBe(requestFingerprint(reqFor()));
  });

  it('changes when the payload or path changes', () => {
    expect(requestFingerprint(reqFor())).not.toBe(requestFingerprint(reqFor({ body: { name: 'B' } })));
    expect(requestFingerprint(reqFor())).not.toBe(requestFingerprint(reqFor({ path: '/nutrition/logs' })));
  });
});

function mockRes() {
  const out: { status?: number; body?: unknown } = {};
  const res = {
    statusCode: 200,
    status(code: number) {
      out.status = code;
      res.statusCode = code;
      return res;
    },
    json(body: unknown) {
      out.body = body;
      return res;
    },
  };
  return { res: res as never, out };
}

describe('error envelope (Handoff §6)', () => {
  it('includes code, message and request_id', () => {
    const { res, out } = mockRes();
    errorHandler(new ApiError('NOT_FOUND', 'Tidak ada'), { id: 'req-123' } as never, res, (() => undefined) as never);
    const body = out.body as { error: { code: string; message: string; request_id: string } };
    expect(out.status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.request_id).toBe('req-123');
  });

  it('uses the request id even for unexpected errors', () => {
    const { res, out } = mockRes();
    errorHandler(new Error('boom'), { id: 'req-9' } as never, res, (() => undefined) as never);
    const body = out.body as { error: { code: string; request_id: string } };
    expect(out.status).toBe(500);
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(body.error.request_id).toBe('req-9');
  });
});
