import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';

export const focusRouter = Router();
focusRouter.use(authenticate);

focusRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const focuses = await prisma.fitnessFocus.findMany({ orderBy: { name: 'asc' } });
    res.json(ok(focuses));
  }),
);

focusRouter.get(
  '/current',
  asyncHandler(async (req, res) => {
    const current = await prisma.userFitnessFocus.findFirst({
      where: { userId: req.userId!, isActive: true },
      include: { focus: true },
      orderBy: { startedAt: 'desc' },
    });
    const history = await prisma.userFitnessFocus.findMany({
      where: { userId: req.userId! },
      include: { focus: true },
      orderBy: { startedAt: 'desc' },
      take: 20,
    });
    res.json(ok({ current: current?.focus ?? null, history }));
  }),
);

/**
 * Switching focus archives the previous program but preserves all history,
 * achievements and XP — the PRD requires progress preservation.
 */
focusRouter.post(
  '/switch',
  validate(z.object({ focusSlug: z.string(), archivePrograms: z.boolean().default(true) })),
  asyncHandler(async (req, res) => {
    const { focusSlug, archivePrograms } = req.body as { focusSlug: string; archivePrograms: boolean };
    const focus = await prisma.fitnessFocus.findUnique({ where: { slug: focusSlug } });
    if (!focus) throw ApiError.notFound('Fokus kebugaran tidak ditemukan');

    const userId = req.userId!;
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.userFitnessFocus.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false, endedAt: now },
      });
      await tx.userFitnessFocus.create({ data: { userId, focusId: focus.id } });
      if (archivePrograms) {
        await tx.workoutProgram.updateMany({
          where: { userId, status: 'active' },
          data: { status: 'archived', archivedAt: now },
        });
      }
    });

    const preserved = await Promise.all([
      prisma.workoutSession.count({ where: { userId, status: 'COMPLETED' } }),
      prisma.personalRecord.count({ where: { userId } }),
      prisma.userAchievement.count({ where: { userId, unlockedAt: { not: null } } }),
      prisma.userLevel.findUnique({ where: { userId } }),
    ]);

    res.json(
      ok(
        {
          focus,
          preserved: {
            completedSessions: preserved[0],
            personalRecords: preserved[1],
            achievements: preserved[2],
            level: preserved[3]?.currentLevel ?? 1,
            totalXp: preserved[3]?.totalXp ?? 0,
          },
        },
        `Fokus diubah ke ${focus.name}. Riwayat dan pencapaian tetap tersimpan.`,
      ),
    );
  }),
);

// ── Goals ──

export const goalsRouter = Router();
goalsRouter.use(authenticate);

const goalSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().optional(),
  goalType: z.enum(['primary', 'supporting']).default('supporting'),
  metric: z.string().default('custom'),
  targetValue: z.number().nullable().optional(),
  unit: z.string().optional(),
  periodStart: z.coerce.date().nullable().optional(),
  periodEnd: z.coerce.date().nullable().optional(),
});

goalsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const goals = await prisma.userGoal.findMany({
      where: { userId: req.userId!, status: { not: 'archived' } },
      include: { progress: { orderBy: { recordedAt: 'desc' }, take: 1 } },
      orderBy: [{ goalType: 'asc' }, { createdAt: 'desc' }],
    });
    res.json(ok(goals));
  }),
);

goalsRouter.post(
  '/',
  validate(goalSchema),
  asyncHandler(async (req, res) => {
    const data = req.body as z.infer<typeof goalSchema>;
    const userId = req.userId!;

    // Only one primary goal at a time — demote the previous one.
    if (data.goalType === 'primary') {
      await prisma.userGoal.updateMany({
        where: { userId, goalType: 'primary', status: 'active' },
        data: { goalType: 'supporting' },
      });
    }

    const goal = await prisma.userGoal.create({ data: { ...data, userId } });
    res.status(201).json(ok(goal, 'Tujuan dibuat'));
  }),
);

goalsRouter.patch(
  '/:id',
  validate(goalSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await prisma.userGoal.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!existing) throw ApiError.notFound('Tujuan tidak ditemukan');
    const goal = await prisma.userGoal.update({ where: { id: existing.id }, data: req.body as object });
    res.json(ok(goal, 'Tujuan diperbarui'));
  }),
);

goalsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.userGoal.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!existing) throw ApiError.notFound('Tujuan tidak ditemukan');
    await prisma.userGoal.update({ where: { id: existing.id }, data: { status: 'archived' } });
    res.json(ok({ archived: true }, 'Tujuan diarsipkan'));
  }),
);

goalsRouter.get(
  '/:id/progress',
  asyncHandler(async (req, res) => {
    const goal = await prisma.userGoal.findFirst({
      where: { id: req.params.id, userId: req.userId! },
      include: { progress: { orderBy: { recordedAt: 'asc' } } },
    });
    if (!goal) throw ApiError.notFound('Tujuan tidak ditemukan');
    res.json(ok(goal));
  }),
);

goalsRouter.post(
  '/:id/progress',
  validate(z.object({ currentValue: z.number(), note: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const { currentValue, note } = req.body as { currentValue: number; note?: string };
    const goal = await prisma.userGoal.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!goal) throw ApiError.notFound('Tujuan tidak ditemukan');

    const [progress] = await prisma.$transaction([
      prisma.goalProgress.create({ data: { goalId: goal.id, currentValue, note } }),
      prisma.userGoal.update({
        where: { id: goal.id },
        data: {
          currentValue,
          status:
            goal.targetValue !== null && currentValue >= goal.targetValue ? 'achieved' : goal.status === 'achieved' ? 'active' : goal.status,
        },
      }),
    ]);
    res.status(201).json(ok(progress, 'Progress diperbarui'));
  }),
);
