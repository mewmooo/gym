import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { evaluateAchievements } from '../../services/achievements.js';
import { toDayKey, todayUtcDate, utcDate } from '../../lib/time.js';

export const habitsRouter = Router();
habitsRouter.use(authenticate);

const habitSchema = z.object({
  name: z.string().min(1).max(80),
  habitType: z.enum(['checklist', 'quantity', 'duration']).default('checklist'),
  targetValue: z.number().min(0.1).default(1),
  unit: z.string().optional(),
  scheduleDays: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]),
  icon: z.string().default('check'),
  color: z.string().default('emerald'),
});

habitsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const today = todayUtcDate();

    const habits = await prisma.habit.findMany({
      where: { userId, isActive: true },
      include: {
        logs: { where: { logDate: today } },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json(
      ok(
        habits.map((h) => {
          const todayLog = h.logs[0];
          return {
            id: h.id,
            name: h.name,
            habitType: h.habitType,
            targetValue: h.targetValue,
            unit: h.unit,
            scheduleDays: h.scheduleDays,
            icon: h.icon,
            color: h.color,
            streakCount: h.streakCount,
            bestStreak: h.bestStreak,
            createdBy: h.createdBy,
            scheduledToday: h.scheduleDays.includes(new Date().getDay()),
            todayValue: todayLog?.value ?? 0,
            completedToday: todayLog?.completed ?? false,
          };
        }),
      ),
    );
  }),
);

habitsRouter.post(
  '/',
  validate(habitSchema),
  asyncHandler(async (req, res) => {
    const habit = await prisma.habit.create({ data: { ...(req.body as object), userId: req.userId! } as never });
    res.status(201).json(ok(habit, 'Kebiasaan dibuat'));
  }),
);

habitsRouter.patch(
  '/:id',
  validate(habitSchema.partial().extend({ isActive: z.boolean().optional() })),
  asyncHandler(async (req, res) => {
    const habit = await prisma.habit.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!habit) throw ApiError.notFound('Kebiasaan tidak ditemukan');
    const updated = await prisma.habit.update({ where: { id: habit.id }, data: req.body as object });
    res.json(ok(updated, 'Kebiasaan diperbarui'));
  }),
);

habitsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const habit = await prisma.habit.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!habit) throw ApiError.notFound('Kebiasaan tidak ditemukan');
    await prisma.habit.update({ where: { id: habit.id }, data: { isActive: false } });
    res.json(ok({ archived: true }, 'Kebiasaan dihapus'));
  }),
);

/**
 * Flexible consistency streak: rest days do not break the streak as long as
 * the habit was not scheduled that day (PRD 15.4).
 */
async function recomputeStreak(habitId: string) {
  const habit = await prisma.habit.findUnique({
    where: { id: habitId },
    include: { logs: { orderBy: { logDate: 'desc' }, take: 120 } },
  });
  if (!habit) return null;

  const completedDates = new Set(
    habit.logs.filter((l) => l.completed).map((l) => l.logDate.toISOString().slice(0, 10)),
  );

  let streak = 0;
  const cursor = todayUtcDate();

  for (let i = 0; i < 365; i++) {
    const key = cursor.toISOString().slice(0, 10);
    const scheduled = habit.scheduleDays.includes(cursor.getUTCDay());

    if (completedDates.has(key)) {
      streak++;
    } else if (scheduled) {
      // A missed scheduled day ends the streak — but only if it is in the past.
      if (i > 0) break;
    }
    cursor.setTime(cursor.getTime() - 86_400_000);
  }

  const bestStreak = Math.max(habit.bestStreak, streak);
  await prisma.habit.update({ where: { id: habit.id }, data: { streakCount: streak, bestStreak } });
  return { streakCount: streak, bestStreak };
}

habitsRouter.post(
  '/:id/logs',
  validate(z.object({ value: z.number().min(0).default(1), date: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const habit = await prisma.habit.findFirst({ where: { id: req.params.id, userId } });
    if (!habit) throw ApiError.notFound('Kebiasaan tidak ditemukan');

    const body = req.body as { value: number; date?: string };
    const day = utcDate(toDayKey(body.date));

    const completed = body.value >= habit.targetValue;

    const log = await prisma.habitLog.upsert({
      where: { habitId_logDate: { habitId: habit.id, logDate: day } },
      create: { habitId: habit.id, value: body.value, logDate: day, completed },
      update: { value: body.value, completed },
    });

    const streak = await recomputeStreak(habit.id);
    const unlocked = await evaluateAchievements(userId);

    res.status(201).json(ok({ log, ...streak, unlockedAchievements: unlocked }, 'Kebiasaan dicatat'));
  }),
);

habitsRouter.get(
  '/:id/history',
  validate(z.object({ days: z.coerce.number().min(7).max(180).default(30) }), 'query'),
  asyncHandler(async (req, res) => {
    const { days } = req.query as unknown as { days: number };
    const since = new Date(todayUtcDate().getTime() - days * 86_400_000);

    const habit = await prisma.habit.findFirst({
      where: { id: req.params.id, userId: req.userId! },
      include: { logs: { where: { logDate: { gte: since } }, orderBy: { logDate: 'asc' } } },
    });
    if (!habit) throw ApiError.notFound('Kebiasaan tidak ditemukan');

    res.json(ok({ habit: { id: habit.id, name: habit.name, targetValue: habit.targetValue }, logs: habit.logs }));
  }),
);
