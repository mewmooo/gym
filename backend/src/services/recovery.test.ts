import { describe, expect, it } from 'vitest';
import { computeRecovery } from './recovery.js';

const base = {
  trainingLoad: 0,
  sessionsLast7d: 0,
  daysSinceLastSession: 3,
};

describe('recovery scoring', () => {
  it('reports insufficient data instead of inventing a score', () => {
    const result = computeRecovery({ ...base, daysSinceLastSession: null });
    expect(result.dataQuality).toBe('insufficient');
    expect(result.readiness).toBe('insufficient_data');
    expect(result.score).toBe(0);
  });

  it('produces a bounded score and explains the factors', () => {
    const result = computeRecovery({ ...base, fatigue: 2, sleepQuality: 4, soreness: 2, motivation: 4 });
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(['high', 'moderate', 'low']).toContain(result.readiness);
    expect(result.factors.length).toBeGreaterThan(0);
    expect(result.recommendation.length).toBeGreaterThan(0);
  });

  it('scores an exhausted check-in lower than a fresh one', () => {
    const fresh = computeRecovery({ ...base, fatigue: 1, sleepQuality: 5, soreness: 1, motivation: 5 });
    const exhausted = computeRecovery({
      trainingLoad: 30_000,
      sessionsLast7d: 7,
      daysSinceLastSession: 0,
      fatigue: 5,
      sleepQuality: 1,
      soreness: 5,
      motivation: 1,
    });
    expect(fresh.score).toBeGreaterThan(exhausted.score);
    expect(exhausted.readiness).toBe('low');
  });
});
