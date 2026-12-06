import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { aiJson } from '../../integrations/ai/gateway.js';
import { ApiError } from '../../lib/errors.js';

/**
 * Builds a compact, structured snapshot of the user's current fitness context.
 * The AI never sees raw tables — only the slice relevant to coaching.
 */
export async function buildUserContext(userId: string) {
  const [user, activeFocus, goals, level, recentSessions, prs, nutritionTarget, recovery, habits, prefs] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true, preferences: true },
      }),
      prisma.userFitnessFocus.findFirst({
        where: { userId, isActive: true },
        include: { focus: true },
        orderBy: { startedAt: 'desc' },
      }),
      prisma.userGoal.findMany({ where: { userId, status: 'active' } }),
      prisma.userLevel.findUnique({ where: { userId } }),
      prisma.workoutSession.findMany({
        where: { userId, status: 'COMPLETED' },
        orderBy: { startedAt: 'desc' },
        take: 12,
        include: {
          exercises: {
            include: { exercise: true, sets: true },
          },
        },
      }),
      prisma.personalRecord.findMany({
        where: { userId },
        include: { exercise: true },
        orderBy: { achievedAt: 'desc' },
        take: 12,
      }),
      prisma.nutritionTarget.findFirst({ where: { userId, isActive: true } }),
      prisma.recoveryLog.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' } }),
      prisma.habit.findMany({
        where: { userId, isActive: true },
        include: { logs: { orderBy: { logDate: 'desc' }, take: 7 } },
      }),
      prisma.userPreferences.findUnique({ where: { userId } }),
    ]);

  if (!user) return null;

  const lastSessionAt = recentSessions[0]?.startedAt ?? null;
  const daysSinceLastSession = lastSessionAt
    ? Math.floor((Date.now() - lastSessionAt.getTime()) / 86_400_000)
    : null;

  const weeklyFrequency = (() => {
    const cutoff = Date.now() - 28 * 86_400_000;
    const recent = recentSessions.filter((s) => s.startedAt.getTime() >= cutoff);
    return Math.round((recent.length / 4) * 10) / 10;
  })();

  return {
    profile: user.profile
      ? {
          name: user.profile.name,
          birthDate: user.profile.birthDate,
          heightCm: user.profile.heightCm,
          weightKg: user.profile.weightKg,
          biologicalSex: user.profile.biologicalSex,
          activityLevel: user.profile.activityLevel,
          experience: user.profile.experience,
          weeklyDays: user.profile.weeklyDays,
          sessionMinutes: user.profile.sessionMinutes,
          equipment: user.profile.equipment,
          trainingPrefs: user.profile.trainingPrefs,
          nutritionPrefs: user.profile.nutritionPrefs,
        }
      : null,
    focus: activeFocus?.focus.slug ?? null,
    focusName: activeFocus?.focus.name ?? null,
    goals: goals.map((g) => ({
      title: g.title,
      type: g.goalType,
      metric: g.metric,
      target: g.targetValue,
      current: g.currentValue,
      unit: g.unit,
    })),
    level: level ? { level: level.currentLevel, totalXp: level.totalXp } : { level: 1, totalXp: 0 },
    training: {
      weeklyFrequency,
      daysSinceLastSession,
      recentSessions: recentSessions.slice(0, 6).map((s) => ({
        name: s.name,
        date: s.startedAt.toISOString().slice(0, 10),
        exercises: s.exercises.map((ex) => ({
          name: ex.exercise.name,
          sets: ex.sets.map((set) => ({
            reps: set.reps,
            loadKg: set.loadKg,
            durationSeconds: set.durationSeconds,
          })),
        })),
      })),
    },
    personalRecords: prs.map((p) => ({
      exercise: p.exercise.name,
      type: p.recordType,
      value: p.value,
      achievedAt: p.achievedAt.toISOString().slice(0, 10),
    })),
    nutrition: nutritionTarget
      ? {
          calories: nutritionTarget.calories,
          protein: nutritionTarget.protein,
          carbs: nutritionTarget.carbs,
          fat: nutritionTarget.fat,
        }
      : null,
    recovery: recovery
      ? { score: recovery.score, readiness: recovery.readiness, recordedAt: recovery.recordedAt.toISOString() }
      : null,
    habits: habits.map((h) => ({
      name: h.name,
      type: h.habitType,
      target: h.targetValue,
      streak: h.streakCount,
      recentLogs: h.logs.length,
    })),
    preferences: prefs ? { locale: prefs.locale, aiDataUsage: prefs.aiDataUsage } : null,
  };
}

