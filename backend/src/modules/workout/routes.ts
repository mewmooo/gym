import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { idempotency } from '../../middleware/idempotency.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { aiLimiter } from '../../middleware/rate-limit.js';
import { generateWorkoutPlan } from '../../integrations/ai/agents.js';
import { detectPersonalRecords, recordTypeLabels } from '../../services/personal-records.js';
import { proposeSubstitutions } from '../../services/adaptive-planning.js';
import { evaluateAchievements } from '../../services/achievements.js';
import { startOfLocalDay } from '../../lib/time.js';

export const workoutRouter = Router();
workoutRouter.use(authenticate);

// ───────────────────── Programs ─────────────────────

workoutRouter.get(
  '/programs',
  asyncHandler(async (req, res) => {
    const programs = await prisma.workoutProgram.findMany({
      where: { userId: req.userId!, status: { not: 'archived' } },
      include: {
        focus: true,
        days: { include: { exercises: { include: { exercise: true }, orderBy: { position: 'asc' } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(ok(programs));
  }),
);

workoutRouter.get(
  '/programs/:id',
  asyncHandler(async (req, res) => {
    const program = await prisma.workoutProgram.findFirst({
      where: { id: req.params.id, userId: req.userId! },
      include: {
        focus: true,
        days: {
          orderBy: { dayNumber: 'asc' },
          include: { exercises: { include: { exercise: true }, orderBy: { position: 'asc' } } },
        },
      },
    });
    if (!program) throw ApiError.notFound('Program tidak ditemukan');
    res.json(ok(program));
  }),
);

/**
 * Generates a program with AI and stores it as a *draft* awaiting user approval.
 * The AI never silently replaces the active program.
 */
workoutRouter.post(
  '/programs/generate',
  aiLimiter,
  validate(z.object({ extraInstruction: z.string().max(500).optional() })),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const plan = await generateWorkoutPlan(userId, req.body.extraInstruction);

    const catalog = await prisma.exercise.findMany();
    const bySlug = new Map(catalog.map((e) => [e.slug, e]));
    const activeFocus = await prisma.userFitnessFocus.findFirst({
      where: { userId, isActive: true },
      orderBy: { startedAt: 'desc' },
    });

    const unknownSlugs = plan.days
      .flatMap((d) => d.exercises.map((e) => e.slug))
      .filter((slug) => !bySlug.has(slug));

    const program = await prisma.workoutProgram.create({
      data: {
        userId,
        focusId: activeFocus?.focusId ?? null,
        name: plan.programName,
        goalSummary: plan.summary,
        status: 'draft',
        aiMeta: {
          confidence: plan.confidence,
          reasoning: plan.reasoning,
          unknownSlugs,
          generatedAt: new Date().toISOString(),
        },
        days: {
          create: plan.days.map((day) => ({
            dayNumber: day.dayNumber,
            label: day.label,
            weekday: day.weekday ?? null,
            isRestDay: day.isRestDay,
            exercises: {
              create: day.exercises
                .filter((e) => bySlug.has(e.slug))
                .map((e, index) => ({
                  exerciseId: bySlug.get(e.slug)!.id,
                  position: index,
                  targetSets: e.targetSets,
                  targetReps: e.targetReps,
                  restSeconds: e.restSeconds,
                  notes: e.notes ?? null,
                })),
            },
          })),
        },
      },
      include: {
        days: { include: { exercises: { include: { exercise: true } } } },
      },
    });

    res.status(201).json(
      ok(
        {
          program,
          plan: { summary: plan.summary, confidence: plan.confidence, reasoning: plan.reasoning },
          warnings: unknownSlugs.length ? [`${unknownSlugs.length} latihan tidak ada di katalog dan dilewati`] : [],
        },
        'Program latihan berhasil dibuat. Tinjau lalu setujui untuk mengaktifkannya.',
      ),
    );
  }),
);

workoutRouter.post(
  '/programs/:id/approve',
  idempotency(),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const program = await prisma.workoutProgram.findFirst({ where: { id: req.params.id, userId } });
    if (!program) throw ApiError.notFound('Program tidak ditemukan');

    await prisma.$transaction([
      prisma.workoutProgram.updateMany({
        where: { userId, status: 'active', id: { not: program.id } },
        data: { status: 'archived', archivedAt: new Date() },
      }),
      prisma.workoutProgram.update({ where: { id: program.id }, data: { status: 'active' } }),
    ]);

    res.json(ok({ approved: true }, 'Program diaktifkan'));
  }),
);

workoutRouter.patch(
  '/programs/:id',
  validate(z.object({ name: z.string().optional(), status: z.enum(['draft', 'active', 'archived']).optional() })),
  asyncHandler(async (req, res) => {
    const program = await prisma.workoutProgram.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!program) throw ApiError.notFound('Program tidak ditemukan');
    const updated = await prisma.workoutProgram.update({ where: { id: program.id }, data: req.body as object });
    res.json(ok(updated, 'Program diperbarui'));
  }),
);

/** Weekly schedule view: which program day maps to which weekday. */
workoutRouter.patch(
  '/programs/:id/days/:dayId',
  validate(
    z.object({
      weekday: z.number().int().min(0).max(6).nullable().optional(),
      label: z.string().optional(),
      isRestDay: z.boolean().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const day = await prisma.workoutDay.findFirst({
      where: { id: req.params.dayId, program: { id: req.params.id, userId: req.userId! } },
    });
    if (!day) throw ApiError.notFound('Hari latihan tidak ditemukan');
    const updated = await prisma.workoutDay.update({ where: { id: day.id }, data: req.body as object });
    res.json(ok(updated, 'Jadwal diperbarui'));
  }),
);

/** Missed workout handling (PRD 6.4): never silently reschedules. */
workoutRouter.post(
  '/programs/:id/days/:dayId/missed',
  validate(z.object({ action: z.enum(['skip', 'reschedule', 'ai_adjust']), newWeekday: z.number().int().min(0).max(6).optional() })),
  asyncHandler(async (req, res) => {
    const { action, newWeekday } = req.body as { action: 'skip' | 'reschedule' | 'ai_adjust'; newWeekday?: number };
    const day = await prisma.workoutDay.findFirst({
      where: { id: req.params.dayId, program: { id: req.params.id, userId: req.userId! } },
      include: { program: true },
    });
    if (!day) throw ApiError.notFound('Hari latihan tidak ditemukan');

    if (action === 'reschedule') {
      if (newWeekday === undefined) throw ApiError.validation('newWeekday wajib untuk reschedule');
      const updated = await prisma.workoutDay.update({ where: { id: day.id }, data: { weekday: newWeekday } });
      return res.json(ok({ day: updated, action }, 'Sesi dijadwalkan ulang'));
    }

    if (action === 'skip') {
      const updated = await prisma.workoutDay.update({
        where: { id: day.id },
        data: { isRestDay: true },
      });
      return res.json(ok({ day: updated, action }, 'Sesi dilewati. Jadwal lain tidak berubah.'));
    }

    // ai_adjust returns a proposal; the user still decides.
    return res.json(
      ok(
        {
          action,
          proposal: {
            suggestion: 'Pindahkan sesi ke hari dengan beban latihan paling ringan, atau kurangi volume sesi ini 20%.',
            requiresApproval: true,
            availableActions: ['skip', 'reschedule'],
          },
        },
        'AI menyarankan penyesuaian. Pilih tindakan untuk menerapkan.',
      ),
    );
  }),
);

/** Exercise substitution (PRD 6.5) — proposals require user approval. */
workoutRouter.post(
  '/exercises/:exerciseId/substitute',
  aiLimiter,
  validate(z.object({ constraint: z.string().min(3).max(500) })),
  asyncHandler(async (req, res) => {
    const { constraint } = req.body as { constraint: string };
    const result = await proposeSubstitutions(req.userId!, req.params.exerciseId, constraint);
    res.json(
      ok(
        {
          ...result,
          requiresApproval: true,
          disclaimer: 'Alternatif ini adalah saran, bukan jaminan bebas risiko.',
        },
        'Alternatif latihan disusun',
      ),
    );
  }),
);

// ───────────────────── Sessions ─────────────────────

workoutRouter.get(
  '/today',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const weekday = new Date().getDay();
    const activeProgram = await prisma.workoutProgram.findFirst({
      where: { userId, status: 'active' },
      include: {
        days: {
          orderBy: { dayNumber: 'asc' },
          include: { exercises: { include: { exercise: true }, orderBy: { position: 'asc' } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const inProgress = await prisma.workoutSession.findFirst({
      where: { userId, status: { in: ['ACTIVE', 'PAUSED'] } },
      include: {
        exercises: { include: { exercise: true, sets: { orderBy: { setNumber: 'asc' } } }, orderBy: { position: 'asc' } },
      },
      orderBy: { startedAt: 'desc' },
    });

    const today = startOfLocalDay();
    const doneToday = await prisma.workoutSession.findFirst({
      where: { userId, status: 'COMPLETED', startedAt: { gte: today } },
    });

    const todaysDay = activeProgram?.days.find((d) => d.weekday === weekday) ?? null;

    res.json(
      ok({
        program: activeProgram
          ? { id: activeProgram.id, name: activeProgram.name, days: activeProgram.days }
          : null,
        today: todaysDay,
        inProgress,
        completedToday: Boolean(doneToday),
      }),
    );
  }),
);

const startSessionSchema = z.object({
  programId: z.string().uuid().optional(),
  workoutDayId: z.string().uuid().optional(),
  name: z.string().optional(),
  isFreeWorkout: z.boolean().default(false),
  exercises: z
    .array(z.object({ exerciseId: z.string().uuid(), targetSets: z.number().optional(), targetReps: z.string().optional() }))
    .optional(),
});

workoutRouter.post(
  '/sessions',
  validate(startSessionSchema),
  idempotency(),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const body = req.body as z.infer<typeof startSessionSchema>;

    // Reuse an in-progress session instead of stacking duplicates.
    const existing = await prisma.workoutSession.findFirst({
      where: { userId, status: { in: ['ACTIVE', 'PAUSED'] } },
      include: { exercises: { include: { exercise: true, sets: true } } },
    });
    if (existing) return res.json(ok(existing, 'Melanjutkan sesi yang sedang berjalan'));

    let exercisesToCreate = body.exercises ?? [];
    let name = body.name ?? 'Free Workout';
    let programId: string | null = null;
    let workoutDayId: string | null = null;

    if (body.workoutDayId) {
      const day = await prisma.workoutDay.findFirst({
        where: { id: body.workoutDayId, program: { userId } },
        include: { exercises: { orderBy: { position: 'asc' } }, program: true },
      });
      if (!day) throw ApiError.notFound('Hari latihan tidak ditemukan');
      name = `${day.program.name} — ${day.label}`;
      programId = day.programId;
      workoutDayId = day.id;
      exercisesToCreate = day.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        targetSets: e.targetSets,
        targetReps: e.targetReps,
      }));
    } else if (body.programId) {
      const program = await prisma.workoutProgram.findFirst({ where: { id: body.programId, userId } });
      if (!program) throw ApiError.notFound('Program tidak ditemukan');
      programId = program.id;
      name = body.name ?? program.name;
    }

    const session = await prisma.workoutSession.create({
      data: {
        userId,
        programId,
        workoutDayId,
        name,
        isFreeWorkout: body.isFreeWorkout || exercisesToCreate.length > 0 && !workoutDayId,
        status: 'ACTIVE',
        exercises: {
          create: exercisesToCreate.map((e, index) => ({
            exerciseId: e.exerciseId,
            position: index,
            targetSets: e.targetSets ?? null,
            targetReps: e.targetReps ?? null,
          })),
        },
      },
      include: {
        exercises: { include: { exercise: true, sets: true }, orderBy: { position: 'asc' } },
      },
    });

    res.status(201).json(ok(session, 'Sesi latihan dimulai'));
  }),
);

workoutRouter.get(
  '/sessions/:id',
  asyncHandler(async (req, res) => {
    const session = await prisma.workoutSession.findFirst({
      where: { id: req.params.id, userId: req.userId! },
      include: {
        program: true,
        exercises: {
          orderBy: { position: 'asc' },
          include: {
            exercise: true,
            sets: { orderBy: { setNumber: 'asc' } },
          },
        },
      },
    });
    if (!session) throw ApiError.notFound('Sesi tidak ditemukan');
    res.json(ok(session));
  }),
);

workoutRouter.patch(
  '/sessions/:id',
  validate(
    z.object({
      status: z.enum(['ACTIVE', 'PAUSED', 'COMPLETED', 'ABANDONED']).optional(),
      notes: z.string().nullable().optional(),
      name: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const session = await prisma.workoutSession.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!session) throw ApiError.notFound('Sesi tidak ditemukan');

    const data = { ...(req.body as object) } as Record<string, unknown>;
    if (data.status === 'COMPLETED' || data.status === 'ABANDONED') data.finishedAt = new Date();

    const updated = await prisma.workoutSession.update({ where: { id: session.id }, data });
    await prisma.dataChangeLog.create({
      data: {
        userId: req.userId!,
        entityType: 'workout_session',
        entityId: session.id,
        action: 'update',
        before: { status: session.status },
        after: data as object,
      },
    });
    res.json(ok(updated, 'Sesi diperbarui'));
  }),
);

workoutRouter.post(
  '/sessions/:id/exercises',
  validate(z.object({ exerciseId: z.string().uuid(), notes: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const session = await prisma.workoutSession.findFirst({
      where: { id: req.params.id, userId: req.userId! },
      include: { exercises: true },
    });
    if (!session) throw ApiError.notFound('Sesi tidak ditemukan');
    if (session.status === 'COMPLETED') throw ApiError.validation('Sesi sudah selesai');

    const created = await prisma.workoutSessionExercise.create({
      data: {
        sessionId: session.id,
        exerciseId: (req.body as { exerciseId: string }).exerciseId,
        position: session.exercises.length,
        notes: (req.body as { notes?: string }).notes ?? null,
      },
      include: { exercise: true, sets: true },
    });
    res.status(201).json(ok(created, 'Latihan ditambahkan'));
  }),
);

// ───────────────────── Sets ─────────────────────

const setSchema = z.object({
  setNumber: z.number().int().min(1).optional(),
  reps: z.number().int().min(0).max(1000).nullable().optional(),
  loadKg: z.number().min(0).max(2000).nullable().optional(),
  durationSeconds: z.number().int().min(0).nullable().optional(),
  distanceMeters: z.number().min(0).nullable().optional(),
  rpe: z.number().min(1).max(10).nullable().optional(),
  completed: z.boolean().default(true),
  notes: z.string().nullable().optional(),
});

workoutRouter.post(
  '/session-exercises/:id/sets',
  validate(setSchema),
  idempotency(),
  asyncHandler(async (req, res) => {
    const se = await prisma.workoutSessionExercise.findFirst({
      where: { id: req.params.id, session: { userId: req.userId! } },
      include: { sets: true, session: true },
    });
    if (!se) throw ApiError.notFound('Latihan sesi tidak ditemukan');
    if (se.session.status === 'COMPLETED') throw ApiError.validation('Sesi sudah selesai');

    const body = req.body as z.infer<typeof setSchema>;
    const setNumber = body.setNumber ?? se.sets.length + 1;

    const set = await prisma.workoutSet.create({
      data: { sessionExerciseId: se.id, setNumber, ...body },
    });
    res.status(201).json(ok(set, 'Set dicatat'));
  }),
);

workoutRouter.patch(
  '/sets/:id',
  validate(setSchema.partial()),
  asyncHandler(async (req, res) => {
    const set = await prisma.workoutSet.findFirst({
      where: { id: req.params.id, sessionExercise: { session: { userId: req.userId! } } },
    });
    if (!set) throw ApiError.notFound('Set tidak ditemukan');
    const updated = await prisma.workoutSet.update({ where: { id: set.id }, data: req.body as object });

    const se = await prisma.workoutSessionExercise.findUnique({
      where: { id: set.sessionExerciseId },
      include: { session: true },
    });
    if (se) {
      await prisma.workoutChangeLog.create({
        data: {
          sessionId: se.sessionId,
          changedBy: req.userId!,
          changeData: {
            action: 'update_set',
            setId: set.id,
            before: { reps: set.reps, loadKg: set.loadKg, completed: set.completed },
            after: req.body,
          },
        },
      });
      if (se.session.status === 'COMPLETED') {
        await reconcileExerciseRecords(req.userId!, se.exerciseId);
      }
    }

    res.json(ok(updated, 'Set diperbarui'));
  }),
);

workoutRouter.delete(
  '/sets/:id',
  asyncHandler(async (req, res) => {
    const set = await prisma.workoutSet.findFirst({
      where: { id: req.params.id, sessionExercise: { session: { userId: req.userId! } } },
    });
    if (!set) throw ApiError.notFound('Set tidak ditemukan');
    const se = await prisma.workoutSessionExercise.findUnique({
      where: { id: set.sessionExerciseId },
      include: { session: true },
    });
    await prisma.workoutSet.delete({ where: { id: set.id } });
    if (se) {
      await prisma.workoutChangeLog.create({
        data: {
          sessionId: se.sessionId,
          changedBy: req.userId!,
          changeData: { action: 'delete_set', setId: set.id, before: { reps: set.reps, loadKg: set.loadKg } },
        },
      });
      if (se.session.status === 'COMPLETED') {
        await reconcileExerciseRecords(req.userId!, se.exerciseId);
      }
    }
    res.json(ok({ deleted: true }, 'Set dihapus'));
  }),
);

/** Last-session performance for an exercise — powers the "riwayat performa" panel. */
workoutRouter.get(
  '/exercises/:exerciseId/history',
  asyncHandler(async (req, res) => {
    const exercises = await prisma.workoutSessionExercise.findMany({
      where: {
        exerciseId: req.params.exerciseId,
        session: { userId: req.userId!, status: 'COMPLETED' },
      },
      include: { sets: { orderBy: { setNumber: 'asc' } }, session: true },
      orderBy: { session: { startedAt: 'desc' } },
      take: 5,
    });
    res.json(
      ok(
        exercises.map((e) => ({
          sessionId: e.sessionId,
          date: e.session.startedAt,
          sets: e.sets,
        })),
      ),
    );
  }),
);

// ───────────────────── Finish ─────────────────────

workoutRouter.post(
  '/sessions/:id/finish',
  validate(z.object({ notes: z.string().optional(), abandon: z.boolean().default(false) })),
  idempotency(),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const { notes, abandon } = req.body as { notes?: string; abandon: boolean };

    const session = await prisma.workoutSession.findFirst({
      where: { id: req.params.id, userId },
      include: {
        exercises: { include: { exercise: true, sets: { orderBy: { setNumber: 'asc' } } } },
      },
    });
    if (!session) throw ApiError.notFound('Sesi tidak ditemukan');
    if (session.status === 'COMPLETED') throw ApiError.validation('Sesi sudah diselesaikan');

    const newRecords: Array<{ exercise: string; type: string; label: string; value: number }> = [];
    if (!abandon) {
      for (const se of session.exercises) {
        const records = await detectPersonalRecords(userId, session.id, se.exerciseId, se.sets);
        for (const r of records) {
          newRecords.push({
            exercise: se.exercise.name,
            type: r.recordType,
            label: recordTypeLabels[r.recordType] ?? r.recordType,
            value: r.value,
          });
        }
      }
    }

    const finishedAt = new Date();
    const durationMin = Math.max(1, Math.round((finishedAt.getTime() - session.startedAt.getTime()) / 60000));

    const totalVolume = session.exercises.reduce(
      (sum, se) => sum + se.sets.reduce((s, set) => s + (set.loadKg ?? 0) * (set.reps ?? 0), 0),
      0,
    );
    const totalSets = session.exercises.reduce((sum, se) => sum + se.sets.filter((s) => s.completed).length, 0);

    await prisma.workoutSession.update({
      where: { id: session.id },
      data: {
        status: abandon ? 'ABANDONED' : 'COMPLETED',
        finishedAt,
        notes: notes ?? session.notes,
      },
    });

    const unlocked = abandon ? [] : await evaluateAchievements(userId);

    res.json(
      ok(
        {
          sessionId: session.id,
          status: abandon ? 'ABANDONED' : 'COMPLETED',
          durationMinutes: durationMin,
          totalVolume: Math.round(totalVolume),
          totalSets,
          exerciseCount: session.exercises.length,
          newRecords,
          unlockedAchievements: unlocked,
          summary: session.exercises.map((se) => ({
            exercise: se.exercise.name,
            category: se.exercise.category,
            sets: se.sets.length,
            topSet: se.sets.reduce<{ reps: number | null; loadKg: number | null } | null>((best, s) => {
              if (!best) return { reps: s.reps, loadKg: s.loadKg };
              return (s.loadKg ?? 0) > (best.loadKg ?? 0) ? { reps: s.reps, loadKg: s.loadKg } : best;
            }, null),
          })),
        },
        abandon ? 'Sesi dibatalkan' : 'Latihan selesai. Kerja bagus!',
      ),
    );
  }),
);

