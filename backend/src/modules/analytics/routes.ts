import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { levelProgress } from '../../services/xp.js';
import { startOfLocalDay, todayUtcDate } from '../../lib/time.js';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);

const rangeSchema = z.object({ days: z.coerce.number().min(7).max(365).default(30) });

analyticsRouter.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const today = startOfLocalDay();

    const [
      level,
      sessionsTotal,
      sessionsThisWeek,
      lastSession,
      prs,
      achievementsUnlocked,
      nutritionToday,
      target,
      recovery,
      habits,
      goals,
    ] = await Promise.all([
      prisma.userLevel.findUnique({ where: { userId } }),
      prisma.workoutSession.count({ where: { userId, status: 'COMPLETED' } }),
      prisma.workoutSession.count({
        where: { userId, status: 'COMPLETED', startedAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
      }),
      prisma.workoutSession.findFirst({
        where: { userId, status: 'COMPLETED' },
        orderBy: { startedAt: 'desc' },
      }),
      prisma.personalRecord.count({ where: { userId } }),
      prisma.userAchievement.count({ where: { userId, unlockedAt: { not: null } } }),
      prisma.nutritionLog.findMany({ where: { userId, logDate: today }, include: { items: true } }),
      prisma.nutritionTarget.findFirst({ where: { userId, isActive: true } }),
      prisma.recoveryLog.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' } }),
      prisma.habit.findMany({ where: { userId, isActive: true }, include: { logs: { where: { logDate: today } } } }),
      prisma.userGoal.findMany({ where: { userId, status: 'active' } }),
    ]);

    const caloriesToday = Math.round(
      nutritionToday.reduce((sum, l) => sum + l.items.reduce((s, i) => s + i.calories, 0), 0),
    );

    res.json(
      ok({
        level: levelProgress(level?.totalXp ?? 0),
        workout: {
          totalSessions: sessionsTotal,
          sessionsThisWeek,
          lastSessionAt: lastSession?.startedAt ?? null,
          personalRecords: prs,
        },
        nutrition: {
          caloriesToday,
          targetCalories: target?.calories ?? null,
          loggedMeals: nutritionToday.length,
        },
        recovery: recovery ? { score: recovery.score, readiness: recovery.readiness } : null,
        habits: {
          total: habits.length,
          completedToday: habits.filter((h) => h.logs[0]?.completed).length,
        },
        achievements: { unlocked: achievementsUnlocked },
        goals: goals.map((g) => ({
          id: g.id,
          title: g.title,
          type: g.goalType,
          current: g.currentValue,
          target: g.targetValue,
          unit: g.unit,
          progressPct:
            g.targetValue && g.targetValue > 0 ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100)) : 0,
        })),
      }),
    );
  }),
);

analyticsRouter.get(
  '/workout',
  validate(rangeSchema, 'query'),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const { days } = req.query as unknown as { days: number };
    const since = new Date(Date.now() - days * 86_400_000);

    const sessions = await prisma.workoutSession.findMany({
      where: { userId, status: 'COMPLETED', startedAt: { gte: since } },
      include: { exercises: { include: { exercise: true, sets: true } } },
      orderBy: { startedAt: 'asc' },
    });

    const byDate = new Map<string, { sessions: number; volume: number; sets: number; duration: number }>();
    const byExercise = new Map<string, { name: string; sessions: number; volume: number; bestLoad: number }>();

    for (const s of sessions) {
      const key = s.startedAt.toISOString().slice(0, 10);
      const volume = s.exercises.reduce(
        (sum, e) => sum + e.sets.reduce((v, set) => v + (set.loadKg ?? 0) * (set.reps ?? 0), 0),
        0,
      );
      const setCount = s.exercises.reduce((sum, e) => sum + e.sets.length, 0);
      const duration = s.finishedAt ? (s.finishedAt.getTime() - s.startedAt.getTime()) / 60000 : 0;

      const cur = byDate.get(key) ?? { sessions: 0, volume: 0, sets: 0, duration: 0 };
      cur.sessions += 1;
      cur.volume += volume;
      cur.sets += setCount;
      cur.duration += duration;
      byDate.set(key, cur);

      for (const se of s.exercises) {
        const ex = byExercise.get(se.exerciseId) ?? { name: se.exercise.name, sessions: 0, volume: 0, bestLoad: 0 };
        ex.sessions += 1;
        ex.volume += se.sets.reduce((v, set) => v + (set.loadKg ?? 0) * (set.reps ?? 0), 0);
        ex.bestLoad = Math.max(ex.bestLoad, ...se.sets.map((set) => set.loadKg ?? 0));
        byExercise.set(se.exerciseId, ex);
      }
    }

    const totalVolume = [...byDate.values()].reduce((s, d) => s + d.volume, 0);
    const totalSets = [...byDate.values()].reduce((s, d) => s + d.sets, 0);
    const totalMinutes = [...byDate.values()].reduce((s, d) => s + d.duration, 0);

    res.json(
      ok({
        summary: {
          sessions: sessions.length,
          totalVolume: Math.round(totalVolume),
          totalSets,
          totalMinutes: Math.round(totalMinutes),
          avgVolumePerSession: sessions.length ? Math.round(totalVolume / sessions.length) : 0,
          avgDurationMinutes: sessions.length ? Math.round(totalMinutes / sessions.length) : 0,
          frequencyPerWeek: Math.round((sessions.length / (days / 7)) * 10) / 10,
        },
        timeline: [...byDate.entries()].map(([date, d]) => ({
          date,
          sessions: d.sessions,
          volume: Math.round(d.volume),
          sets: d.sets,
          durationMinutes: Math.round(d.duration),
        })),
        exercises: [...byExercise.values()].sort((a, b) => b.volume - a.volume).slice(0, 12),
      }),
    );
  }),
);