export type UserContext = NonNullable<Awaited<ReturnType<typeof buildUserContext>>>;

/** Every agent requires a real user row; surface a clear error instead of `null`. */
async function requireUserContext(userId: string): Promise<UserContext> {
  const ctx = await buildUserContext(userId);
  if (!ctx) throw new ApiError('NOT_FOUND', 'Pengguna tidak ditemukan');
  return ctx;
}

/** Compact text block injected into prompts. Keeps token use predictable. */
export function contextToPrompt(ctx: UserContext): string {
  return JSON.stringify(ctx, null, 0);
}

// ── Workout Planning Agent ──

const workoutPlanSchema = z.object({
  programName: z.string(),
  summary: z.string(),
  confidence: z.enum(['high', 'medium', 'low']),
  reasoning: z.array(z.string()).default([]),
  days: z
    .array(
      z.object({
        dayNumber: z.number(),
        label: z.string(),
        weekday: z.number().nullable().optional(),
        isRestDay: z.boolean().default(false),
        exercises: z
          .array(
            z.object({
              slug: z.string(),
              name: z.string(),
              targetSets: z.number().default(3),
              targetReps: z.string().default('8-12'),
              restSeconds: z.number().default(90),
              notes: z.string().optional(),
            }),
          )
          .default([]),
      }),
    )
    .min(1),
});

export type WorkoutPlan = z.infer<typeof workoutPlanSchema>;

export async function generateWorkoutPlan(userId: string, extra?: string) {
  const ctx = await requireUserContext(userId);
  const exercises = await prisma.exercise.findMany({
    select: { slug: true, name: true, category: true, muscleGroup: true, equipment: true },
  });

  const { data } = await aiJson(
    {
      temperature: 0.4,
      maxTokens: 3000,
      messages: [
        {
          role: 'system',
          content: [
            'You are the Workout Planning Agent of FitQuest, an Indonesian fitness app.',
            'Design a weekly training program strictly from the provided user context and exercise catalog.',
            'Rules:',
            '- Only use exercise slugs that exist in the catalog.',
            '- Respect equipment availability, weeklyDays, sessionMinutes and experience level.',
            '- Include rest days where appropriate (isRestDay true, empty exercises).',
            '- Never prescribe a load for beginners; leave notes instead.',
            '- Output JSON only, matching the requested schema. Write human-readable text in Indonesian.',
          ].join('\n'),
        },
        {
          role: 'user',
          content: `USER CONTEXT:\n${contextToPrompt(ctx)}\n\nEXERCISE CATALOG:\n${JSON.stringify(exercises)}\n\n${
            extra ? `ADDITIONAL INSTRUCTION: ${extra}\n\n` : ''
          }Return JSON: { programName, summary, confidence, reasoning[], days[{dayNumber,label,weekday,isRestDay,exercises[{slug,name,targetSets,targetReps,restSeconds,notes}]}] }`,
        },
      ],
    },
    (value) => workoutPlanSchema.parse(value),
  );

  return data;
}

// ── Nutrition Agent ──

const nutritionTargetSchema = z.object({
  calories: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
  confidence: z.enum(['high', 'medium', 'low']),
  reasoning: z.array(z.string()),
});

export async function proposeNutritionTarget(userId: string) {
  const ctx = await requireUserContext(userId);
  const { data } = await aiJson(
    {
      temperature: 0.3,
      messages: [
        {
          role: 'system',
          content: [
            'You are the Nutrition Agent of FitQuest.',
            'Propose daily calorie and macro targets from the user context.',
            'Use standard evidence-based ranges (Mifflin-St Jeor style estimation is acceptable).',
            'Never present the numbers as medical advice. Explain reasoning briefly in Indonesian.',
            'Output JSON only: { calories, protein, carbs, fat, confidence, reasoning[] }',
          ].join('\n'),
        },
        { role: 'user', content: `USER CONTEXT:\n${contextToPrompt(ctx)}` },
      ],
    },
    (value) => nutritionTargetSchema.parse(value),
  );
  return data;
}

