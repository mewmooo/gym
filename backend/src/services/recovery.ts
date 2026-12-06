import { prisma } from '../lib/prisma.js';
import { todayUtcDate } from '../lib/time.js';

export interface RecoveryInput {
  trainingLoad: number; // total volume in last 7 days
  sessionsLast7d: number;
  daysSinceLastSession: number | null;
  fatigue?: number | null; // 1-5, higher = worse
  sleepQuality?: number | null; // 1-5, higher = better
  soreness?: number | null; // 1-5, higher = worse
  motivation?: number | null; // 1-5, higher = better
  // Wearable-derived signals (optional, only when the user consented)
  wearableSleepMinutes?: number | null;
  wearableRestingHr?: number | null;
  wearableHrv?: number | null;
}

export interface RecoveryFactor {
  name: string;
  status: 'good' | 'moderate' | 'elevated' | 'poor' | 'unknown';
  weight: number;
  detail: string;
}

export interface RecoveryResult {
  score: number;
  readiness: 'high' | 'moderate' | 'low' | 'insufficient_data';
  factors: RecoveryFactor[];
  dataQuality: 'full' | 'partial' | 'insufficient';
  recommendation: string;
}

/**
 * Deterministic recovery scoring. The AI only *interprets* this result —
 * it never invents the number. Weights are intentionally simple and
 * recalibratable; documented so they can be tuned with real data later.
 */
export function computeRecovery(input: RecoveryInput): RecoveryResult {
  const factors: RecoveryFactor[] = [];
  let score = 70; // neutral baseline
  let knownSignals = 0;
  let totalSignals = 0;

  // 1. Training load (7-day volume) — heavier load lowers recovery.
  totalSignals++;
  if (input.trainingLoad > 0) {
    knownSignals++;
    if (input.trainingLoad > 20000) {
      score -= 18;
      factors.push({ name: 'training_load', status: 'elevated', weight: 0.25, detail: 'Volume latihan 7 hari terakhir sangat tinggi' });
    } else if (input.trainingLoad > 10000) {
      score -= 10;
      factors.push({ name: 'training_load', status: 'elevated', weight: 0.25, detail: 'Volume latihan 7 hari terakhir tinggi' });
    } else if (input.trainingLoad > 3000) {
      score -= 2;
      factors.push({ name: 'training_load', status: 'moderate', weight: 0.25, detail: 'Volume latihan dalam rentang wajar' });
    } else {
      score += 4;
      factors.push({ name: 'training_load', status: 'good', weight: 0.25, detail: 'Volume latihan ringan' });
    }
  } else {
    factors.push({ name: 'training_load', status: 'unknown', weight: 0.25, detail: 'Belum ada data latihan' });
  }

  // 2. Training frequency.
  totalSignals++;
  if (input.sessionsLast7d > 0) {
    knownSignals++;
    if (input.sessionsLast7d >= 6) {
      score -= 12;
      factors.push({ name: 'frequency', status: 'elevated', weight: 0.15, detail: `${input.sessionsLast7d} sesi dalam 7 hari` });
    } else if (input.sessionsLast7d >= 4) {
      score -= 4;
      factors.push({ name: 'frequency', status: 'moderate', weight: 0.15, detail: `${input.sessionsLast7d} sesi dalam 7 hari` });
    } else {
      score += 2;
      factors.push({ name: 'frequency', status: 'good', weight: 0.15, detail: `${input.sessionsLast7d} sesi dalam 7 hari` });
    }
  } else {
    factors.push({ name: 'frequency', status: 'unknown', weight: 0.15, detail: 'Tidak ada sesi 7 hari terakhir' });
  }

  // 3. Rest gap — long gaps can mean detraining, short gaps mean under-recovery.
  totalSignals++;
  if (input.daysSinceLastSession !== null) {
    knownSignals++;
    if (input.daysSinceLastSession === 0) {
      score -= 6;
      factors.push({ name: 'rest_gap', status: 'elevated', weight: 0.1, detail: 'Sudah berlatih hari ini' });
    } else if (input.daysSinceLastSession <= 2) {
      score += 5;
      factors.push({ name: 'rest_gap', status: 'good', weight: 0.1, detail: `Istirahat ${input.daysSinceLastSession} hari` });
    } else if (input.daysSinceLastSession <= 7) {
      score += 2;
      factors.push({ name: 'rest_gap', status: 'moderate', weight: 0.1, detail: `Istirahat ${input.daysSinceLastSession} hari` });
    } else {
      score -= 3;
      factors.push({ name: 'rest_gap', status: 'poor', weight: 0.1, detail: `Jeda latihan ${input.daysSinceLastSession} hari` });
    }
  } else {
    factors.push({ name: 'rest_gap', status: 'unknown', weight: 0.1, detail: 'Belum ada riwayat latihan' });
  }

  // 4-7. Subjective check-in signals.
  const subjective: Array<{ key: string; value?: number | null; inverted: boolean; label: string; weight: number }> = [
    { key: 'sleep', value: input.sleepQuality, inverted: false, label: 'Kualitas tidur', weight: 0.2 },
    { key: 'fatigue', value: input.fatigue, inverted: true, label: 'Tingkat kelelahan', weight: 0.15 },
    { key: 'soreness', value: input.soreness, inverted: true, label: 'Nyeri otot', weight: 0.1 },
    { key: 'motivation', value: input.motivation, inverted: false, label: 'Motivasi', weight: 0.05 },
  ];

  for (const s of subjective) {
    totalSignals++;
    if (s.value === null || s.value === undefined) {
      factors.push({ name: s.key, status: 'unknown', weight: s.weight, detail: `${s.label} belum dilaporkan` });
      continue;
    }
    knownSignals++;
    // Normalize 1..5 to -1..+1 (inverted metrics flip sign).
    const normalized = ((s.value - 3) / 2) * (s.inverted ? -1 : 1);
    score += normalized * s.weight * 60;

    const status: RecoveryFactor['status'] =
      normalized > 0.4 ? 'good' : normalized > -0.2 ? 'moderate' : normalized > -0.7 ? 'elevated' : 'poor';
    factors.push({ name: s.key, status, weight: s.weight, detail: `${s.label}: ${s.value}/5` });
  }

  // 8. Optional wearable signals — never a single decisive indicator (PRD 10.4).
  if (input.wearableSleepMinutes !== null && input.wearableSleepMinutes !== undefined) {
    totalSignals++;
    knownSignals++;
    const hours = input.wearableSleepMinutes / 60;
    if (hours >= 7) {
      score += 6;
      factors.push({ name: 'wearable_sleep', status: 'good', weight: 0.1, detail: `Tidur ${hours.toFixed(1)} jam (wearable)` });
    } else if (hours >= 6) {
      factors.push({ name: 'wearable_sleep', status: 'moderate', weight: 0.1, detail: `Tidur ${hours.toFixed(1)} jam (wearable)` });
    } else {
      score -= 8;
      factors.push({ name: 'wearable_sleep', status: 'poor', weight: 0.1, detail: `Tidur hanya ${hours.toFixed(1)} jam (wearable)` });
    }
  }

  if (input.wearableHrv !== null && input.wearableHrv !== undefined) {
    totalSignals++;
    knownSignals++;
    // Relative signal only: no universal HRV threshold exists per individual.
    factors.push({
      name: 'wearable_hrv',
      status: 'moderate',
      weight: 0.05,
      detail: `HRV ${Math.round(input.wearableHrv)} ms (nilai relatif, bukan patokan absolut)`,
    });
  }

  const dataQuality: RecoveryResult['dataQuality'] =
    knownSignals === 0 ? 'insufficient' : knownSignals / totalSignals >= 0.7 ? 'full' : 'partial';

  const clamped = Math.max(0, Math.min(100, Math.round(score)));

  if (dataQuality === 'insufficient') {
    return {
      score: 0,
      readiness: 'insufficient_data',
      factors,
      dataQuality,
      recommendation: 'Lakukan check-in singkat agar skor recovery bisa dihitung.',
    };
  }

  const readiness: RecoveryResult['readiness'] = clamped >= 75 ? 'high' : clamped >= 50 ? 'moderate' : 'low';

  const recommendation =
    readiness === 'high'
      ? 'Kondisi siap untuk latihan sesuai rencana. Pertahankan kualitas gerakan dan progresi bertahap.'
      : readiness === 'moderate'
        ? 'Latihan tetap bisa dilakukan, namun pertimbangkan menurunkan volume atau intensitas sekitar 10-20%.'
        : 'Pertimbangkan sesi ringan, mobility, atau hari pemulihan. Hindari menaikkan beban hari ini.';

  return { score: clamped, readiness, factors, dataQuality, recommendation };
}

