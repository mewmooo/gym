import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { ok, ApiError } from '../../lib/errors.js';
import { todayUtcDate } from '../../lib/time.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../middleware/error-handler.js';
import { aiLimiter } from '../../middleware/rate-limit.js';
import { aiChat, aiStatus, type ChatMessage } from '../../integrations/ai/gateway.js';
import { buildUserContext, contextToPrompt } from '../../integrations/ai/agents.js';

export const aiRouter = Router();
aiRouter.use(authenticate);

aiRouter.get('/status', (_req, res) => {
  res.json(ok(aiStatus()));
});

// ───────────────────── Conversations ─────────────────────

aiRouter.get(
  '/conversations',
  asyncHandler(async (req, res) => {
    const conversations = await prisma.aiConversation.findMany({
      where: { userId: req.userId!, status: 'active' },
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
      include: { _count: { select: { messages: true } } },
    });
    res.json(ok(conversations));
  }),
);

aiRouter.post(
  '/conversations',
  validate(z.object({ title: z.string().max(120).optional(), topic: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const body = req.body as { title?: string; topic?: string };
    const conversation = await prisma.aiConversation.create({
      data: { userId: req.userId!, title: body.title ?? 'Percakapan Baru', topic: body.topic ?? null },
    });
    res.status(201).json(ok(conversation, 'Percakapan dibuat'));
  }),
);

aiRouter.get(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    const conversation = await prisma.aiConversation.findFirst({
      where: { id: req.params.id, userId: req.userId! },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conversation) throw ApiError.notFound('Percakapan tidak ditemukan');
    res.json(ok(conversation));
  }),
);

aiRouter.patch(
  '/conversations/:id',
  validate(
    z.object({
      title: z.string().max(120).optional(),
      status: z.enum(['active', 'archived']).optional(),
      isPinned: z.boolean().optional(),
      topic: z.string().nullable().optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const conversation = await prisma.aiConversation.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });
    if (!conversation) throw ApiError.notFound('Percakapan tidak ditemukan');
    const updated = await prisma.aiConversation.update({
      where: { id: conversation.id },
      data: req.body as object,
    });
    res.json(ok(updated, 'Percakapan diperbarui'));
  }),
);

aiRouter.delete(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    const conversation = await prisma.aiConversation.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });
    if (!conversation) throw ApiError.notFound('Percakapan tidak ditemukan');
    await prisma.aiConversation.delete({ where: { id: conversation.id } });
    res.json(ok({ deleted: true }, 'Percakapan dihapus'));
  }),
);

// ───────────────────── Chat ─────────────────────

const chatSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().min(1).max(4000),
});

const COACH_SYSTEM_PROMPT = `You are the FitQuest AI Coach — a personal fitness and nutrition coach inside an Indonesian fitness app.

Rules you must always follow:
- Write in Indonesian unless the user writes in English.
- Ground every recommendation on the USER CONTEXT provided. If data is missing, say so and ask a short follow-up instead of inventing numbers.
- Never give medical diagnosis. For pain, injury or alarming symptoms, tell the user to stop the activity and seek professional medical help.
- Never claim an exercise is risk-free.
- For changes that alter the main program, nutrition target, or add habits: explain the proposal and state that the user must approve it. Do not pretend it is already applied.
- Be concise, warm and practical. Use short paragraphs or bullet points.
- When a recommendation matters, state: the recommendation, the reason, the supporting data, and your confidence (High/Medium/Low).`;

