import { Router } from 'express';
import { z } from 'zod';
import { hash, verify } from '@node-rs/argon2';
import crypto from 'node:crypto';
import { prisma } from '../../lib/prisma.js';
import { ApiError, ok } from '../../lib/errors.js';
import { signAccessToken, signRefreshToken, verifyToken, type RefreshPayload } from '../../lib/jwt.js';
import { env, isGoogleConfigured } from '../../config/env.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { authLimiter } from '../../middleware/rate-limit.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { ensureUserDefaults } from '../../services/user-bootstrap.js';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  name: z.string().min(1).max(80),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({ refreshToken: z.string().optional() }).optional();

const cookieOpts = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.COOKIE_SECURE,
  path: '/',
};

function issueTokens(res: import('express').Response, userId: string, email: string) {
  const accessToken = signAccessToken(userId, email);
  const refreshToken = signRefreshToken(userId);
  res.cookie('access_token', accessToken, { ...cookieOpts, maxAge: env.JWT_ACCESS_TTL * 1000 });
  res.cookie('refresh_token', refreshToken, { ...cookieOpts, maxAge: env.JWT_REFRESH_TTL * 1000 });
  return { accessToken, refreshToken, expiresIn: env.JWT_ACCESS_TTL };
}

authRouter.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { email, password, name } = req.body as z.infer<typeof registerSchema>;
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) throw ApiError.validation('Email sudah terdaftar');

    const passwordHash = await hash(password);
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash,
        profile: { create: { name } },
        preferences: { create: {} },
        level: { create: {} },
      },
    });
    await ensureUserDefaults(user.id);

    const tokens = issueTokens(res, user.id, user.email);
    res.status(201).json(ok({ user: { id: user.id, email: user.email, name }, ...tokens }, 'Registrasi berhasil'));
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { profile: true },
    });
    if (!user || !user.passwordHash || user.deletedAt) throw ApiError.auth('Email atau password salah');

    const valid = await verify(user.passwordHash, password);
    if (!valid) throw ApiError.auth('Email atau password salah');

    const tokens = issueTokens(res, user.id, user.email);
    res.json(
      ok(
        {
          user: { id: user.id, email: user.email, name: user.profile?.name ?? '' },
          onboardingComplete: user.profile?.onboardingComplete ?? false,
          ...tokens,
        },
        'Login berhasil',
      ),
    );
  }),
);

authRouter.post(
  '/refresh',
  validate(refreshSchema),
  asyncHandler(async (req, res) => {
    const token =
      (req.body as { refreshToken?: string } | undefined)?.refreshToken ??
      (req.cookies as Record<string, string> | undefined)?.refresh_token;
    if (!token) throw ApiError.auth('Refresh token tidak ditemukan');

    const payload = verifyToken<RefreshPayload>(token);
    if (!payload || payload.type !== 'refresh') throw ApiError.auth('Refresh token tidak valid');

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.deletedAt) throw ApiError.auth('Akun tidak tersedia');

    const tokens = issueTokens(res, user.id, user.email);
    res.json(ok(tokens, 'Sesi diperbarui'));
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (_req, res) => {
    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/' });
    res.json(ok({ loggedOut: true }, 'Logout berhasil'));
  }),
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { profile: true, preferences: true, level: true },
    });
    if (!user) throw ApiError.notFound('Pengguna tidak ditemukan');
    res.json(
      ok({
        id: user.id,
        email: user.email,
        profile: user.profile,
        preferences: user.preferences,
        level: user.level,
        onboardingComplete: user.profile?.onboardingComplete ?? false,
      }),
    );
  }),
);

authRouter.post(
  '/forgot-password',
  authLimiter,
  validate(z.object({ email: z.string().email() })),
  asyncHandler(async (req, res) => {
    const { email } = req.body as { email: string };
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

    // Always return success to avoid account enumeration
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      await prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 3600_000) },
      });
      // No mail provider configured — in development we return the token so the flow is testable.
      if (env.NODE_ENV !== 'production') {
        return res.json(
          ok({ resetToken: rawToken, note: 'DEV ONLY: gunakan token ini untuk reset password' }, 'Token reset dibuat'),
        );
      }
    }
    res.json(ok({ sent: true }, 'Jika email terdaftar, tautan reset telah dikirim'));
  }),
);

authRouter.post(
  '/reset-password',
  authLimiter,
  validate(z.object({ token: z.string().min(10), password: z.string().min(8) })),
  asyncHandler(async (req, res) => {
    const { token, password } = req.body as { token: string; password: string };
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.usedAt || record.expiresAt < new Date())
      throw ApiError.validation('Token reset tidak valid atau kedaluwarsa');

    const passwordHash = await hash(password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    ]);
    res.json(ok({ reset: true }, 'Password berhasil diperbarui'));
  }),
);

// ── Google Sign-In (aktif hanya jika kredensial tersedia) ──

authRouter.get('/google/status', (_req, res) => {
  res.json(ok({ enabled: isGoogleConfigured() }));
});

authRouter.post(
  '/google',
  authLimiter,
  validate(z.object({ idToken: z.string().min(10) })),
  asyncHandler(async (_req, _res) => {
    if (!isGoogleConfigured()) {
      throw new ApiError('AUTH_ERROR', 'Google Sign-In belum dikonfigurasi pada server ini');
    }
    // Placeholder: verifikasi idToken ke Google, lalu buat/tautkan user.
    throw new ApiError('AUTH_ERROR', 'Google Sign-In belum diimplementasikan');
  }),
);
