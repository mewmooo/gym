import { prisma } from '../lib/prisma.js';

export interface SetInput {
  setNumber: number;
  reps?: number | null;
  loadKg?: number | null;
  durationSeconds?: number | null;
  distanceMeters?: number | null;
  rpe?: number | null;
  completed?: boolean;
  notes?: string | null;
}

/**
 * PR detection. Each record type is independent so a drop in current performance
 * never erases the historical best — PR rows are only ever written upward.
 */
export async function detectPersonalRecords(
  userId: string,
  sessionId: string,
  exerciseId: string,
  sets: SetInput[],
) {
  const working = sets.filter((s) => s.completed !== false);
  if (working.length === 0) return [];

  const candidates: Array<{ type: string; value: number }> = [];

  const maxLoad = Math.max(...working.map((s) => s.loadKg ?? 0));
  if (maxLoad > 0) candidates.push({ type: 'max_load', value: maxLoad });

  const maxReps = Math.max(...working.map((s) => s.reps ?? 0));
  if (maxReps > 0) candidates.push({ type: 'max_reps', value: maxReps });

  const volume = working.reduce((sum, s) => sum + (s.loadKg ?? 0) * (s.reps ?? 0), 0);
  if (volume > 0) candidates.push({ type: 'max_volume', value: volume });

  const maxDistance = Math.max(...working.map((s) => s.distanceMeters ?? 0));
  if (maxDistance > 0) candidates.push({ type: 'max_distance', value: maxDistance });

  const bestDuration = Math.max(...working.map((s) => s.durationSeconds ?? 0));
  if (bestDuration > 0) candidates.push({ type: 'best_duration', value: bestDuration });

  const paced = working.filter((s) => (s.distanceMeters ?? 0) > 0 && (s.durationSeconds ?? 0) > 0);
  if (paced.length > 0) {
    const bestPace = Math.min(...paced.map((s) => (s.durationSeconds as number) / (s.distanceMeters as number)));
    candidates.push({ type: 'best_pace', value: Math.round(bestPace * 10000) / 10000 });
  }

  const newRecords: Array<{ recordType: string; value: number }> = [];

  for (const candidate of candidates) {
    const existing = await prisma.personalRecord.findUnique({
      where: { userId_exerciseId_recordType: { userId, exerciseId, recordType: candidate.type } },
    });

    // best_pace is a lower-is-better metric.
    const isBetter =
      !existing || (candidate.type === 'best_pace' ? candidate.value < existing.value : candidate.value > existing.value);

    if (isBetter) {
      await prisma.personalRecord.upsert({
        where: { userId_exerciseId_recordType: { userId, exerciseId, recordType: candidate.type } },
        create: { userId, exerciseId, recordType: candidate.type, value: candidate.value, sessionId },
        update: { value: candidate.value, sessionId, achievedAt: new Date() },
      });
      newRecords.push({ recordType: candidate.type, value: candidate.value });
    }
  }

  return newRecords;
}

export const recordTypeLabels: Record<string, string> = {
  max_load: 'Beban tertinggi',
  max_reps: 'Repetisi terbanyak',
  max_volume: 'Volume tertinggi',
  max_distance: 'Jarak terjauh',
  best_duration: 'Durasi terbaik',
  best_pace: 'Pace terbaik',
};