/** Gathers the raw signals used by computeRecovery from stored data. */
export async function gatherRecoveryInput(userId: string, checkin?: {
  fatigue?: number | null;
  sleepQuality?: number | null;
  soreness?: number | null;
  motivation?: number | null;
}): Promise<RecoveryInput> {
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);

  const [volumeAgg, sessions, lastSession] = await Promise.all([
    prisma.workoutSet.aggregate({
      where: { sessionExercise: { session: { userId, status: 'COMPLETED', startedAt: { gte: sevenDaysAgo } } } },
      _sum: { loadKg: true },
    }),
    prisma.workoutSession.count({ where: { userId, status: 'COMPLETED', startedAt: { gte: sevenDaysAgo } } }),
    prisma.workoutSession.findFirst({
      where: { userId, status: 'COMPLETED' },
      orderBy: { startedAt: 'desc' },
      select: { startedAt: true },
    }),
  ]);

  const latestCheckin =
    checkin ??
    (await prisma.readinessCheckin.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } }));

  const today = todayUtcDate();
  const wearable = await prisma.wearableData.findFirst({
    where: { userId, recordedFor: { lte: today } },
    orderBy: { recordedFor: 'desc' },
  });

  return {
    trainingLoad: volumeAgg._sum.loadKg ?? 0,
    sessionsLast7d: sessions,
    daysSinceLastSession: lastSession
      ? Math.floor((Date.now() - lastSession.startedAt.getTime()) / 86_400_000)
      : null,
    fatigue: latestCheckin?.fatigue ?? null,
    sleepQuality: latestCheckin?.sleepQuality ?? null,
    soreness: latestCheckin?.soreness ?? null,
    motivation: latestCheckin?.motivation ?? null,
    wearableSleepMinutes: wearable?.sleepMinutes ?? null,
    wearableRestingHr: wearable?.restingHr ?? null,
    wearableHrv: wearable?.hrv ?? null,
  };
}