// ───────────────────── History ─────────────────────

workoutRouter.get(
  '/history',
  validate(
    z.object({
      limit: z.coerce.number().min(1).max(100).default(20),
      cursor: z.string().optional(),
    }),
    'query',
  ),
  asyncHandler(async (req, res) => {
    const { limit, cursor } = req.query as unknown as { limit: number; cursor?: string };
    const sessions = await prisma.workoutSession.findMany({
      where: { userId: req.userId!, status: { in: ['COMPLETED', 'ABANDONED'] } },
      include: {
        program: { select: { name: true } },
        exercises: { include: { exercise: true, sets: true } },
      },
      orderBy: { startedAt: 'desc' },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = sessions.length > limit;
    const items = hasMore ? sessions.slice(0, limit) : sessions;

    res.json(
      ok({
        items: items.map((s) => ({
          id: s.id,
          name: s.name,
          programName: s.program?.name ?? null,
          status: s.status,
          isFreeWorkout: s.isFreeWorkout,
          startedAt: s.startedAt,
          finishedAt: s.finishedAt,
          durationMinutes: s.finishedAt
            ? Math.max(1, Math.round((s.finishedAt.getTime() - s.startedAt.getTime()) / 60000))
            : null,
          exerciseCount: s.exercises.length,
          totalSets: s.exercises.reduce((sum, e) => sum + e.sets.length, 0),
          totalVolume: Math.round(
            s.exercises.reduce(
              (sum, e) => sum + e.sets.reduce((v, set) => v + (set.loadKg ?? 0) * (set.reps ?? 0), 0),
              0,
            ),
          ),
          exercises: s.exercises.map((e) => e.exercise.name),
        })),
        nextCursor: hasMore ? items[items.length - 1].id : null,
      }),
    );
  }),
);

workoutRouter.delete(
  '/sessions/:id',
  asyncHandler(async (req, res) => {
    const session = await prisma.workoutSession.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!session) throw ApiError.notFound('Sesi tidak ditemukan');
    await prisma.workoutSession.delete({ where: { id: session.id } });
    await prisma.dataChangeLog.create({
      data: {
        userId: req.userId!,
        entityType: 'workout_session',
        entityId: session.id,
        action: 'delete',
        before: { name: session.name, startedAt: session.startedAt, status: session.status },
      },
    });
    res.json(ok({ deleted: true }, 'Sesi dihapus'));
  }),
);

/** Change history for a session (PRD 8.2: every edit is logged). */
workoutRouter.get(
  '/sessions/:id/change-logs',
  asyncHandler(async (req, res) => {
    const session = await prisma.workoutSession.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!session) throw ApiError.notFound('Sesi tidak ditemukan');
    const logs = await prisma.workoutChangeLog.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: 'desc' },
    });
    const dataLogs = await prisma.dataChangeLog.findMany({
      where: { userId: req.userId!, entityType: 'workout_session', entityId: session.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json(ok({ workoutLogs: logs, dataLogs }));
  }),
);

