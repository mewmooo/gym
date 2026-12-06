import { prisma } from '../lib/prisma.js';

const DEFAULT_HABITS = [
  { name: 'Minum 2L air', habitType: 'quantity', targetValue: 8, unit: 'gelas', icon: 'droplet', color: 'sky' },
  { name: 'Tidur 7-8 jam', habitType: 'duration', targetValue: 7, unit: 'jam', icon: 'moon', color: 'indigo' },
  { name: 'Stretching 10 menit', habitType: 'duration', targetValue: 10, unit: 'menit', icon: 'activity', color: 'emerald' },
];

const DEFAULT_NOTIFICATION_PREFS = ['workout', 'nutrition', 'habit', 'recovery', 'insight', 'achievement', 'goal'];

/**
 * Idempotent: makes sure a freshly created user has the minimum rows the app expects.
 */
export async function ensureUserDefaults(userId: string) {
  await prisma.userPreferences.upsert({ where: { userId }, create: { userId }, update: {} });

  const existingHabits = await prisma.habit.count({ where: { userId } });
  if (existingHabits === 0) {
    await prisma.habit.createMany({
      data: DEFAULT_HABITS.map((h) => ({ ...h, userId, createdBy: 'template' })),
    });
  }

  await prisma.notificationPreference.createMany({
    data: DEFAULT_NOTIFICATION_PREFS.map((category) => ({ userId, category })),
    skipDuplicates: true,
  });

  await prisma.userLevel.upsert({
    where: { userId },
    create: { userId, totalXp: 0, currentLevel: 1 },
    update: {},
  });

  // Seed the user's achievement ledger from the catalog (locked until unlockedAt is set).
  const catalog = await prisma.achievement.findMany();
  if (catalog.length > 0) {
    await prisma.userAchievement.createMany({
      data: catalog.map((a) => ({
        userId,
        achievementId: a.id,
        target: (a.criteria as { target?: number } | null)?.target ?? 1,
      })),
      skipDuplicates: true,
    });
  }
}
