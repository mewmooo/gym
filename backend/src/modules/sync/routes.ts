import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { todayUtcDate } from '../../lib/time.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';

export const syncRouter = Router();
syncRouter.use(authenticate);

const operationSchema = z.object({
  idempotencyKey: z.string().min(8).max(120),
  entityType: z.enum(['workout_set', 'habit_log', 'nutrition_log', 'session_state']),
  action: z.enum(['create', 'update', 'delete']),
  payload: z.record(z.unknown()),
  clientUpdatedAt: z.coerce.date().optional(),
});

/**
 * Idempotent replay endpoint for offline clients (PRD 13.3 / 13.4).
 * A repeated idempotencyKey returns the previously stored result instead of
 * applying the mutation twice.
 */
syncRouter.post(
  '/operations',
  validate(operationSchema),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const body = req.body as z.infer<typeof operationSchema>;

    const existing = await prisma.syncOperation.findUnique({
      where: { idempotencyKey: body.idempotencyKey },
    });

    if (existing) {
      if (existing.userId !== userId) throw ApiError.forbidden('Kunci sinkronisasi milik pengguna lain');
      return res.json(
        ok(
          {
            replayed: true,
            operation: existing,
          },
          'Operasi sudah pernah diterapkan (idempotent replay)',
        ),
      );
    }

    // Session-state conflicts: a newer server-side update wins and is surfaced
    // to the client instead of being silently overwritten.
    let status: 'applied' | 'conflict' = 'applied';
    let conflictData: unknown = null;

    if (body.entityType === 'session_state' && body.payload.sessionId) {
      const session = await prisma.workoutSession.findFirst({
        where: { id: String(body.payload.sessionId), userId },
      });
      if (session && body.clientUpdatedAt && session.updatedAt > body.clientUpdatedAt) {
        status = 'conflict';
        conflictData = {
          serverStatus: session.status,
          serverUpdatedAt: session.updatedAt,
          serverFinishedAt: session.finishedAt,
          resolution: 'server_wins',
          message: 'Sesi telah diperbarui di perangkat lain. Muat ulang data terbaru.',
        };
      }
    }

    const operation = await prisma.syncOperation.create({
      data: {
        userId,
        idempotencyKey: body.idempotencyKey,
        entityType: body.entityType,
        action: body.action,
        payload: body.payload as object,
        status,
        conflictData: conflictData === null ? undefined : (conflictData as object),
      },
    });

    if (status === 'conflict') {
      return res.status(409).json({
        success: false,
        error: {
          code: 'SYNC_CONFLICT',
          message: 'Terjadi konflik sinkronisasi',
          details: conflictData,
        },
        data: { operation },
      });
    }

    res.status(201).json(ok({ replayed: false, operation }, 'Operasi diterapkan'));
  }),
);

syncRouter.get(
  '/operations',
  validate(z.object({ limit: z.coerce.number().min(1).max(100).default(50) }), 'query'),
  asyncHandler(async (req, res) => {
    const { limit } = req.query as unknown as { limit: number };
    const operations = await prisma.syncOperation.findMany({
      where: { userId: req.userId! },
      orderBy: { appliedAt: 'desc' },
      take: limit,
    });
    const conflicts = operations.filter((o) => o.status === 'conflict');
    res.json(ok({ operations, conflictCount: conflicts.length }));
  }),
);

/** Full snapshot used by the PWA when it reconnects after being offline. */
syncRouter.get(
  '/snapshot',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const [level, habits, activeSession, journalToday, target] = await Promise.all([
      prisma.userLevel.findUnique({ where: { userId } }),
      prisma.habit.findMany({
        where: { userId, isActive: true },
        include: { logs: { orderBy: { logDate: 'desc' }, take: 7 } },
      }),
      prisma.workoutSession.findFirst({
        where: { userId, status: { in: ['ACTIVE', 'PAUSED'] } },
        include: {
          exercises: { include: { exercise: true, sets: { orderBy: { setNumber: 'asc' } } }, orderBy: { position: 'asc' } },
        },
        orderBy: { startedAt: 'desc' },
      }),
      prisma.nutritionLog.findMany({
        where: { userId, logDate: todayUtcDate() },
        include: { items: true },
      }),
      prisma.nutritionTarget.findFirst({ where: { userId, isActive: true } }),
    ]);

    res.json(
      ok({
        syncedAt: new Date().toISOString(),
        level: level ?? { currentLevel: 1, totalXp: 0 },
        habits,
        activeSession,
        nutrition: {
          logs: journalToday,
          target: target ? { calories: target.calories, protein: target.protein, carbs: target.carbs, fat: target.fat } : null,
        },
      }),
    );
  }),
);
