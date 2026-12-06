import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { ensureUserDefaults } from '../../services/user-bootstrap.js';
import { isAiConfigured } from '../../config/env.js';

export const profileRouter = Router();
profileRouter.use(authenticate);

const profileSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  birthDate: z.coerce.date().nullable().optional(),
  heightCm: z.number().min(50).max(260).nullable().optional(),
  weightKg: z.number().min(20).max(400).nullable().optional(),
  biologicalSex: z.enum(['male', 'female', 'other']).nullable().optional(),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']).optional(),
  experience: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  weeklyDays: z.number().int().min(1).max(7).optional(),
  sessionMinutes: z.number().int().min(15).max(180).optional(),
  equipment: z.array(z.string()).optional(),
  trainingPrefs: z.array(z.string()).optional(),
  nutritionPrefs: z.array(z.string()).optional(),
  onboardingComplete: z.boolean().optional(),
  onboardingData: z.any().optional(),
});

profileRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      include: { profile: true, preferences: true, level: true },
    });
    if (!user) throw ApiError.notFound('Pengguna tidak ditemukan');
    res.json(
      ok({
        email: user.email,
        profile: user.profile,
        preferences: user.preferences,
        level: user.level,
        onboardingComplete: user.profile?.onboardingComplete ?? false,
      }),
    );
  }),
);

profileRouter.put(
  '/',
  validate(profileSchema),
  asyncHandler(async (req, res) => {
    const data = req.body as z.infer<typeof profileSchema>;
    const profile = await prisma.userProfile.upsert({
      where: { userId: req.userId! },
      create: { userId: req.userId!, name: data.name ?? 'Pengguna', ...data },
      update: data,
    });
    if (data.onboardingComplete) await ensureUserDefaults(req.userId!);
    res.json(ok(profile, 'Profil diperbarui'));
  }),
);

const prefsSchema = z.object({
  locale: z.enum(['id', 'en']).optional(),
  units: z.enum(['metric', 'imperial']).optional(),
  timezone: z.string().optional(),
  nutritionDetail: z.enum(['calories', 'macros', 'full']).optional(),
  aiDataUsage: z.boolean().optional(),
  aiProactivity: z.enum(['quiet', 'balanced', 'active']).optional(),
  theme: z.enum(['dark', 'light']).optional(),
});

profileRouter.get(
  '/preferences',
  asyncHandler(async (req, res) => {
    const prefs = await prisma.userPreferences.upsert({
      where: { userId: req.userId! },
      create: { userId: req.userId! },
      update: {},
    });
    res.json(ok(prefs));
  }),
);

profileRouter.put(
  '/preferences',
  validate(prefsSchema),
  asyncHandler(async (req, res) => {
    const prefs = await prisma.userPreferences.upsert({
      where: { userId: req.userId! },
      create: { userId: req.userId!, ...(req.body as object) },
      update: req.body as object,
    });
    res.json(ok(prefs, 'Preferensi diperbarui'));
  }),
);

// ── Privacy & data management ──

profileRouter.get('/privacy', asyncHandler(async (req, res) => {
  const [consents, integrations, memoryCount, conversationCount] = await Promise.all([
    prisma.userConsent.findMany({ where: { userId: req.userId! } }),
    prisma.userIntegration.findMany({ where: { userId: req.userId! } }),
    prisma.aiMemory.count({ where: { userId: req.userId! } }),
    prisma.aiConversation.count({ where: { userId: req.userId! } }),
  ]);
  res.json(
    ok({
      consents,
      integrations,
      memoryCount,
      conversationCount,
      aiConfigured: isAiConfigured(),
    }),
  );
}));

profileRouter.post(
  '/consents',
  validate(z.object({ consentType: z.string(), granted: z.boolean() })),
  asyncHandler(async (req, res) => {
    const { consentType, granted } = req.body as { consentType: string; granted: boolean };
    if (granted) {
      const consent = await prisma.userConsent.create({ data: { userId: req.userId!, consentType } });
      return res.json(ok(consent, 'Persetujuan dicatat'));
    }
    await prisma.userConsent.updateMany({
      where: { userId: req.userId!, consentType, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    res.json(ok({ revoked: true }, 'Persetujuan dicabut'));
  }),
);

profileRouter.delete(
  '/data',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    // Explicit, ordered deletion. Cascade handles children; this documents intent.
    await prisma.$transaction([
      prisma.aiMemory.deleteMany({ where: { userId } }),
      prisma.aiConversation.deleteMany({ where: { userId } }),
      prisma.workoutSession.deleteMany({ where: { userId } }),
      prisma.nutritionLog.deleteMany({ where: { userId } }),
      prisma.habit.deleteMany({ where: { userId } }),
      prisma.recoveryLog.deleteMany({ where: { userId } }),
    ]);
    res.json(ok({ cleared: true }, 'Data aktivitas dihapus. Akun dan profil tetap tersimpan.'));
  }),
);

profileRouter.delete(
  '/account',
  validate(z.object({ confirm: z.literal('HAPUS') })),
  asyncHandler(async (req, res) => {
    await prisma.user.update({
      where: { id: req.userId! },
      data: { deletedAt: new Date(), email: `deleted+${Date.now()}@fitquest.local` },
    });
    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/' });
    res.json(ok({ deleted: true }, 'Akun dihapus'));
  }),
);
