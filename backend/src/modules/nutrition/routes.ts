import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { idempotency } from '../../middleware/idempotency.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { aiLimiter } from '../../middleware/rate-limit.js';
import { proposeNutritionTarget } from '../../integrations/ai/agents.js';
import { evaluateAchievements } from '../../services/achievements.js';
import { toDayKey, todayUtcDate, utcDate } from '../../lib/time.js';

export const nutritionRouter = Router();
nutritionRouter.use(authenticate);

const startOfDay = (d: Date | string) => utcDate(toDayKey(d));


// ───────────────────── Journal ─────────────────────

nutritionRouter.get(
  '/journal',
  validate(z.object({ date: z.string().optional() }), 'query'),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const dateStr = (req.query as { date?: string }).date;
    const day = startOfDay(dateStr ?? new Date());
    const nextDay = new Date(day.getTime() + 86_400_000);

    const [logs, target] = await Promise.all([
      prisma.nutritionLog.findMany({
        where: { userId, logDate: { gte: day, lt: nextDay } },
        include: { items: true },
        orderBy: { loggedAt: 'asc' },
      }),
      prisma.nutritionTarget.findFirst({ where: { userId, isActive: true }, orderBy: { effectiveAt: 'desc' } }),
    ]);

    const items = logs.flatMap((l) => l.items.map((i) => ({ ...i, mealType: l.mealType, logId: l.id })));
    const totals = items.reduce(
      (acc, i) => ({
        calories: acc.calories + i.calories,
        protein: acc.protein + i.protein,
        carbs: acc.carbs + i.carbs,
        fat: acc.fat + i.fat,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );

    res.json(
      ok({
        date: day.toISOString().slice(0, 10),
        logs,
        totals: {
          calories: Math.round(totals.calories),
          protein: Math.round(totals.protein),
          carbs: Math.round(totals.carbs),
          fat: Math.round(totals.fat),
        },
        target: target
          ? { calories: target.calories, protein: target.protein, carbs: target.carbs, fat: target.fat }
          : null,
      }),
    );
  }),
);

const logSchema = z.object({
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).default('lunch'),
  date: z.string().optional(),
  source: z.enum(['manual', 'scanner', 'favorite']).default('manual'),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        foodItemId: z.string().uuid().optional(),
        name: z.string().min(1),
        quantity: z.number().min(0.1).default(1),
        servingLabel: z.string().default('1 porsi'),
        calories: z.number().min(0),
        protein: z.number().min(0).default(0),
        carbs: z.number().min(0).default(0),
        fat: z.number().min(0).default(0),
        confidence: z.number().min(0).max(1).optional(),
      }),
    )
    .min(1),
});

nutritionRouter.post(
  '/logs',
  validate(logSchema),
  idempotency(),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const body = req.body as z.infer<typeof logSchema>;
    const day = startOfDay(body.date ?? new Date());

    const log = await prisma.nutritionLog.create({
      data: {
        userId,
        logDate: day,
        mealType: body.mealType,
        source: body.source,
        notes: body.notes ?? null,
        items: {
          create: body.items.map((i) => ({
            foodItemId: i.foodItemId ?? null,
            name: i.name,
            quantity: i.quantity,
            servingLabel: i.servingLabel,
            calories: i.calories * i.quantity,
            protein: i.protein * i.quantity,
            carbs: i.carbs * i.quantity,
            fat: i.fat * i.quantity,
            confidence: i.confidence ?? null,
          })),
        },
      },
      include: { items: true },
    });

    const unlocked = await evaluateAchievements(userId);
    res.status(201).json(ok({ log, unlockedAchievements: unlocked }, 'Makanan dicatat'));
  }),
);

nutritionRouter.patch(
  '/logs/:id',
  validate(
    z.object({
      mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).optional(),
      notes: z.string().nullable().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const log = await prisma.nutritionLog.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!log) throw ApiError.notFound('Catatan tidak ditemukan');
    const updated = await prisma.nutritionLog.update({ where: { id: log.id }, data: req.body as object });
    res.json(ok(updated, 'Catatan diperbarui'));
  }),
);

nutritionRouter.delete(
  '/logs/:id',
  asyncHandler(async (req, res) => {
    const log = await prisma.nutritionLog.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!log) throw ApiError.notFound('Catatan tidak ditemukan');
    await prisma.nutritionLog.delete({ where: { id: log.id } });
    res.json(ok({ deleted: true }, 'Catatan dihapus'));
  }),
);

// Delete a single food entry (the per-item action in the journal). The parent
// log is removed only when it no longer contains any item.
nutritionRouter.delete(
  '/items/:id',
  asyncHandler(async (req, res) => {
    const item = await prisma.nutritionLogItem.findFirst({
      where: { id: req.params.id, nutritionLog: { userId: req.userId! } },
    });
    if (!item) throw ApiError.notFound('Item tidak ditemukan');
    const siblings = await prisma.nutritionLogItem.count({ where: { nutritionLogId: item.nutritionLogId } });
    await prisma.nutritionLogItem.delete({ where: { id: item.id } });
    if (siblings <= 1) {
      await prisma.nutritionLog.delete({ where: { id: item.nutritionLogId } }).catch(() => undefined);
    }
    res.json(ok({ deleted: true }, 'Item dihapus'));
  }),
);

// ───────────────────── Food database ─────────────────────

nutritionRouter.get(
  '/foods',
  validate(z.object({ q: z.string().optional(), limit: z.coerce.number().min(1).max(50).default(20) }), 'query'),
  asyncHandler(async (req, res) => {
    const { q, limit } = req.query as unknown as { q?: string; limit: number };
    const foods = await prisma.foodItem.findMany({
      where: q
        ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { nameEn: { contains: q, mode: 'insensitive' } }] }
        : {},
      take: limit,
      orderBy: [{ isIndonesian: 'desc' }, { name: 'asc' }],
    });
    res.json(ok(foods));
  }),
);

