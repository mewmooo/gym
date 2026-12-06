import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { aiLimiter } from '../../middleware/rate-limit.js';
import { detectTrainingBreak, generateReturnPlan } from '../../services/return-training.js';
import { isAiConfigured } from '../../config/env.js';

export const returnTrainingRouter = Router();
returnTrainingRouter.use(authenticate);

returnTrainingRouter.get(
  '/status',
  asyncHandler(async (req, res) => {
    const detection = await detectTrainingBreak(req.userId!);
    res.json(
      ok({
        ...detection,
        aiAvailable: isAiConfigured(),
        thresholdDays: 14,
      }),
    );
  }),
);

returnTrainingRouter.post(
  '/propose',
  aiLimiter,
  validate(
    z.object({
      fatigue: z.number().int().min(1).max(5).optional(),
      sleepQuality: z.number().int().min(1).max(5).optional(),
      soreness: z.number().int().min(1).max(5).optional(),
      motivation: z.number().int().min(1).max(5).optional(),
      note: z.string().max(500).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    if (!isAiConfigured()) {
      throw new ApiError(
        'AI_UNAVAILABLE',
        'Return-to-Training membutuhkan AI. Anda tetap dapat memulai latihan ringan secara manual.',
      );
    }
    const { plan, data, detection } = await generateReturnPlan(req.userId!, req.body as Record<string, unknown>);
    res.status(201).json(
      ok(
        { planId: plan.id, plan: data, detection },
        'Rencana kembali berlatih dibuat. Tinjau sebelum menerapkan.',
      ),
    );
  }),
);

returnTrainingRouter.get(
  '/plans',
  asyncHandler(async (req, res) => {
    const plans = await prisma.returnPlan.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    res.json(ok(plans));
  }),
);

returnTrainingRouter.post(
  '/plans/:id/decision',
  validate(z.object({ decision: z.enum(['accepted', 'rejected']) })),
  asyncHandler(async (req, res) => {
    const { decision } = req.body as { decision: 'accepted' | 'rejected' };
    const plan = await prisma.returnPlan.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!plan) throw ApiError.notFound('Rencana tidak ditemukan');

    const updated = await prisma.returnPlan.update({
      where: { id: plan.id },
      data: { status: decision },
    });

    // Progress preservation: achievements, XP, PRs and history are untouched.
    const preserved = await Promise.all([
      prisma.workoutSession.count({ where: { userId: req.userId!, status: 'COMPLETED' } }),
      prisma.personalRecord.count({ where: { userId: req.userId! } }),
      prisma.userAchievement.count({ where: { userId: req.userId!, unlockedAt: { not: null } } }),
      prisma.userLevel.findUnique({ where: { userId: req.userId! } }),
    ]);

    res.json(
      ok(
        {
          plan: updated,
          preserved: {
            sessions: preserved[0],
            personalRecords: preserved[1],
            achievements: preserved[2],
            level: preserved[3]?.currentLevel ?? 1,
            totalXp: preserved[3]?.totalXp ?? 0,
          },
        },
        decision === 'accepted' ? 'Rencana diterima' : 'Rencana ditolak',
      ),
    );
  }),
);
