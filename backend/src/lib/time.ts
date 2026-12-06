import { env } from '../config/env.js';

/**
 * Timezone helpers.
 *
 * Two storage conventions exist in the schema:
 *  - `@db.Date` columns (nutrition logDate, habit logDate, body measurement
 *    recordedFor) hold a pure calendar day, stored as UTC midnight of that day.
 *  - `DateTime` columns hold real instants (UTC).
 *
 * These helpers derive the calendar day in the app's configured timezone
 * (`APP_TIMEZONE`, default "Asia/Jakarta") without mutating `process.env.TZ`,
 * so behaviour is identical no matter how the host clocks are set.
 */

const parts = (tz: string, at: Date): Record<string, string> => {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const out: Record<string, string> = {};
  for (const p of dtf.formatToParts(at)) if (p.type !== 'literal') out[p.type] = p.value;
  return out;
};

/** Offset of `tz` from UTC (ms) at the given instant. */
function offsetMs(tz: string, at: Date): number {
  const p = parts(tz, at);
  const asUTC = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour) % 24,
    Number(p.minute),
    Number(p.second),
  );
  return asUTC - at.getTime();
}

/** Calendar date `YYYY-MM-DD` for `at` in `tz`. */
export function dayKeyInTz(tz: string = env.APP_TIMEZONE, at: Date = new Date()): string {
  const p = parts(tz, at);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Normalise any accepted input into a `YYYY-MM-DD` key (defaults to app "today"). */
export function toDayKey(input?: string | Date): string {
  if (input instanceof Date) return dayKeyInTz(env.APP_TIMEZONE, input);
  if (typeof input === 'string' && input.trim().length > 0) return input.slice(0, 10);
  return dayKeyInTz();
}

/** UTC-midnight `Date` for a day key — the storage value for `@db.Date` columns. */
export function utcDate(dayKey: string): Date {
  return new Date(`${dayKey}T00:00:00.000Z`);
}

/** Today's `@db.Date` value in the app timezone. */
export function todayUtcDate(tz: string = env.APP_TIMEZONE): Date {
  return utcDate(dayKeyInTz(tz));
}

/** The real UTC instant at which the app-local calendar day begins. */
export function startOfLocalDay(tz: string = env.APP_TIMEZONE, at: Date = new Date()): Date {
  const key = dayKeyInTz(tz, at);
  const utcMid = Date.parse(`${key}T00:00:00.000Z`);
  return new Date(utcMid - offsetMs(tz, new Date(utcMid)));
}