analyticsRouter.get(
  '/nutrition',
  validate(rangeSchema, 'query'),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const { days } = req.query as unknown as { days: number };
    const since = new Date(todayUtcDate().getTime() - days * 86_400_000);

    const [logs, target] = await Promise.all([
      prisma.nutritionLog.findMany({
        where: { userId, logDate: { gte: since } },
        include: { items: true },
        orderBy: { logDate: 'asc' },
      }),
      prisma.nutritionTarget.findFirst({ where: { userId, isActive: true } }),
    ]);

    const byDate = new Map<string, { calories: number; protein: number; carbs: number; fat: number }>();
    for (const log of logs) {
      const key = log.logDate.toISOString().slice(0, 10);
      const cur = byDate.get(key) ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };
      for (const i of log.items) {
        cur.calories += i.calories;
        cur.protein += i.protein;
        cur.carbs += i.carbs;
        cur.fat += i.fat;
      }
      byDate.set(key, cur);
    }

    const entries = [...byDate.entries()];
    const avg = (key: 'calories' | 'protein' | 'carbs' | 'fat') =>
      entries.length ? Math.round(entries.reduce((s, [, v]) => s + v[key], 0) / entries.length) : 0;

    res.json(
      ok({
        target: target ? { calories: target.calories, protein: target.protein, carbs: target.carbs, fat: target.fat } : null,
        averages: { calories: avg('calories'), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat') },
        daysLogged: entries.length,
        timeline: entries.map(([date, v]) => ({
          date,
          calories: Math.round(v.calories),
          protein: Math.round(v.protein),
          carbs: Math.round(v.carbs),
          fat: Math.round(v.fat),
        })),
      }),
    );
  }),
);

analyticsRouter.get(
  '/recovery',
  validate(rangeSchema, 'query'),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const { days } = req.query as unknown as { days: number };
    const since = new Date(Date.now() - days * 86_400_000);

    const logs = await prisma.recoveryLog.findMany({
      where: { userId, recordedAt: { gte: since } },
      orderBy: { recordedAt: 'asc' },
    });

    const avg = logs.length ? Math.round(logs.reduce((s, l) => s + l.score, 0) / logs.length) : 0;

    // Correlate recovery with next-day training volume.
    const sessions = await prisma.workoutSession.findMany({
      where: { userId, status: 'COMPLETED', startedAt: { gte: since } },
      include: { exercises: { include: { sets: true } } },
    });

    const volumeByDate = new Map<string, number>();
    for (const s of sessions) {
      const key = s.startedAt.toISOString().slice(0, 10);
      const vol = s.exercises.reduce(
        (sum, e) => sum + e.sets.reduce((v, set) => v + (set.loadKg ?? 0) * (set.reps ?? 0), 0),
        0,
      );
      volumeByDate.set(key, (volumeByDate.get(key) ?? 0) + vol);
    }

    res.json(
      ok({
        averageScore: avg,
        dataPoints: logs.length,
        timeline: logs.map((l) => ({
          date: l.recordedAt.toISOString().slice(0, 10),
          score: l.score,
          readiness: l.readiness,
          volumeThatDay: Math.round(volumeByDate.get(l.recordedAt.toISOString().slice(0, 10)) ?? 0),
        })),
      }),
    );
  }),
);

analyticsRouter.get(
  '/goals',
  asyncHandler(async (req, res) => {
    const goals = await prisma.userGoal.findMany({
      where: { userId: req.userId!, status: { not: 'archived' } },
      include: { progress: { orderBy: { recordedAt: 'asc' } } },
      orderBy: [{ goalType: 'asc' }, { createdAt: 'desc' }],
    });

    res.json(
      ok(
        goals.map((g) => ({
          id: g.id,
          title: g.title,
          type: g.goalType,
          metric: g.metric,
          current: g.currentValue,
          target: g.targetValue,
          unit: g.unit,
          status: g.status,
          progressPct:
            g.targetValue && g.targetValue > 0 ? Math.min(100, Math.round((g.currentValue / g.targetValue) * 100)) : 0,
          history: g.progress.map((p) => ({ value: p.currentValue, recordedAt: p.recordedAt })),
        })),
      ),
    );
  }),
);

analyticsRouter.get(
  '/habits',
  validate(rangeSchema, 'query'),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const { days } = req.query as unknown as { days: number };
    const since = new Date(todayUtcDate().getTime() - days * 86_400_000);

    const habits = await prisma.habit.findMany({
      where: { userId, isActive: true },
      include: { logs: { where: { logDate: { gte: since } }, orderBy: { logDate: 'asc' } } },
    });

    res.json(
      ok(
        habits.map((h) => {
          const completed = h.logs.filter((l) => l.completed).length;
          return {
            id: h.id,
            name: h.name,
            streakCount: h.streakCount,
            bestStreak: h.bestStreak,
            completionRate: days ? Math.round((completed / days) * 100) : 0,
            completedDays: completed,
            logs: h.logs.map((l) => ({ date: l.logDate.toISOString().slice(0, 10), value: l.value, completed: l.completed })),
          };
        }),
      ),
    );
  }),
);