/**
 * Editing historical data must keep analytics, PRs and XP consistent (PRD 8.2).
 * After a set edit/delete we recompute PRs for the affected exercise.
 */
async function reconcileExerciseRecords(userId: string, exerciseId: string) {
  const allSets = await prisma.workoutSet.findMany({
    where: {
      sessionExercise: { exerciseId, session: { userId, status: 'COMPLETED' } },
    },
    include: { sessionExercise: { include: { session: true } } },
  });

  const completed = allSets.filter((s) => s.completed);
  if (completed.length === 0) {
    await prisma.personalRecord.deleteMany({ where: { userId, exerciseId } });
    return;
  }

  const maxLoad = Math.max(0, ...completed.map((s) => s.loadKg ?? 0));
  const maxReps = Math.max(0, ...completed.map((s) => s.reps ?? 0));
  const maxVolume = Math.max(
    0,
    ...completed.map((s) => (s.loadKg ?? 0) * (s.reps ?? 0)),
  );

  const upsert = async (recordType: string, value: number) => {
    if (value <= 0) {
      await prisma.personalRecord.deleteMany({ where: { userId, exerciseId, recordType } });
      return;
    }
    await prisma.personalRecord.upsert({
      where: { userId_exerciseId_recordType: { userId, exerciseId, recordType } },
      create: { userId, exerciseId, recordType, value },
      update: { value },
    });
  };

  await upsert('max_load', maxLoad);
  await upsert('max_reps', maxReps);
  await upsert('max_volume', maxVolume);
}


