import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../lib/errors.js';
import { verifyToken, type AccessPayload } from '../lib/jwt.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      userEmail?: string;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const cookieToken = (req as Request & { cookies?: Record<string, string> }).cookies?.access_token;
  const token = bearer ?? cookieToken;

  if (!token) return next(ApiError.auth('Token tidak ditemukan'));

  const payload = verifyToken<AccessPayload>(token);
  if (!payload || payload.type !== 'access') return next(ApiError.auth('Token tidak valid atau kedaluwarsa'));

  req.userId = payload.sub;
  req.userEmail = payload.email;
  next();
}

/** Attaches user if a valid token exists, otherwise continues anonymously. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const cookieToken = (req as Request & { cookies?: Record<string, string> }).cookies?.access_token;
  const token = bearer ?? cookieToken;
  if (token) {
    const payload = verifyToken<AccessPayload>(token);
    if (payload?.type === 'access') {
      req.userId = payload.sub;
      req.userEmail = payload.email;
    }
  }
  next();
}
