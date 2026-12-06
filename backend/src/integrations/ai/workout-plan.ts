import { z } from 'zod';

/**
 * The workout-plan JSON schema is intentionally tolerant: models often return
 * confidence as a number, weekdays as names ("Senin") and numbers as strings.
 * We normalise those values instead of rejecting an otherwise valid program.
 */

const CONFIDENCE_WORDS: Record<string, 'high' | 'medium' | 'low'> = {
  high: 'high',
  tinggi: 'high',
  good: 'high',
  strong: 'high',
  medium: 'medium',
  sedang: 'medium',
  moderate: 'medium',
  fair: 'medium',
  low: 'low',
  rendah: 'low',
  weak: 'low',
};

function numericConfidence(value: number): 'high' | 'medium' | 'low' {
  const pct = value <= 1 ? value * 100 : value;
  if (pct >= 75) return 'high';
  if (pct >= 45) return 'medium';
  return 'low';
}

export const confidenceSchema = z.preprocess((value) => {
  if (typeof value === 'number' && Number.isFinite(value)) return numericConfidence(value);
  if (typeof value === 'string') {
    const key = value.trim().toLowerCase();
    if (key in CONFIDENCE_WORDS) return CONFIDENCE_WORDS[key];
    const n = Number(key);
    if (!Number.isNaN(n)) return numericConfidence(n);
  }
  return value;
}, z.enum(['high', 'medium', 'low']));

const WEEKDAY_NAMES: Record<string, number> = {
  sunday: 0,
  sun: 0,
  minggu: 0,
  monday: 1,
  mon: 1,
  senin: 1,
  tuesday: 2,
  tue: 2,
  selasa: 2,
  wednesday: 3,
  wed: 3,
  rabu: 3,
  thursday: 4,
  thu: 4,
  kamis: 4,
  friday: 5,
  fri: 5,
  jumat: 5,
  "jum'at": 5,
  saturday: 6,
  sat: 6,
  sabtu: 6,
};

export const weekdaySchema = z.preprocess((value) => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const key = value.trim().toLowerCase();
    if (key in WEEKDAY_NAMES) return WEEKDAY_NAMES[key];
    const n = Number(key);
    if (!Number.isNaN(n)) return n;
  }
  return value;
}, z.number().nullable().optional());

export const booleanishSchema = z.preprocess((value) => {
  if (typeof value === 'string') {
    const key = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'ya'].includes(key)) return true;
    if (['false', '0', 'no', 'tidak'].includes(key)) return false;
  }
  return value;
}, z.boolean().default(false));

const stringArraySchema = z.preprocess(
  (value) => (typeof value === 'string' ? [value] : value),
  z.array(z.string()).default([]),
);

export const workoutPlanSchema = z.object({
  programName: z.string(),
  summary: z.string().default(''),
  confidence: confidenceSchema,
  reasoning: stringArraySchema,
  days: z
    .array(
      z.object({
        dayNumber: z.coerce.number(),
        label: z.string(),
        weekday: weekdaySchema,
        isRestDay: booleanishSchema,
        exercises: z
          .array(
            z.object({
              slug: z.string(),
              name: z.string(),
              targetSets: z.coerce.number().default(3),
              targetReps: z.coerce.string().default('8-12'),
              restSeconds: z.coerce.number().default(90),
              notes: z.string().optional(),
            }),
          )
          .default([]),
      }),
    )
    .min(1),
});

export type WorkoutPlan = z.infer<typeof workoutPlanSchema>;
