import { describe, expect, it } from 'vitest';
import { workoutPlanSchema } from './workout-plan.js';

const baseDay = { dayNumber: 1, label: 'Push', exercises: [] };

describe('workoutPlanSchema', () => {
  it('accepts a well-formed plan', () => {
    const parsed = workoutPlanSchema.parse({
      programName: 'Plan',
      summary: 'ok',
      confidence: 'high',
      reasoning: ['a'],
      days: [baseDay],
    });
    expect(parsed.confidence).toBe('high');
    expect(parsed.days[0].isRestDay).toBe(false);
  });

  it('normalises numeric confidence', () => {
    expect(workoutPlanSchema.parse({ programName: 'P', confidence: 0.9, days: [baseDay] }).confidence).toBe('high');
    expect(workoutPlanSchema.parse({ programName: 'P', confidence: 55, days: [baseDay] }).confidence).toBe('medium');
    expect(workoutPlanSchema.parse({ programName: 'P', confidence: 0.1, days: [baseDay] }).confidence).toBe('low');
  });

  it('normalises confidence words', () => {
    expect(workoutPlanSchema.parse({ programName: 'P', confidence: 'sedang', days: [baseDay] }).confidence).toBe('medium');
    expect(workoutPlanSchema.parse({ programName: 'P', confidence: 'TINGGI', days: [baseDay] }).confidence).toBe('high');
  });

  it('normalises weekday names to numbers', () => {
    const parsed = workoutPlanSchema.parse({
      programName: 'P',
      confidence: 'high',
      days: [{ ...baseDay, weekday: 'Senin' }, { ...baseDay, weekday: 'sunday' }],
    });
    expect(parsed.days[0].weekday).toBe(1);
    expect(parsed.days[1].weekday).toBe(0);
  });

  it('coerces numeric strings and booleanish fields', () => {
    const parsed = workoutPlanSchema.parse({
      programName: 'P',
      confidence: 'high',
      days: [
        {
          dayNumber: '1',
          label: 'Legs',
          weekday: '3',
          isRestDay: 'true',
          exercises: [{ slug: 'squat', name: 'Squat', targetSets: '4', targetReps: 10, restSeconds: '90' }],
        },
      ],
    });
    expect(parsed.days[0].dayNumber).toBe(1);
    expect(parsed.days[0].weekday).toBe(3);
    expect(parsed.days[0].isRestDay).toBe(true);
    expect(parsed.days[0].exercises[0].targetSets).toBe(4);
    expect(parsed.days[0].exercises[0].targetReps).toBe('10');
    expect(parsed.days[0].exercises[0].restSeconds).toBe(90);
  });

  it('wraps a single reasoning string into an array', () => {
    expect(workoutPlanSchema.parse({ programName: 'P', confidence: 'low', reasoning: 'because', days: [baseDay] }).reasoning).toEqual(['because']);
  });
});