aiRouter.post(
  '/conversations/:id/messages',
  aiLimiter,
  validate(z.object({ message: z.string().min(1).max(4000) })),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const { message } = req.body as { message: string };

    const conversation = await prisma.aiConversation.findFirst({
      where: { id: req.params.id, userId },
      include: { messages: { orderBy: { createdAt: 'desc' }, take: 12 } },
    });
    if (!conversation) throw ApiError.notFound('Percakapan tidak ditemukan');

    const ctx = await buildUserContext(userId);
    const memories = await prisma.aiMemory.findMany({
      where: { userId },
      orderBy: [{ importance: 'desc' }, { updatedAt: 'desc' }],
      take: 10,
    });

    const userMessage = await prisma.aiMessage.create({
      data: { conversationId: conversation.id, userId, role: 'user', content: message },
    });

    const history = conversation.messages
      .slice()
      .reverse()
      .map<ChatMessage>((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const messages: ChatMessage[] = [
      { role: 'system', content: COACH_SYSTEM_PROMPT },
      {
        role: 'system',
        content: `USER CONTEXT:\n${contextToPrompt(ctx!)}\n\nLONG-TERM MEMORY:\n${JSON.stringify(
          memories.map((m) => m.memoryData),
        )}`,
      },
      ...history,
      { role: 'user', content: message },
    ];

    const result = await aiChat({ messages, temperature: 0.7 });

    const assistantMessage = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        userId,
        role: 'assistant',
        content: result.content,
        metadata: { model: result.model, latencyMs: result.latencyMs, usage: result.usage ?? null },
      },
    });

    // Auto-title from the first user message so the list stays readable.
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (conversation.title === 'Percakapan Baru' && conversation.messages.length === 0) {
      updateData.title = message.slice(0, 60);
    }
    await prisma.aiConversation.update({ where: { id: conversation.id }, data: updateData });

    res.status(201).json(
      ok({ userMessage, assistantMessage, model: result.model, latencyMs: result.latencyMs }, 'Pesan terkirim'),
    );
  }),
);

/** Stateless quick chat used by the floating button before a conversation exists. */
aiRouter.post(
  '/chat',
  aiLimiter,
  validate(chatSchema),
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const { message, conversationId } = req.body as { message: string; conversationId?: string };

    let conversation = conversationId
      ? await prisma.aiConversation.findFirst({
          where: { id: conversationId, userId },
          include: { messages: { orderBy: { createdAt: 'desc' }, take: 12 } },
        })
      : null;

    if (!conversation) {
      conversation = await prisma.aiConversation.create({
        data: { userId, title: message.slice(0, 60) },
        include: { messages: true },
      });
    }

    const ctx = await buildUserContext(userId);
    const history = conversation.messages
      .slice()
      .reverse()
      .map<ChatMessage>((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

    const userMessage = await prisma.aiMessage.create({
      data: { conversationId: conversation.id, userId, role: 'user', content: message },
    });

    const result = await aiChat({
      temperature: 0.7,
      messages: [
        { role: 'system', content: COACH_SYSTEM_PROMPT },
        { role: 'system', content: `USER CONTEXT:\n${contextToPrompt(ctx!)}` },
        ...history,
        { role: 'user', content: message },
      ],
    });

    const assistantMessage = await prisma.aiMessage.create({
      data: {
        conversationId: conversation.id,
        userId,
        role: 'assistant',
        content: result.content,
        metadata: { model: result.model, latencyMs: result.latencyMs },
      },
    });

    res.status(201).json(ok({ conversationId: conversation.id, userMessage, assistantMessage }));
  }),
);

// ───────────────────── Memories ─────────────────────

aiRouter.get(
  '/memories',
  asyncHandler(async (req, res) => {
    const memories = await prisma.aiMemory.findMany({
      where: { userId: req.userId! },
      orderBy: [{ importance: 'desc' }, { updatedAt: 'desc' }],
    });
    res.json(ok(memories));
  }),
);

aiRouter.post(
  '/memories',
  validate(
    z.object({
      category: z.string().max(60),
      memoryData: z.any(),
      importance: z.number().int().min(1).max(5).default(1),
    }),
  ),
  asyncHandler(async (req, res) => {
    const body = req.body as { category: string; memoryData: unknown; importance: number };
    const memory = await prisma.aiMemory.create({
      data: { userId: req.userId!, category: body.category, memoryData: body.memoryData as object, importance: body.importance },
    });
    res.status(201).json(ok(memory, 'Memori disimpan'));
  }),
);

aiRouter.delete(
  '/memories/:id',
  asyncHandler(async (req, res) => {
    await prisma.aiMemory.deleteMany({ where: { id: req.params.id, userId: req.userId! } });
    res.json(ok({ deleted: true }, 'Memori dihapus'));
  }),
);

aiRouter.delete(
  '/memories',
  asyncHandler(async (req, res) => {
    await prisma.aiMemory.deleteMany({ where: { userId: req.userId! } });
    res.json(ok({ cleared: true }, 'Semua memori dihapus'));
  }),
);

// ───────────────────── Recommendations feedback ─────────────────────

