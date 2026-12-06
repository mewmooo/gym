import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.userId! },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      prisma.notification.count({ where: { userId: req.userId!, readAt: null } }),
    ]);
    res.json(ok({ items, unread }));
  }),
);

notificationsRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.userId! },
      data: { readAt: new Date() },
    });
    res.json(ok({ read: true }));
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { userId: req.userId!, readAt: null },
      data: { readAt: new Date() },
    });
    res.json(ok({ readAll: true }));
  }),
);

notificationsRouter.get(
  '/preferences',
  asyncHandler(async (req, res) => {
    const prefs = await prisma.notificationPreference.findMany({ where: { userId: req.userId! } });
    res.json(ok(prefs));
  }),
);

notificationsRouter.put(
  '/preferences/:category',
  validate(z.object({ enabled: z.boolean().optional(), timeOfDay: z.string().nullable().optional() })),
  asyncHandler(async (req, res) => {
    const pref = await prisma.notificationPreference.upsert({
      where: { userId_category: { userId: req.userId!, category: req.params.category } },
      create: { userId: req.userId!, category: req.params.category, ...(req.body as object) },
      update: req.body as object,
    });
    res.json(ok(pref, 'Preferensi notifikasi diperbarui'));
  }),
);
