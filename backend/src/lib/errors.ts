export type ErrorCode =
  | 'AUTH_ERROR'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'RATE_LIMITED'
  | 'AI_UNAVAILABLE'
  | 'AI_INVALID_OUTPUT'
  | 'STORAGE_ERROR'
  | 'SYNC_CONFLICT'
  | 'INTERNAL_ERROR';

const statusByCode: Record<ErrorCode, number> = {
  AUTH_ERROR: 401,
  VALIDATION_ERROR: 422,
  NOT_FOUND: 404,
  FORBIDDEN: 403,
  RATE_LIMITED: 429,
  AI_UNAVAILABLE: 503,
  AI_INVALID_OUTPUT: 502,
  STORAGE_ERROR: 500,
  SYNC_CONFLICT: 409,
  INTERNAL_ERROR: 500,
};

export class ApiError extends Error {
  code: ErrorCode;
  status: number;
  details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.code = code;
    this.status = statusByCode[code] ?? 500;
    this.details = details;
  }

  static notFound(msg = 'Data tidak ditemukan') {
    return new ApiError('NOT_FOUND', msg);
  }
  static forbidden(msg = 'Akses tidak diizinkan') {
    return new ApiError('FORBIDDEN', msg);
  }
  static validation(msg = 'Input tidak valid', details?: unknown) {
    return new ApiError('VALIDATION_ERROR', msg, details);
  }
  static auth(msg = 'Tidak terautentikasi') {
    return new ApiError('AUTH_ERROR', msg);
  }
}

export const ok = <T>(data: T, message = 'Request successful') => ({
  success: true as const,
  data,
  message,
});
