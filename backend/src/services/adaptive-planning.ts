import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { aiJson } from '../integrations/ai/gateway.js';
import { buildUserContext, contextToPrompt } from '../integrations/ai/agents.js';
import { ApiError } from '../lib/errors.js';

const substitutionSchema = z.object({
  alternatives: z
    .array(
      z.object({
        slug: z.string(),
        name: z.string(),
        reason: z.string(),
        movementPattern: z.string(),
        targetSets: z.number().default(3),
        targetReps: z.string().default('8-12'),
        confidence: z.enum(['high', 'medium', 'low']).default('medium'),
      }),
    )
    .min(1),
  explanation: z.string(),
});

/**
 * Exercise substitution agent (PRD 6.5).
 * Proposes alternatives that preserve the movement pattern of the original.
 */
export async function proposeSubstitutions(userId: string, exerciseId: string, constraint: string) {
  const ctx = await buildUserContext(userId);
  if (!ctx) throw new ApiError('NOT_FOUND', 'Pengguna tidak ditemukan');

  const original = await prisma.exercise.findUnique({ where: { id: exerciseId } });
  if (!original) throw new ApiError('NOT_FOUND', 'Latihan tidak ditemukan');

  const catalog = await prisma.exercise.findMany({
    where: { category: original.category },
    select: { slug: true, name: true, category: true, muscleGroup: true, equipment: true, isCompound: true },
  });

  const { data } = await aiJson(
    {
      temperature: 0.4,
      messages: [
        {
          role: 'system',
          content: [
            'You are the Exercise Substitution Agent of FitQuest.',
            'Propose safer/available alternatives that preserve the movement pattern of the original exercise.',
            'Only use slugs from the catalog. Respect the user equipment and the reported constraint.',
            'Write in Indonesian. Output JSON only:',
            '{ alternatives[{slug,name,reason,movementPattern,targetSets,targetReps,confidence}], explanation }',
          ].join('\n'),
        },
        {
          role: 'user',
          content: `ORIGINAL: ${JSON.stringify(original)}\nCONSTRAINT: ${constraint}\nCATALOG: ${JSON.stringify(
            catalog,
          )}\nUSER CONTEXT:\n${contextToPrompt(ctx)}`,
        },
      ],
    },
    (value: unknown) => substitutionSchema.parse(value),
  );

  return { original, ...data };
}

/**
 * AI Dynamic Achievements (PRD 14.4).
 * The AI may propose personalised milestones, but they are stored as `isDynamic`
 * with criteria derived from real metrics and only activate once created.
 */
const dynamicAchievementSchema = z.object({
  achievements: z
    .array(
      z.object({
        slug: z.string(),
        name: z.string(),
        description: z.string(),
        difficulty: z.enum(['easy', 'medium', 'hard', 'rare']),
        xpReward: z.number().min(25).max(1500),
        icon: z.string().default('sparkles'),
        metric: z.enum(['workout_sessions', 'total_volume', 'habit_logs', 'nutrition_days', 'personal_records', 'habit_streak']),
        target: z.number().min(1),
      }),
    )
    .min(1)
    .max(3),
  reasoning: z.string(),
});

export async function proposeDynamicAchievements(userId: string) {
  const ctx = await buildUserContext(userId);
  if (!ctx) throw new ApiError('NOT_FOUND', 'Pengguna tidak ditemukan');

  const existing = await prisma.achievement.findMany({ select: { slug: true, name: true } });

  const { data } = await aiJson(
    {
      temperature: 0.6,
      messages: [
        {
          role: 'system',
          content: [
            'You are the Achievement Design Agent of FitQuest.',
            'Propose 1-3 personalised, achievable milestones slightly beyond the user current level.',
            'Do NOT duplicate existing achievements. Rewards must scale with difficulty.',
            'Never propose anything that encourages overtraining or ignoring rest.',
            'Write in Indonesian. Output JSON only:',
            '{ achievements[{slug,name,description,difficulty,xpReward,icon,metric,target}], reasoning }',
          ].join('\n'),
        },
        {
          role: 'user',
          content: `EXISTING ACHIEVEMENTS: ${JSON.stringify(existing)}\nUSER CONTEXT:\n${contextToPrompt(ctx)}`,
        },
      ],
    },
    (value: unknown) => dynamicAchievementSchema.parse(value),
  );

  const created = [];
  for (const a of data.achievements) {
    const slug = `dyn-${a.slug}`.slice(0, 60);
    const exists = await prisma.achievement.findUnique({ where: { slug } });
    if (exists) continue;

    const achievement = await prisma.achievement.create({
      data: {
        slug,
        name: a.name,
        description: a.description,
        category: 'dynamic',
        difficulty: a.difficulty,
        xpReward: Math.round(a.xpReward),
        icon: a.icon,
        isDynamic: true,
        criteria: { metric: a.metric, target: a.target },
      },
    });

    await prisma.userAchievement.create({
      data: { userId, achievementId: achievement.id, target: a.target },
    });

    created.push(achievement);
  }

  return { created, reasoning: data.reasoning };
}
