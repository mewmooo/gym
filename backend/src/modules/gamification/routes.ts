import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { levelProgress } from '../../services/xp.js';
import { proposeDynamicAchievements } from '../../services/adaptive-planning.js';
import { aiLimiter } from '../../middleware/rate-limit.js';
import { isAiConfigured } from '../../config/env.js';

export const gamificationRouter = Router();
gamificationRouter.use(authenticate);

gamificationRouter.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const [level, unlockedCount, totalCount, recent] = await Promise.all([
      prisma.userLevel.findUnique({ where: { userId } }),
      prisma.userAchievement.count({ where: { userId, unlockedAt: { not: null } } }),
      prisma.userAchievement.count({ where: { userId } }),
      prisma.xpTransaction.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 10 }),
    ]);

    const progress = levelProgress(level?.totalXp ?? 0);

    res.json(
      ok({
        ...progress,
        achievementsUnlocked: unlockedCount,
        achievementsTotal: totalCount,
        recentXp: recent,
      }),
    );
  }),
);

gamificationRouter.get(
  '/xp-history',
  validate(z.object({ limit: z.coerce.number().min(1).max(100).default(30) }), 'query'),
  asyncHandler(async (req, res) => {
    const { limit } = req.query as unknown as { limit: number };
    const transactions = await prisma.xpTransaction.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    res.json(ok(transactions));
  }),
);

// ───────────────────── Achievements ─────────────────────

export const achievementsRouter = Router();
achievementsRouter.use(authenticate);

achievementsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const [catalog, ledger] = await Promise.all([
      prisma.achievement.findMany({ orderBy: [{ difficulty: 'asc' }, { name: 'asc' }] }),
      prisma.userAchievement.findMany({ where: { userId } }),
    ]);

    const byAchievement = new Map(ledger.map((l) => [l.achievementId, l]));

    res.json(
      ok(
        catalog.map((a) => {
          const entry = byAchievement.get(a.id);
          const target = entry?.target ?? 1;
          return {
            id: a.id,
            slug: a.slug,
            name: a.name,
            description: a.description,
            category: a.category,
            difficulty: a.difficulty,
            xpReward: a.xpReward,
            icon: a.icon,
            isDynamic: a.isDynamic,
            progress: entry?.progress ?? 0,
            target,
            progressPct: Math.min(100, Math.round(((entry?.progress ?? 0) / target) * 100)),
            unlocked: Boolean(entry?.unlockedAt),
            unlockedAt: entry?.unlockedAt ?? null,
          };
        }),
      ),
    );
  }),
);

achievementsRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const unlocked = await prisma.userAchievement.findMany({
      where: { userId, unlockedAt: { not: null } },
      include: { achievement: true },
      orderBy: { unlockedAt: 'desc' },
    });
    res.json(
      ok(
        unlocked.map((u) => ({
          slug: u.achievement.slug,
          name: u.achievement.name,
          description: u.achievement.description,
          difficulty: u.achievement.difficulty,
          xpReward: u.achievement.xpReward,
          icon: u.achievement.icon,
          unlockedAt: u.unlockedAt,
        })),
      ),
    );
  }),
);

/** AI Dynamic Achievements (PRD 14.4 / FR-23). Requires user consent via AI settings. */
achievementsRouter.post(
  '/generate',
  aiLimiter,
  asyncHandler(async (req, res) => {
    if (!isAiConfigured()) {
      throw new ApiError('AI_UNAVAILABLE', 'Fitur AI belum dikonfigurasi.');
    }
    const prefs = await prisma.userPreferences.findUnique({ where: { userId: req.userId! } });
    if (prefs && !prefs.aiDataUsage) {
      throw new ApiError('FORBIDDEN', 'Pengguna belum mengizinkan penggunaan data oleh AI.');
    }
    const result = await proposeDynamicAchievements(req.userId!);
    res.status(201).json(ok(result, 'Achievement personal dibuat'));
  }),
);