// ───────────────────── Favorites ─────────────────────

nutritionRouter.get(
  '/favorites',
  asyncHandler(async (req, res) => {
    const favorites = await prisma.foodFavorite.findMany({
      where: { userId: req.userId! },
      include: { foodItem: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json(ok(favorites));
  }),
);

nutritionRouter.post(
  '/favorites',
  validate(z.object({ foodItemId: z.string().uuid() })),
  asyncHandler(async (req, res) => {
    const { foodItemId } = req.body as { foodItemId: string };
    const food = await prisma.foodItem.findUnique({ where: { id: foodItemId } });
    if (!food) throw ApiError.notFound('Makanan tidak ditemukan');
    const favorite = await prisma.foodFavorite.upsert({
      where: { userId_foodItemId: { userId: req.userId!, foodItemId } },
      create: { userId: req.userId!, foodItemId },
      update: {},
      include: { foodItem: true },
    });
    res.status(201).json(ok(favorite, 'Ditambahkan ke favorit'));
  }),
);

nutritionRouter.delete(
  '/favorites/:id',
  asyncHandler(async (req, res) => {
    await prisma.foodFavorite.deleteMany({ where: { id: req.params.id, userId: req.userId! } });
    res.json(ok({ deleted: true }, 'Favorit dihapus'));
  }),
);

// ───────────────────── Targets ─────────────────────

nutritionRouter.get(
  '/targets',
  asyncHandler(async (req, res) => {
    const targets = await prisma.nutritionTarget.findMany({
      where: { userId: req.userId! },
      orderBy: { effectiveAt: 'desc' },
      take: 20,
    });
    res.json(ok({ current: targets.find((t) => t.isActive) ?? null, history: targets }));
  }),
);

nutritionRouter.put(
  '/targets',
  validate(
    z.object({
      calories: z.number().min(500).max(10000),
      protein: z.number().min(0).max(1000),
      carbs: z.number().min(0).max(1500),
      fat: z.number().min(0).max(500),
    }),
  ),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const body = req.body as { calories: number; protein: number; carbs: number; fat: number };
    await prisma.nutritionTarget.updateMany({ where: { userId, isActive: true }, data: { isActive: false } });
    const target = await prisma.nutritionTarget.create({
      data: { ...body, userId, approvedByUser: true },
    });
    res.status(201).json(ok(target, 'Target nutrisi diperbarui'));
  }),
);

/**
 * AI proposal is stored as a *pending* recommendation — the active target only
 * changes after the user approves it (PRD approval policy).
 */
nutritionRouter.post(
  '/targets/propose',
  aiLimiter,
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const proposal = await proposeNutritionTarget(userId);

    const recommendation = await prisma.aiRecommendation.create({
      data: {
        userId,
        type: 'nutrition_target',
        confidence: proposal.confidence,
        requiresApproval: true,
        recommendationData: {
          calories: proposal.calories,
          protein: proposal.protein,
          carbs: proposal.carbs,
          fat: proposal.fat,
          reasoning: proposal.reasoning,
        },
      },
    });

    res.status(201).json(ok({ recommendation, proposal }, 'Rekomendasi target dibuat. Tinjau sebelum diterapkan.'));
  }),
);

nutritionRouter.post(
  '/targets/apply/:recommendationId',
  idempotency(),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const rec = await prisma.aiRecommendation.findFirst({
      where: { id: req.params.recommendationId, userId, type: 'nutrition_target' },
    });
    if (!rec) throw ApiError.notFound('Rekomendasi tidak ditemukan');
    if (rec.status !== 'pending') throw ApiError.validation('Rekomendasi sudah diproses');

    const data = rec.recommendationData as { calories: number; protein: number; carbs: number; fat: number };

    await prisma.$transaction([
      prisma.nutritionTarget.updateMany({ where: { userId, isActive: true }, data: { isActive: false } }),
      prisma.nutritionTarget.create({
        data: {
          userId,
          calories: data.calories,
          protein: data.protein,
          carbs: data.carbs,
          fat: data.fat,
          approvedByUser: true,
          aiReasoning: rec.recommendationData as object,
        },
      }),
      prisma.aiRecommendation.update({
        where: { id: rec.id },
        data: { status: 'accepted', feedback: 'approved_by_user' },
      }),
    ]);

    res.json(ok({ applied: true }, 'Target nutrisi diterapkan'));
  }),
);

// ───────────────────── Analytics (nutrition slice) ─────────────────────

nutritionRouter.get(
  '/history',
  validate(z.object({ days: z.coerce.number().min(7).max(180).default(30) }), 'query'),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const { days } = req.query as unknown as { days: number };
    const since = new Date(todayUtcDate().getTime() - days * 86_400_000);

    const logs = await prisma.nutritionLog.findMany({
      where: { userId, logDate: { gte: since } },
      include: { items: true },
      orderBy: { logDate: 'asc' },
    });

    const byDate = new Map<string, { calories: number; protein: number; carbs: number; fat: number }>();
    for (const log of logs) {
      const key = log.logDate.toISOString().slice(0, 10);
      const cur = byDate.get(key) ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };
      for (const item of log.items) {
        cur.calories += item.calories;
        cur.protein += item.protein;
        cur.carbs += item.carbs;
        cur.fat += item.fat;
      }
      byDate.set(key, cur);
    }

    res.json(
      ok(
        [...byDate.entries()].map(([date, totals]) => ({
          date,
          calories: Math.round(totals.calories),
          protein: Math.round(totals.protein),
          carbs: Math.round(totals.carbs),
          fat: Math.round(totals.fat),
        })),
      ),
    );
  }),
);
