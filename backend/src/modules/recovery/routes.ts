import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { aiLimiter } from '../../middleware/rate-limit.js';
import { computeRecovery, gatherRecoveryInput } from '../../services/recovery.js';
import { interpretRecovery, assessSafety } from '../../integrations/ai/agents.js';
import { isAiConfigured } from '../../config/env.js';

export const recoveryRouter = Router();
recoveryRouter.use(authenticate);

const checkinSchema = z.object({
  fatigue: z.number().int().min(1).max(5).optional(),
  sleepQuality: z.number().int().min(1).max(5).optional(),
  soreness: z.number().int().min(1).max(5).optional(),
  motivation: z.number().int().min(1).max(5).optional(),
  note: z.string().max(500).optional(),
});

recoveryRouter.post(
  '/checkins',
  validate(checkinSchema),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const body = req.body as z.infer<typeof checkinSchema>;

    const checkin = await prisma.readinessCheckin.create({
      data: {
        userId,
        answers: body as object,
        fatigue: body.fatigue ?? null,
        sleepQuality: body.sleepQuality ?? null,
        soreness: body.soreness ?? null,
        motivation: body.motivation ?? null,
      },
    });

    const input = await gatherRecoveryInput(userId, body);
    const result = computeRecovery(input);

    const log = await prisma.recoveryLog.create({
      data: {
        userId,
        score: result.score,
        readiness: result.readiness,
        factors: result.factors as object,
        recommendation: result.recommendation,
        dataQuality: result.dataQuality,
      },
    });

    // AI interpretation is optional — never blocks the deterministic score.
    let aiInterpretation: unknown = null;
    if (isAiConfigured() && result.dataQuality !== 'insufficient') {
      try {
        aiInterpretation = await interpretRecovery(userId, result.score, result.readiness, result.factors);
      } catch (err) {
        console.warn('[recovery] AI interpretation failed', (err as Error).message);
      }
    }

    res.status(201).json(
      ok(
        {
          checkin,
          recovery: log,
          factors: result.factors,
          dataQuality: result.dataQuality,
          aiInterpretation,
        },
        'Check-in tercatat',
      ),
    );
  }),
);

recoveryRouter.get(
  '/score',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const latest = await prisma.recoveryLog.findFirst({
      where: { userId },
      orderBy: { recordedAt: 'desc' },
    });
    const latestCheckin = await prisma.readinessCheckin.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    // No stored log yet: compute a provisional score from training data alone.
    if (!latest) {
      const input = await gatherRecoveryInput(userId);
      const result = computeRecovery(input);
      return res.json(
        ok({
          score: result.score,
          readiness: result.readiness,
          factors: result.factors,
          dataQuality: result.dataQuality,
          recommendation: result.recommendation,
          recordedAt: null,
          provisional: true,
          needsCheckin: true,
          lastCheckinAt: latestCheckin?.createdAt ?? null,
        }),
      );
    }

    const staleHours = (Date.now() - latest.recordedAt.getTime()) / 3_600_000;

    res.json(
      ok({
        score: latest.score,
        readiness: latest.readiness,
        factors: latest.factors,
        dataQuality: latest.dataQuality,
        recommendation: latest.recommendation,
        recordedAt: latest.recordedAt,
        provisional: false,
        needsCheckin: staleHours > 24,
        lastCheckinAt: latestCheckin?.createdAt ?? null,
      }),
    );
  }),
);

recoveryRouter.get(
  '/history',
  validate(z.object({ days: z.coerce.number().min(7).max(180).default(30) }), 'query'),
  asyncHandler(async (req, res) => {
    const { days } = req.query as unknown as { days: number };
    const since = new Date(Date.now() - days * 86_400_000);
    const logs = await prisma.recoveryLog.findMany({
      where: { userId: req.userId!, recordedAt: { gte: since } },
      orderBy: { recordedAt: 'asc' },
    });
    res.json(
      ok(
        logs.map((l) => ({
          date: l.recordedAt.toISOString().slice(0, 10),
          score: l.score,
          readiness: l.readiness,
          dataQuality: l.dataQuality,
        })),
      ),
    );
  }),
);

// ───────────────────── Safety Guard ─────────────────────

export const safetyRouter = Router();
safetyRouter.use(authenticate);

safetyRouter.post(
  '/evaluate',
  aiLimiter,
  validate(
    z.object({
      complaint: z.string().min(5).max(1000),
      bodyArea: z.string().optional(),
      exerciseContext: z.string().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const body = req.body as { complaint: string; bodyArea?: string; exerciseContext?: string };

    if (!isAiConfigured()) {
      throw new ApiError(
        'AI_UNAVAILABLE',
        'AI Safety Guard membutuhkan layanan AI. Jika Anda mengalami nyeri hebat, hentikan latihan dan konsultasikan ke tenaga medis.',
      );
    }

    const assessment = await assessSafety(userId, body.complaint, body.bodyArea, body.exerciseContext);

    const complaint = await prisma.physicalComplaint.create({
      data: {
        userId,
        bodyArea: body.bodyArea ?? 'unspecified',
        description: body.complaint,
        severity: assessment.severity,
        context: body.exerciseContext ?? null,
      },
    });

    const alert = await prisma.safetyAlert.create({
      data: {
        userId,
        severity: assessment.severity,
        title: assessment.title,
        recommendation: assessment.recommendation,
        reasoning: {
          assessment: assessment.assessment,
          alternatives: assessment.alternatives,
          reasoning: assessment.reasoning,
          seekMedicalHelp: assessment.seekMedicalHelp,
        } as object,
      },
    });

    if (assessment.severity !== 'info') {
      await prisma.notification.create({
        data: {
          userId,
          type: 'recovery',
          title: assessment.title,
          content: assessment.recommendation,
          status: 'sent',
          sentAt: new Date(),
        },
      });
    }

    res.status(201).json(ok({ assessment, alert, complaint }, 'Evaluasi safety selesai'));
  }),
);

safetyRouter.get(
  '/alerts',
  asyncHandler(async (req, res) => {
    const alerts = await prisma.safetyAlert.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(ok(alerts));
  }),
);

safetyRouter.patch(
  '/alerts/:id',
  validate(z.object({ status: z.enum(['open', 'acknowledged', 'resolved']) })),
  asyncHandler(async (req, res) => {
    const alert = await prisma.safetyAlert.findFirst({ where: { id: req.params.id, userId: req.userId! } });
    if (!alert) throw ApiError.notFound('Peringatan tidak ditemukan');
    const updated = await prisma.safetyAlert.update({
      where: { id: alert.id },
      data: { status: (req.body as { status: string }).status },
    });
    res.json(ok(updated, 'Status diperbarui'));
  }),
);
