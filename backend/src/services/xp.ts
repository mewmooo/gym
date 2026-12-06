import { prisma } from '../lib/prisma.js';

/**
 * Level curve: level N requires 250 * (N-1) * N / 2 total XP (quadratic, gentle early).
 * Kept in one place so it can be recalibrated without touching callers.
 */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round((250 * (level - 1) * level) / 2);
}

export function levelFromXp(totalXp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= totalXp) level++;
  return level;
}

export function levelProgress(totalXp: number) {
  const currentLevel = levelFromXp(totalXp);
  const currentFloor = xpForLevel(currentLevel);
  const nextFloor = xpForLevel(currentLevel + 1);
  const span = nextFloor - currentFloor;
  const into = totalXp - currentFloor;
  return {
    currentLevel,
    totalXp,
    levelFloor: currentFloor,
    nextLevelXp: nextFloor,
    xpIntoLevel: into,
    xpToNextLevel: Math.max(0, nextFloor - totalXp),
    progressPct: span > 0 ? Math.min(100, Math.round((into / span) * 100)) : 100,
  };
}

/**
 * Awards XP through an immutable transaction row, then recomputes the cached level.
 * XP is only ever granted from validated achievement unlocks.
 */
export async function awardXp(params: {
  userId: string;
  amount: number;
  sourceType: string;
  sourceId?: string;
  note?: string;
}) {
  const { userId, amount, sourceType, sourceId, note } = params;
  if (amount <= 0) return levelProgress(0);

  try {
    await prisma.xpTransaction.create({ data: { userId, amount, sourceType, sourceId, note } });
  } catch (err) {
    // The ledger is append-only and each (user, source, sourceId) grants XP once.
    // A retry/replay is a no-op rather than a second reward (Handoff TR-10).
    if ((err as { code?: string }).code !== 'P2002') throw err;
  }

  const agg = await prisma.xpTransaction.aggregate({
    where: { userId },
    _sum: { amount: true },
  });
  const totalXp = agg._sum.amount ?? 0;
  const currentLevel = levelFromXp(totalXp);

  await prisma.userLevel.upsert({
    where: { userId },
    create: { userId, totalXp, currentLevel },
    update: { totalXp, currentLevel },
  });

  return levelProgress(totalXp);
}

/**
 * Full recompute used after historical data edits, so analytics/level stay consistent.
 */
export async function recomputeLevel(userId: string) {
  const agg = await prisma.xpTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  const totalXp = agg._sum.amount ?? 0;
  const currentLevel = levelFromXp(totalXp);
  await prisma.userLevel.upsert({
    where: { userId },
    create: { userId, totalXp, currentLevel },
    update: { totalXp, currentLevel },
  });
  return levelProgress(totalXp);
}
