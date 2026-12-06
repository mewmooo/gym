import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AccessPayload {
  sub: string;
  email: string;
  type: 'access';
}

export interface RefreshPayload {
  sub: string;
  type: 'refresh';
}

export const signAccessToken = (userId: string, email: string) =>
  jwt.sign({ sub: userId, email, type: 'access' } satisfies AccessPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
  });

export const signRefreshToken = (userId: string) =>
  jwt.sign({ sub: userId, type: 'refresh' } satisfies RefreshPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_REFRESH_TTL,
  });

export function verifyToken<T extends AccessPayload | RefreshPayload>(token: string): T | null {
  try {
    return jwt.verify(token, env.JWT_SECRET) as T;
  } catch {
    return null;
  }
}
