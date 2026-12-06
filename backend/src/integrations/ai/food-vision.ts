import { z } from 'zod';
import { aiJson } from '../../integrations/ai/gateway.js';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { booleanishSchema, confidenceSchema } from './workout-plan.js';

const scanItemSchema = z.object({
  name: z.string(),
  portion: z.string().default('1 porsi'),
  quantity: z.coerce.number().default(1),
  calories: z.coerce.number(),
  protein: z.coerce.number(),
  carbs: z.coerce.number(),
  fat: z.coerce.number(),
  confidence: confidenceSchema.default('medium'),
});

const scanSchema = z.object({
  items: z.array(scanItemSchema).default([]),
  overallConfidence: confidenceSchema,
  needsClarification: booleanishSchema,
  clarificationQuestions: z.array(z.string()).default([]),
  notes: z.string().default(''),
});

export type FoodScanResult = z.infer<typeof scanSchema>;

/**
 * Vision analysis. The model identifies food and estimates portions;
 * nutrition numbers are grounded against the local Indonesian food database
 * where a match exists, so values are traceable rather than purely generated.
 */
export async function analyzeFoodImage(imageDataUrl: string, clarification?: string): Promise<FoodScanResult> {
  const referenceFoods = await prisma.foodItem.findMany({
    where: { isIndonesian: true },
    select: { name: true, servingLabel: true, servingGrams: true, calories: true, protein: true, carbs: true, fat: true },
    take: 200,
  });

  const { data } = await aiJson(
    {
      model: env.AI_MODEL_VISION,
      temperature: 0.2,
      // glm-5v accepts low but rejects "none", so keep a small reasoning budget.
      reasoningEffort: 'low',
      messages: [
        {
          role: 'system',
          content: [
            'You are the Food Vision Agent of FitQuest, specialised in Indonesian food.',
            'Analyse the photo and estimate the food composition and portions.',
            'Ground your nutrition numbers on the REFERENCE FOOD DATABASE when a matching item exists; otherwise use reasonable general values.',
            'Never present estimates as exact facts. Set overallConfidence honestly: "low" when portion or composition is unclear.',
            'If you cannot tell the portion or an ingredient, set needsClarification true and ask 1-2 short questions in Indonesian.',
            'Output JSON only: { items[{name,portion,quantity,calories,protein,carbs,fat,confidence}], overallConfidence, needsClarification, clarificationQuestions[], notes }',
            'All human-readable text in Indonesian.',
          ].join('\n'),
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: `REFERENCE FOOD DATABASE (Indonesian):\n${JSON.stringify(referenceFoods)}` },
            { type: 'text', text: clarification ? `USER CLARIFICATION: ${clarification}` : 'No clarification provided yet.' },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
    },
    (value) => scanSchema.parse(value),
  );

  if (data.items.length === 0) {
    return {
      ...data,
      needsClarification: true,
      clarificationQuestions: data.clarificationQuestions.length
        ? data.clarificationQuestions
        : ['Tidak ada makanan yang terdeteksi. Coba foto ulang dengan pencahayaan yang lebih baik.'],
    };
  }

  return data;
}

/** Used when the model returns low confidence — ask before saving. */
export function buildClarificationPrompt(result: FoodScanResult) {
  if (!result.needsClarification && result.overallConfidence !== 'low') return null;
  return {
    questions: result.clarificationQuestions.length
      ? result.clarificationQuestions
      : ['Berapa perkiraan ukuran porsi makanan ini?', 'Apakah ada bahan tambahan seperti minyak, santan, atau gula?'],
    reason: 'Informasi porsi atau komposisi belum cukup jelas untuk estimasi yang akurat.',
  };
}
