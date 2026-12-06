import { describe, expect, it } from 'vitest';
import { levelFromXp, levelProgress, xpForLevel } from './xp.js';

describe('XP curve and level derivation', () => {
  it('starts at level 1 with 0 XP', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(250);
    expect(xpForLevel(3)).toBe(750);
    expect(xpForLevel(10)).toBe(11_250);
  });

  it('is deterministic at the boundaries', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(249)).toBe(1);
    expect(levelFromXp(250)).toBe(2);
    expect(levelFromXp(749)).toBe(2);
    expect(levelFromXp(750)).toBe(3);
  });

  it('never returns negative or out-of-range progress', () => {
    const p = levelProgress(300);
    expect(p.currentLevel).toBe(2);
    expect(p.xpIntoLevel).toBe(50);
    expect(p.xpToNextLevel).toBe(450);
    expect(p.progressPct).toBe(10);
    expect(levelProgress(1_000_000).progressPct).toBeLessThanOrEqual(100);
  });
});
