import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok } from '../../lib/errors.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';

export const avatarRouter = Router();
avatarRouter.use(authenticate);

const avatarSchema = z.object({
  bodyType: z.enum(['neutral', 'feminine', 'masculine']).optional(),
  skinTone: z.enum(['light', 'medium', 'tan', 'deep']).optional(),
  hairStyle: z.enum(['short', 'medium', 'long', 'bun', 'buzz']).optional(),
  hairColor: z.enum(['black', 'brown', 'blonde', 'auburn', 'silver']).optional(),
  equippedOutfit: z.enum(['casual', 'gym', 'techwear', 'pro', 'cyber']).optional(),
});

/** Read the caller's avatar, creating default row on first access. */
avatarRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const avatar = await prisma.avatarCustomization.upsert({
      where: { userId: req.userId! },
      create: { userId: req.userId! },
      update: {},
      select: {
        bodyType: true,
        skinTone: true,
        hairStyle: true,
        hairColor: true,
        equippedOutfit: true,
      },
    });
    res.json(ok(avatar));
  }),
);

/** Partial update of the caller's avatar customization. */
avatarRouter.put(
  '/',
  validate(avatarSchema),
  asyncHandler(async (req, res) => {
    const data = req.body as z.infer<typeof avatarSchema>;
    const avatar = await prisma.avatarCustomization.upsert({
      where: { userId: req.userId! },
      create: { userId: req.userId!, ...data },
      update: data,
      select: {
        bodyType: true,
        skinTone: true,
        hairStyle: true,
        hairColor: true,
        equippedOutfit: true,
      },
    });
    res.json(ok(avatar, 'Avatar diperbarui'));
  }),
);
