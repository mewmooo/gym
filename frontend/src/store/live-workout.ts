import { create } from 'zustand';
import type { WorkoutSession, WorkoutSet } from '@/types';

interface RestTimer {
  active: boolean;
  remaining: number;
  total: number;
  startedAt: number | null;
}

interface LiveWorkoutState {
  session: WorkoutSession | null;
  restTimer: RestTimer;
  setSession: (session: WorkoutSession | null) => void;
  updateSet: (exerciseId: string, set: WorkoutSet) => void;
  removeSet: (exerciseId: string, setId: string) => void;
  addSet: (exerciseId: string, set: WorkoutSet) => void;

  startRestTimer: (seconds: number) => void;
  tickRestTimer: () => void;
  adjustRestTimer: (delta: number) => void;
  stopRestTimer: () => void;
  resetRestTimer: () => void;
}

export const useLiveWorkoutStore = create<LiveWorkoutState>((set, get) => ({
  session: null,
  restTimer: { active: false, remaining: 0, total: 0, startedAt: null },

  setSession: (session) => set({ session }),

  updateSet: (exerciseId, updatedSet) => {
    const session = get().session;
    if (!session) return;
    set({
      session: {
        ...session,
        exercises: session.exercises.map((ex) =>
          ex.id === exerciseId
            ? { ...ex, sets: ex.sets.map((s) => (s.id === updatedSet.id ? updatedSet : s)) }
            : ex,
        ),
      },
    });
  },

  removeSet: (exerciseId, setId) => {
    const session = get().session;
    if (!session) return;
    set({
      session: {
        ...session,
        exercises: session.exercises.map((ex) =>
          ex.id === exerciseId ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) } : ex,
        ),
      },
    });
  },

  addSet: (exerciseId, newSet) => {
    const session = get().session;
    if (!session) return;
    set({
      session: {
        ...session,
        exercises: session.exercises.map((ex) =>
          ex.id === exerciseId ? { ...ex, sets: [...ex.sets, newSet] } : ex,
        ),
      },
    });
  },

  startRestTimer: (seconds) =>
    set({ restTimer: { active: true, remaining: seconds, total: seconds, startedAt: Date.now() } }),

  tickRestTimer: () => {
    const timer = get().restTimer;
    if (!timer.active || timer.startedAt === null) return;
    // Derive from wall clock so background throttling cannot drift the timer.
    const elapsed = Math.floor((Date.now() - timer.startedAt) / 1000);
    const remaining = Math.max(0, timer.total - elapsed);
    if (remaining <= 0) {
      set({ restTimer: { active: false, remaining: 0, total: timer.total, startedAt: null } });
    } else {
      set({ restTimer: { ...timer, remaining } });
    }
  },

  adjustRestTimer: (delta) => {
    const timer = get().restTimer;
    if (!timer.active) return;
    const total = Math.max(5, timer.total + delta);
    const elapsed = timer.startedAt ? Math.floor((Date.now() - timer.startedAt) / 1000) : 0;
    set({ restTimer: { ...timer, total, remaining: Math.max(0, total - elapsed) } });
  },

  stopRestTimer: () => set({ restTimer: { active: false, remaining: 0, total: 0, startedAt: null } }),

  resetRestTimer: () => {
    const timer = get().restTimer;
    if (timer.total <= 0) return;
    set({ restTimer: { active: true, remaining: timer.total, total: timer.total, startedAt: Date.now() } });
  },
}));
