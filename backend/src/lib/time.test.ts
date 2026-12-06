import { describe, expect, it } from 'vitest';
import { dayKeyInTz, toDayKey, utcDate } from './time.js';

describe('time helpers (APP_TIMEZONE aware)', () => {
  it('maps a late-UTC instant to the next Jakarta day', () => {
    expect(dayKeyInTz('Asia/Jakarta', new Date('2026-12-05T18:30:00.000Z'))).toBe('2026-12-06');
  });

  it('keeps a morning-UTC instant on the same Jakarta day', () => {
    expect(dayKeyInTz('Asia/Jakarta', new Date('2026-12-06T02:00:00.000Z'))).toBe('2026-12-06');
  });

  it('normalises date strings to YYYY-MM-DD', () => {
    expect(toDayKey('2026-12-06T20:00:00.000Z')).toBe('2026-12-06');
    expect(toDayKey('2026-12-06')).toBe('2026-12-06');
  });

  it('stores @db.Date values as UTC midnight', () => {
    expect(utcDate('2026-12-06').toISOString()).toBe('2026-12-06T00:00:00.000Z');
  });
});
