import { prisma } from '../lib/prisma.js';
import { awardXp } from './xp.js';

export interface UnlockedAchievement {
  slug: string;
  name: string;
  description: string;
  difficulty: string;
  icon: string;
  xpReward: number;
  levelUp?: { from: number; to: number };
}

/**
 * Evaluates the user's achievement ledger against live data.
 * Called after any event that can move a counter (session finish, habit log, nutrition log).
 * Returns only achievements unlocked *during this call* so the UI can pop a reward modal.
 */
export async function evaluateAchievements(userId: string): Promise<UnlockedAchievement[]> {
  const ledger = await prisma.userAchievement.findMany({
    where: { userId },
    include: { achievement: true },
  });
  if (ledger.length === 0) return [];

  const [sessionCount, totalVolume, habitLogCount, nutritionDays, prCount, streakBest] = await Promise.all([
    prisma.workoutSession.count({ where: { userId, status: 'COMPLETED' } }),
    prisma.workoutSet.aggregate({
      where: { sessionExercise: { session: { userId, status: 'COMPLETED' } } },
      _sum: { loadKg: true },
    }),
    prisma.habitLog.count({ where: { habit: { userId }, completed: true } }),
    prisma.nutritionLog
      .findMany({ where: { userId }, select: { logDate: true }, distinct: ['logDate'] })
      .then((r) => r.length),
    prisma.personalRecord.count({ where: { userId } }),
    prisma.habit.aggregate({ where: { userId }, _max: { bestStreak: true } }),
  ]);

  const metrics: Record<string, number> = {
    workout_sessions: sessionCount,
    total_volume: totalVolume._sum.loadKg ?? 0,
    habit_logs: habitLogCount,
    nutrition_days: nutritionDays,
    personal_records: prCount,
    habit_streak: streakBest._max.bestStreak ?? 0,
  };

  const unlocked: UnlockedAchievement[] = [];

  for (const entry of ledger) {
    if (entry.unlockedAt) continue;
    const criteria = (entry.achievement.criteria ?? {}) as { metric?: string; target?: number };
    const metricValue = criteria.metric ? (metrics[criteria.metric] ?? 0) : 0;
    const target = criteria.target ?? entry.target ?? 1;
    const progress = Math.min(metricValue, target);

    if (progress >= target) {
      const before = await prisma.userLevel.findUnique({ where: { userId } });
      const after = await awardXp({
        userId,
        amount: entry.achievement.xpReward,
        sourceType: 'achievement',
        sourceId: entry.achievementId,
        note: entry.achievement.name,
      });

      await prisma.userAchievement.update({
        where: { id: entry.id },
        data: { progress: target, unlockedAt: new Date() },
      });

      await prisma.notification.create({
        data: {
          userId,
          type: 'achievement',
          title: 'Achievement Terbuka!',
          content: `${entry.achievement.name} — +${entry.achievement.xpReward} XP`,
          status: 'sent',
          sentAt: new Date(),
        },
      });

      unlocked.push({
        slug: entry.achievement.slug,
        name: entry.achievement.name,
        description: entry.achievement.description,
        difficulty: entry.achievement.difficulty,
        icon: entry.achievement.icon,
        xpReward: entry.achievement.xpReward,
        levelUp:
          before && after.currentLevel > before.currentLevel
            ? { from: before.currentLevel, to: after.currentLevel }
            : undefined,
      });
    } else if (progress !== entry.progress) {
      await prisma.userAchievement.update({ where: { id: entry.id }, data: { progress } });
    }
  }

  return unlocked;
}
