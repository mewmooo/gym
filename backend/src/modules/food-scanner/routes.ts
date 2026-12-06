import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { todayUtcDate } from '../../lib/time.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { idempotency } from '../../middleware/idempotency.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { aiLimiter } from '../../middleware/rate-limit.js';
import {
  createSignedUpload,
  mimeFromKey,
  readImage,
  scannerUploadMode,
  storeImage,
  toDataUrl,
} from '../../integrations/storage/index.js';
import { analyzeFoodImage, buildClarificationPrompt } from '../../integrations/ai/food-vision.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
});

export const scannerRouter = Router();
scannerRouter.use(authenticate);

scannerRouter.get('/upload-mode', (_req, res) => {
  res.json(ok({ mode: scannerUploadMode() }));
});

scannerRouter.post(
  '/upload-url',
  validate(
    z.object({
      filename: z.string().min(1).max(255),
      contentType: z.string(),
      size: z.number().int().positive(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const meta = req.body as { filename: string; contentType: string; size: number };
    const stored = await createSignedUpload(meta, req.userId!);

    const record = await prisma.foodScanRecord.create({
      data: { userId: req.userId!, imageKey: stored.key, imageUrl: stored.publicUrl, status: 'pending' },
    });

    res.status(201).json(
      ok(
        {
          scanId: record.id,
          path: stored.path,
          signedUrl: stored.signedUrl,
          token: stored.token,
          publicUrl: stored.publicUrl,
        },
        'URL upload dibuat',
      ),
    );
  }),
);

scannerRouter.post(
  '/upload',
  aiLimiter,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) throw ApiError.validation('File gambar wajib diunggah pada field "image"');

    const stored = await storeImage(file, req.userId!);

    const record = await prisma.foodScanRecord.create({
      data: { userId: req.userId!, imageKey: stored.key, imageUrl: stored.url, status: 'pending' },
    });

    res.status(201).json(ok({ scanId: record.id, imageUrl: stored.url }, 'Gambar diunggah'));
  }),
);

scannerRouter.post(
  '/analyze',
  aiLimiter,
  validate(
    z.object({
      scanId: z.string().uuid(),
      clarification: z.string().max(500).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const { scanId, clarification } = req.body as { scanId: string; clarification?: string };

    const record = await prisma.foodScanRecord.findFirst({ where: { id: scanId, userId: req.userId! } });
    if (!record) throw ApiError.notFound('Data scan tidak ditemukan');
    if (!record.imageKey) throw ApiError.validation('Gambar tidak tersedia untuk scan ini');

    // Read the stored object through the configured storage driver.
    const buffer = await readImage(record.imageKey);
    const dataUrl = toDataUrl(buffer, mimeFromKey(record.imageKey));

    const result = await analyzeFoodImage(dataUrl, clarification);

    await prisma.$transaction([
      prisma.foodScanItem.deleteMany({ where: { scanId: record.id } }),
      prisma.foodScanRecord.update({
        where: { id: record.id },
        data: {
          status: 'analyzed',
          confidence: result.overallConfidence,
          resultData: result as object,
          items: {
            create: result.items.map((i) => ({
              name: i.name,
              portion: i.portion,
              quantity: i.quantity,
              calories: i.calories,
              protein: i.protein,
              carbs: i.carbs,
              fat: i.fat,
              confidence: i.confidence,
            })),
          },
        },
      }),
    ]);

    const clarificationPrompt = buildClarificationPrompt(result);

    res.json(
      ok(
        {
          scanId: record.id,
          result,
          clarification: clarificationPrompt,
          disclaimer:
            'Angka ini adalah estimasi, bukan nilai pasti. Periksa dan koreksi sebelum disimpan.',
        },
        'Analisis selesai',
      ),
    );
  }),
);

scannerRouter.get(
  '/:scanId',
  asyncHandler(async (req, res) => {
    const record = await prisma.foodScanRecord.findFirst({
      where: { id: req.params.scanId, userId: req.userId! },
      include: { items: true },
    });
    if (!record) throw ApiError.notFound('Data scan tidak ditemukan');
    res.json(ok(record));
  }),
);

scannerRouter.post(
  '/confirm',
  validate(
    z.object({
      scanId: z.string().uuid(),
      mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).default('lunch'),
      items: z
        .array(
          z.object({
            name: z.string().min(1),
            quantity: z.number().min(0.1).default(1),
            servingLabel: z.string().default('1 porsi'),
            calories: z.number().min(0),
            protein: z.number().min(0).default(0),
            carbs: z.number().min(0).default(0),
            fat: z.number().min(0).default(0),
            confidence: z.number().min(0).max(1).optional(),
          }),
        )
        .min(1),
    }),
  ),
  idempotency(),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const body = req.body as {
      scanId: string;
      mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
      items: Array<{
        name: string;
        quantity: number;
        servingLabel: string;
        calories: number;
        protein: number;
        carbs: number;
        fat: number;
        confidence?: number;
      }>;
    };

    const record = await prisma.foodScanRecord.findFirst({ where: { id: body.scanId, userId } });
    if (!record) throw ApiError.notFound('Data scan tidak ditemukan');

    const day = todayUtcDate();

    const log = await prisma.nutritionLog.create({
      data: {
        userId,
        logDate: day,
        mealType: body.mealType,
        source: 'scanner',
        items: {
          create: body.items.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            servingLabel: i.servingLabel,
            calories: i.calories * i.quantity,
            protein: i.protein * i.quantity,
            carbs: i.carbs * i.quantity,
            fat: i.fat * i.quantity,
            confidence: i.confidence ?? null,
          })),
        },
      },
      include: { items: true },
    });

    await prisma.foodScanRecord.update({ where: { id: record.id }, data: { status: 'confirmed' } });

    res.status(201).json(ok(log, 'Makanan dari scanner disimpan ke jurnal'));
  }),
);