aiRouter.get(
  '/recommendations',
  asyncHandler(async (req, res) => {
    const recs = await prisma.aiRecommendation.findMany({
      where: { userId: req.userId! },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json(ok(recs));
  }),
);

aiRouter.post(
  '/recommendations/:id/feedback',
  validate(z.object({ decision: z.enum(['accepted', 'rejected']), feedback: z.string().max(500).optional() })),
  asyncHandler(async (req, res) => {
    const { decision, feedback } = req.body as { decision: 'accepted' | 'rejected'; feedback?: string };
    const rec = await prisma.aiRecommendation.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });
    if (!rec) throw ApiError.notFound('Rekomendasi tidak ditemukan');

    const updated = await prisma.aiRecommendation.update({
      where: { id: rec.id },
      data: { status: decision, feedback: feedback ?? null },
    });

    // Rejections are learning signals, not user errors (PRD 13.6).
    if (decision === 'rejected' && feedback) {
      await prisma.aiMemory.create({
        data: {
          userId: req.userId!,
          category: 'preference',
          memoryData: { rejectedRecommendation: rec.type, reason: feedback },
          importance: 3,
        },
      });
    }

    res.json(ok(updated, decision === 'accepted' ? 'Rekomendasi diterima' : 'Rekomendasi ditolak'));
  }),
);

// ───────────────────── Agent shortcuts ─────────────────────

aiRouter.get(
  '/insights',
  asyncHandler(async (req, res) => {
    const userId = req.userId!;
    const [recovery, prs, sessionsThisWeek, nutritionToday, target, level] = await Promise.all([
      prisma.recoveryLog.findFirst({ where: { userId }, orderBy: { recordedAt: 'desc' } }),
      prisma.personalRecord.count({ where: { userId } }),
      prisma.workoutSession.count({
        where: { userId, status: 'COMPLETED', startedAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
      }),
      prisma.nutritionLog.findMany({
        where: { userId, logDate: todayUtcDate() },
        include: { items: true },
      }),
      prisma.nutritionTarget.findFirst({ where: { userId, isActive: true } }),
      prisma.userLevel.findUnique({ where: { userId } }),
    ]);

    const caloriesToday = Math.round(
      nutritionToday.reduce((sum, l) => sum + l.items.reduce((s, i) => s + i.calories, 0), 0),
    );
    const proteinToday = Math.round(
      nutritionToday.reduce((sum, l) => sum + l.items.reduce((s, i) => s + i.protein, 0), 0),
    );

    const insights: Array<{ type: string; title: string; body: string; severity: string }> = [];

    if (recovery && recovery.score < 50) {
      insights.push({
        type: 'recovery',
        title: 'Recovery rendah',
        body: recovery.recommendation ?? 'Pertimbangkan sesi ringan hari ini.',
        severity: 'caution',
      });
    }
    if (target && caloriesToday > target.calories * 1.15) {
      insights.push({
        type: 'nutrition',
        title: 'Kalori melebihi target',
        body: `Asupan hari ini ${caloriesToday} kkal, target ${Math.round(target.calories)} kkal.`,
        severity: 'caution',
      });
    }
    if (target && proteinToday < target.protein * 0.6 && caloriesToday > 0) {
      insights.push({
        type: 'nutrition',
        title: 'Protein masih kurang',
        body: `Baru ${proteinToday}g dari target ${Math.round(target.protein)}g. Tambahkan sumber protein.`,
        severity: 'info',
      });
    }
    if (sessionsThisWeek === 0) {
      insights.push({
        type: 'workout',
        title: 'Belum ada latihan minggu ini',
        body: 'Mulai dengan sesi ringan untuk menjaga konsistensi.',
        severity: 'info',
      });
    }
    if (prs > 0) {
      insights.push({
        type: 'achievement',
        title: `${prs} personal record tercatat`,
        body: 'Teruskan progresi bertahap dan jaga teknik.',
        severity: 'positive',
      });
    }

    res.json(
      ok({
        insights,
        snapshot: {
          recoveryScore: recovery?.score ?? null,
          sessionsThisWeek,
          caloriesToday,
          proteinToday,
          targetCalories: target?.calories ?? null,
          targetProtein: target?.protein ?? null,
          personalRecords: prs,
          level: level?.currentLevel ?? 1,
          totalXp: level?.totalXp ?? 0,
        },
      }),
    );
  }),
);
