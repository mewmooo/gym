import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { aiJson } from '../integrations/ai/gateway.js';
import { buildUserContext, contextToPrompt } from '../integrations/ai/agents.js';
import { ApiError } from '../lib/errors.js';

export const RETURN_GAP_DAYS = 14;

const returnPlanSchema = z.object({
  summary: z.string(),
  confidence: z.enum(['high', 'medium', 'low']),
  weeks: z
    .array(
      z.object({
        weekNumber: z.number(),
        focus: z.string(),
        intensityPct: z.number(),
        volumePct: z.number(),
        notes: z.string().default(''),
      }),
    )
    .min(1),
  cautions: z.array(z.string()).default([]),
  reasoning: z.array(z.string()).default([]),
});

export type ReturnPlanData = z.infer<typeof returnPlanSchema>;

/** Detects a training break long enough to warrant a return-to-training flow. */
export async function detectTrainingBreak(userId: string) {
  const lastSession = await prisma.workoutSession.findFirst({
    where: { userId, status: 'COMPLETED' },
    orderBy: { startedAt: 'desc' },
    select: { startedAt: true, name: true },
  });

  const totalSessions = await prisma.workoutSession.count({ where: { userId, status: 'COMPLETED' } });

  if (!lastSession || totalSessions === 0) {
    return {
      hasBreak: false,
      daysSinceLastSession: null,
      lastSessionAt: null,
      isNewUser: true,
      pendingPlan: null,
    };
  }

  const days = Math.floor((Date.now() - lastSession.startedAt.getTime()) / 86_400_000);
  const pendingPlan = await prisma.returnPlan.findFirst({
    where: { userId, status: 'proposed' },
    orderBy: { createdAt: 'desc' },
  });

  return {
    hasBreak: days >= RETURN_GAP_DAYS,
    daysSinceLastSession: days,
    lastSessionAt: lastSession.startedAt,
    lastSessionName: lastSession.name,
    isNewUser: false,
    pendingPlan,
  };
}

/**
 * Estimates current capability conservatively from recent (not historical best)
 * performance, as required by PRD 12.2 and 12.3.
 */
export async function generateReturnPlan(userId: string, checkin?: Record<string, unknown>) {
  const ctx = await buildUserContext(userId);
  if (!ctx) throw new ApiError('NOT_FOUND', 'Pengguna tidak ditemukan');

  const detection = await detectTrainingBreak(userId);
  if (!detection.hasBreak) {
    throw new ApiError('VALIDATION_ERROR', `Jeda latihan belum mencapai ${RETURN_GAP_DAYS} hari`);
  }

  const { data } = await aiJson(
    {
      temperature: 0.3,
      maxTokens: 1500,
      messages: [
        {
          role: 'system',
          content: [
            'You are the Adaptive Return-to-Training Agent of FitQuest.',
            'The user has stopped training for a while and is coming back.',
            'Rules:',
            '- Base capability estimates on the MOST RECENT performance, never on all-time bests.',
            '- Build a gradual ramp: start conservative, increase over the weeks.',
            '- Never prescribe more than ~70% of previous working volume in week 1.',
            '- Include cautions about soreness and technique re-acquisition.',
            '- Write in Indonesian. Output JSON only.',
            'Schema: { summary, confidence, weeks[{weekNumber,focus,intensityPct,volumePct,notes}], cautions[], reasoning[] }',
          ].join('\n'),
        },
        {
          role: 'user',
          content: `BREAK DAYS: ${detection.daysSinceLastSession}\nCHECKIN: ${JSON.stringify(
            checkin ?? {},
          )}\nUSER CONTEXT:\n${contextToPrompt(ctx)}`,
        },
      ],
    },
    (value: unknown) => returnPlanSchema.parse(value),
  );

  const plan = await prisma.returnPlan.create({
    data: {
      userId,
      breakDays: detection.daysSinceLastSession ?? 0,
      checkinData: (checkin ?? {}) as object,
      planData: data as object,
      confidence: data.confidence,
    },
  });

  return { plan, data, detection };
}