// ───────────────────── Personal Records ─────────────────────

workoutRouter.get(
  '/personal-records',
  asyncHandler(async (req, res) => {
    const prs = await prisma.personalRecord.findMany({
      where: { userId: req.userId! },
      include: { exercise: true },
      orderBy: { achievedAt: 'desc' },
    });
    res.json(
      ok(
        prs.map((p) => ({
          id: p.id,
          exercise: p.exercise.name,
          exerciseSlug: p.exercise.slug,
          category: p.exercise.category,
          recordType: p.recordType,
          label: recordTypeLabels[p.recordType] ?? p.recordType,
          value: p.value,
          achievedAt: p.achievedAt,
        })),
      ),
    );
  }),
);

// ───────────────────── Exercise catalog ─────────────────────

export const exerciseRouter = Router();
exerciseRouter.use(authenticate);

exerciseRouter.get(
  '/',
  validate(
    z.object({
      q: z.string().optional(),
      category: z.string().optional(),
      equipment: z.string().optional(),
    }),
    'query',
  ),
  asyncHandler(async (req, res) => {
    const { q, category, equipment } = req.query as { q?: string; category?: string; equipment?: string };
    const exercises = await prisma.exercise.findMany({
      where: {
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
        ...(category ? { category } : {}),
        ...(equipment ? { equipment } : {}),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
    res.json(ok(exercises));
  }),
);
