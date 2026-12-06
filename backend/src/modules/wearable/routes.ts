import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { toDayKey, utcDate } from '../../lib/time.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';

export const wearableRouter = Router();
wearableRouter.use(authenticate);

const PROVIDERS = ['apple_health', 'health_connect', 'garmin', 'fitbit'] as const;

/**
 * Architecture-only integration (FR-26): the endpoints and data model exist so a
 * native bridge / HealthKit connector can push data later. We never claim a
 * live connection we do not have.
 */
wearableRouter.get(
  '/providers',
  asyncHandler(async (req, res) => {
    const integrations = await prisma.userIntegration.findMany({ where: { userId: req.userId! } });
    res.json(
      ok(
        PROVIDERS.map((provider) => {
          const connected = integrations.find((i) => i.provider === provider && !i.revokedAt);
          return {
            provider,
            available: false, // requires native bridge / platform API approval
            connected: Boolean(connected),
            connectedAt: connected?.connectedAt ?? null,
            note:
              'Integrasi memerlukan jembatan native (HealthKit / Health Connect) dan persetujuan pengguna.',
          };
        }),
      ),
    );
  }),
);

wearableRouter.post(
  '/connect',
  validate(z.object({ provider: z.enum(PROVIDERS), permissions: z.array(z.string()).default([]) })),
  asyncHandler(async (req, res) => {
    const { provider, permissions } = req.body as { provider: string; permissions: string[] };
    throw new ApiError(
      'FORBIDDEN',
      `Integrasi ${provider} belum tersedia pada versi web/PWA ini. Diperlukan jembatan native dan izin platform.`,
      { provider, permissions, status: 'unavailable' },
    );
  }),
);

wearableRouter.delete(
  '/connect/:provider',
  asyncHandler(async (req, res) => {
    await prisma.userIntegration.updateMany({
      where: { userId: req.userId!, provider: req.params.provider, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await prisma.wearableData.deleteMany({ where: { userId: req.userId!, provider: req.params.provider } });
    res.json(ok({ revoked: true }, 'Akses wearable dicabut dan data terkait dihapus'));
  }),
);

/**
 * Ingestion endpoint for a future native bridge. Validates and stores normalized
 * metrics so the Recovery engine can consume them once a connector exists.
 */
wearableRouter.post(
  '/ingest',
  validate(
    z.object({
      provider: z.enum(PROVIDERS),
      recordedFor: z.coerce.date(),
      sleepMinutes: z.number().int().min(0).max(1440).optional(),
      restingHr: z.number().int().min(30).max(220).optional(),
      hrv: z.number().min(0).max(300).optional(),
      steps: z.number().int().min(0).max(100000).optional(),
      activeCalories: z.number().min(0).max(10000).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const body = req.body as {
      provider: string;
      recordedFor: Date;
      sleepMinutes?: number;
      restingHr?: number;
      hrv?: number;
      steps?: number;
      activeCalories?: number;
    };

    const consent = await prisma.userConsent.findFirst({
      where: { userId, consentType: `wearable:${body.provider}`, revokedAt: null },
    });
    if (!consent) {
      throw new ApiError('FORBIDDEN', 'Pengguna belum memberikan izin untuk data wearable ini');
    }

    const day = utcDate(toDayKey(body.recordedFor));

    const record = await prisma.wearableData.upsert({
      where: {
        userId_provider_recordedFor: { userId, provider: body.provider, recordedFor: day },
      },
      create: {
        userId,
        provider: body.provider,
        recordedFor: day,
        sleepMinutes: body.sleepMinutes ?? null,
        restingHr: body.restingHr ?? null,
        hrv: body.hrv ?? null,
        steps: body.steps ?? null,
        activeCalories: body.activeCalories ?? null,
        rawData: body as object,
      },
      update: {
        sleepMinutes: body.sleepMinutes ?? null,
        restingHr: body.restingHr ?? null,
        hrv: body.hrv ?? null,
        steps: body.steps ?? null,
        activeCalories: body.activeCalories ?? null,
        rawData: body as object,
        syncedAt: new Date(),
      },
    });

    res.status(201).json(ok(record, 'Data wearable diterima'));
  }),
);

wearableRouter.get(
  '/data',
  validate(z.object({ days: z.coerce.number().min(1).max(90).default(14) }), 'query'),
  asyncHandler(async (req, res) => {
    const { days } = req.query as unknown as { days: number };
    const since = new Date(Date.now() - days * 86_400_000);
    const data = await prisma.wearableData.findMany({
      where: { userId: req.userId!, recordedFor: { gte: since } },
      orderBy: { recordedFor: 'desc' },
    });
    res.json(ok(data));
  }),
);