// ── Performance Analysis Agent ──

const performanceSchema = z.object({
  summary: z.string(),
  insights: z.array(z.string()),
  progressionAdvice: z.array(z.string()),
  deloadSuggested: z.boolean().default(false),
  confidence: z.enum(['high', 'medium', 'low']),
});

export async function analyzePerformance(userId: string) {
  const ctx = await requireUserContext(userId);
  const { data } = await aiJson(
    {
      temperature: 0.4,
      messages: [
        {
          role: 'system',
          content:
            'You are the Performance Analysis Agent of FitQuest. Analyse the training history and PRs. Be concrete and concise, in Indonesian. Output JSON only: { summary, insights[], progressionAdvice[], deloadSuggested, confidence }',
        },
        { role: 'user', content: `USER CONTEXT:\n${contextToPrompt(ctx)}` },
      ],
    },
    (value) => performanceSchema.parse(value),
  );
  return data;
}

// ── Recovery Agent (interpretation only — the score itself is computed deterministically) ──

const recoverySchema = z.object({
  interpretation: z.string(),
  recommendation: z.string(),
  alternative: z.string(),
  reasoning: z.array(z.string()),
  confidence: z.enum(['high', 'medium', 'low']),
});

export async function interpretRecovery(userId: string, score: number, readiness: string, factors: unknown) {
  const ctx = await requireUserContext(userId);
  const { data } = await aiJson(
    {
      temperature: 0.5,
      messages: [
        {
          role: 'system',
          content: [
            'You are the Recovery Agent of FitQuest.',
            'A deterministic engine already computed the recovery score. Your job is to interpret it and give ONE main recommendation plus ONE alternative.',
            'Never give medical diagnosis. Never claim certainty. Write in Indonesian.',
            'Output JSON only: { interpretation, recommendation, alternative, reasoning[], confidence }',
          ].join('\n'),
        },
        {
          role: 'user',
          content: `SCORE: ${score} (${readiness})\nFACTORS: ${JSON.stringify(
            factors,
          )}\nUSER CONTEXT:\n${contextToPrompt(ctx)}`,
        },
      ],
    },
    (value) => recoverySchema.parse(value),
  );
  return data;
}

// ── Safety Agent ──

const safetySchema = z.object({
  severity: z.enum(['info', 'caution', 'urgent']),
  title: z.string(),
  assessment: z.string(),
  recommendation: z.string(),
  alternatives: z.array(z.string()).default([]),
  seekMedicalHelp: z.boolean().default(false),
  reasoning: z.array(z.string()).default([]),
});

export async function assessSafety(userId: string, complaint: string, bodyArea?: string, context?: string) {
  const ctx = await requireUserContext(userId);
  const { data } = await aiJson(
    {
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: [
            'You are the Safety Agent of FitQuest.',
            'You must NOT diagnose. You must NOT guarantee an exercise is risk-free.',
            'If the reported symptoms sound serious (chest pain, numbness, sharp joint pain, dizziness, loss of function), set severity "urgent" and seekMedicalHelp true, and tell the user to stop the activity and consult a medical professional.',
            'Otherwise provide safer alternatives and a cautious recommendation. Write in Indonesian.',
            'Output JSON only: { severity, title, assessment, recommendation, alternatives[], seekMedicalHelp, reasoning[] }',
          ].join('\n'),
        },
        {
          role: 'user',
          content: `COMPLAINT: ${complaint}\nBODY AREA: ${bodyArea ?? 'unspecified'}\nEXERCISE CONTEXT: ${
            context ?? 'unspecified'
          }\nUSER CONTEXT:\n${contextToPrompt(ctx)}`,
        },
      ],
    },
    (value) => safetySchema.parse(value),
  );
  return data;
}
