import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';

export const bodyProgressRouter = Router();
bodyProgressRouter.use(authenticate);

const measurementSchema = z.object({
  measuredAt: z.coerce.date().optional(),
  weightKg: z.number().min(20).max(400).nullable().optional(),
  bodyFatPct: z.number().min(1).max(70).nullable().optional(),
  muscleMassKg: z.number().min(5).max(200).nullable().optional(),
  waistCm: z.number().min(30).max(250).nullable().optional(),
  chestCm: z.number().min(30).max(250).nullable().optional(),
  armCm: z.number().min(10).max(100).nullable().optional(),
  thighCm: z.number().min(20).max(150).nullable().optional(),
  hipCm: z.number().min(30).max(250).nullable().optional(),
  photoUrl: z.string().max(500).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
});

bodyProgressRouter.get(
  '/',
  validate(z.object({ days: z.coerce.number().min(7).max(730).default(90) }), 'query'),
  asyncHandler(async (req, res) => {
    const { days } = req.query as unknown as { days: number };
    const since = new Date(Date.now() - days * 86_400_000);

    const measurements = await prisma.bodyMeasurement.findMany({
      where: { userId: req.userId!, measuredAt: { gte: since } },
      orderBy: { measuredAt: 'asc' },
    });

    // Trend analysis must never conclude from a single data point (PRD 16.4).
    const latest = measurements[measurements.length - 1] ?? null;
    const first = measurements[0] ?? null;
    const trend = (key: keyof typeof measurements[number]) => {
      if (measurements.length < 2 || !latest || !first) return null;
      const a = first[key];
      const b = latest[key];
      if (typeof a !== 'number' || typeof b !== 'number') return null;
      return Math.round((b - a) * 10) / 10;
    };

    res.json(
      ok({
        measurements,
        latest,
        hasEnoughDataForTrend: measurements.length >= 2,
        trends: {
          weightKg: trend('weightKg'),
          bodyFatPct: trend('bodyFatPct'),
          muscleMassKg: trend('muscleMassKg'),
          waistCm: trend('waistCm'),
        },
      }),
    );
  }),
);

bodyProgressRouter.post(
  '/',
  validate(measurementSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof measurementSchema>;
    const measurement = await prisma.bodyMeasurement.create({
      data: { ...body, userId: req.userId! },
    });

    // Keep the profile weight in sync so nutrition calculations stay accurate.
    if (body.weightKg) {
      await prisma.userProfile.updateMany({
        where: { userId: req.userId! },
        data: { weightKg: body.weightKg },
      });
    }

    res.status(201).json(ok(measurement, 'Pengukuran tubuh disimpan'));
  }),
);

bodyProgressRouter.patch(
  '/:id',
  validate(measurementSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await prisma.bodyMeasurement.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });
    if (!existing) throw ApiError.notFound('Pengukuran tidak ditemukan');
    const updated = await prisma.bodyMeasurement.update({
      where: { id: existing.id },
      data: req.body as object,
    });
    res.json(ok(updated, 'Pengukuran diperbarui'));
  }),
);

bodyProgressRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.bodyMeasurement.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });
    if (!existing) throw ApiError.notFound('Pengukuran tidak ditemukan');
    await prisma.bodyMeasurement.delete({ where: { id: existing.id } });
    res.json(ok({ deleted: true }, 'Pengukuran dihapus'));
  }),
);
