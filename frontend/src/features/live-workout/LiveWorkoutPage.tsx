import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppIcon, ChipIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, Input, Modal, ProgressBar, SectionHeader, Spinner, Stat } from '@/components/ui';
import { ProgressRing } from '@/components/ui/ProgressRing';
import {
  useAddSessionExercise,
  useAddSet,
  useDeleteSet,
  useExercises,
  useFinishSession,
  useSession,
} from '@/hooks/queries';
import { useLiveWorkoutStore } from '@/store/live-workout';
import { useLocale, useT, useUiStore } from '@/store/ui';
import { cn, durationLabel } from '@/lib/utils';
import type { SessionExercise } from '@/types';

// ── Offline-safe AI Coach ──────────────────────────────────────────────────
// The coaching tip is derived purely from real session data (target sets/reps
// and the previous set's load/reps). It never calls the network, so it can
// never show a broken "AI state" — if the AI backend is down the athlete still
// gets a deterministic, useful recommendation.

/** Parse a target-rep string like "8-12", "5" or "AMRAP" into a range. */
function parseRepTarget(targetReps: string | null): { min: number; max: number } | null {
  if (!targetReps) return null;
  const numbers = targetReps.match(/\d+/g);
  if (!numbers || numbers.length === 0) return null;
  const parsed = numbers.map(Number);
  return { min: Math.min(...parsed), max: Math.max(...parsed) };
}

/** The exercise the coach should talk about: first one with unfinished work. */
function selectCoachExercise(exercises: SessionExercise[]): SessionExercise | undefined {
  if (exercises.length === 0) return undefined;
  const unfinished = exercises.find((e) => e.targetSets != null && e.sets.length < e.targetSets);
  if (unfinished) return unfinished;
  const untouched = exercises.find((e) => e.sets.length === 0);
  if (untouched) return untouched;
  return [...exercises].sort((a, b) => a.sets.length - b.sets.length)[0];
}

function buildCoachTip(exercise: SessionExercise | undefined, isId: boolean): string {
  if (!exercise) {
    return isId
      ? 'Tambahkan latihan untuk mulai mendapat saran set berikutnya.'
      : 'Add an exercise to get next-set guidance.';
  }

  const isCardio = exercise.exercise.category === 'cardio';
  const isMobility = exercise.exercise.category === 'mobility';
  const reps = parseRepTarget(exercise.targetReps);
  const targetText = exercise.targetSets
    ? `${exercise.targetSets}×${reps ? (reps.min === reps.max ? reps.min : `${reps.min}-${reps.max}`) : '?'}`
    : null;
  const last = exercise.sets[exercise.sets.length - 1];

  if (isCardio || isMobility) {
    if (!last) {
      return isId
        ? 'Mulai dengan intensitas sedang, catat set pertama sebagai patokan.'
        : 'Start at a moderate effort and log the first interval as a baseline.';
    }
    const minutes = Math.max(1, Math.round((last.durationSeconds ?? 0) / 60));
    return isId
      ? `Pertahankan ritme set terakhir (±${minutes} menit) dan jaga napas tetap stabil.`
      : `Hold the last interval's rhythm (±${minutes} min) and keep your breathing steady.`;
  }

  if (!last) {
    if (targetText) {
      return isId
        ? `Target ${targetText}. Pilih beban yang menyisakan 2–3 repetisi di set terakhir.`
        : `Target ${targetText}. Pick a weight that leaves 2–3 reps in reserve.`;
    }
    return isId
      ? 'Set pertama: pilih beban yang bisa kamu kontrol penuh sepanjang repetisi.'
      : 'First set: pick a weight you can control through every rep.';
  }

  const lastReps = last.reps ?? 0;
  const lastLoad = last.loadKg ?? 0;
  const hitTop = reps != null && lastReps >= reps.max;

  if (hitTop) {
    return isId
      ? `Mantap — naikkan beban ke ${lastLoad + 2.5} kg dan pertahankan ${lastReps} repetisi.`
      : `Strong — move up to ${lastLoad + 2.5} kg and hold ${lastReps} reps.`;
  }
  return isId
    ? `Pertahankan ${lastLoad} kg, kejar ${lastReps + 1} repetisi di set berikutnya.`
    : `Keep ${lastLoad} kg, aim for ${lastReps + 1} reps next set.`;
}

export function LiveWorkoutPage() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { data: session, isLoading } = useSession(id);
  const setStoreSession = useLiveWorkoutStore((s) => s.setSession);
  const finishSession = useFinishSession();
  const celebrate = useUiStore((s) => s.celebrate);

  const [elapsed, setElapsed] = useState(0);
  const [finishOpen, setFinishOpen] = useState(false);
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof finishSession.mutateAsync>> | null>(null);
  const [paused, setPaused] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);

  const restActive = useLiveWorkoutStore((s) => s.restTimer.active);
  const tickRestTimer = useLiveWorkoutStore((s) => s.tickRestTimer);

  // Sync server session into the local store (source of truth for rendering).
  useEffect(() => {
    if (session) setStoreSession(session);
  }, [session, setStoreSession]);

  // Wall-clock elapsed timer, so background throttling cannot drift it.
  const startedAtRef = useRef<number>(session ? new Date(session.startedAt).getTime() : Date.now());
  // Time spent paused is banked and excluded from the displayed duration, so a
  // paused session does not silently keep counting.
  const pausedAccumRef = useRef<number>(0);
  const pauseStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (session) startedAtRef.current = new Date(session.startedAt).getTime();
  }, [session?.id]);

  const computeElapsed = useCallback(() => {
    const pausedNow = pauseStartRef.current ? Date.now() - pauseStartRef.current : 0;
    const total = Date.now() - startedAtRef.current - pausedAccumRef.current - pausedNow;
    return Math.max(0, Math.floor(total / 1000));
  }, []);

  useEffect(() => {
    if (paused) return;
    setElapsed(computeElapsed());
    const interval = setInterval(() => setElapsed(computeElapsed()), 1000);
    return () => clearInterval(interval);
  }, [paused, computeElapsed]);

  const togglePause = useCallback(() => {
    setPaused((prev) => {
      if (prev) {
        if (pauseStartRef.current) {
          pausedAccumRef.current += Date.now() - pauseStartRef.current;
          pauseStartRef.current = null;
        }
      } else {
        pauseStartRef.current = Date.now();
      }
      return !prev;
    });
  }, []);

  useEffect(() => {
    if (!restActive) return;
    const interval = setInterval(tickRestTimer, 500);
    return () => clearInterval(interval);
  }, [restActive, tickRestTimer]);

  const handleFinish = async () => {
    if (!id) return;
    setFinishError(null);
    try {
      const result = await finishSession.mutateAsync({ id });
      if (result.unlockedAchievements.length > 0) {
        const levelUp = result.unlockedAchievements.find((a) => a.levelUp)?.levelUp;
        celebrate({ achievements: result.unlockedAchievements, levelUp });
      }
      setSummary(result);
      setFinishOpen(false);
    } catch (err) {
      // Without this guard the rejected promise escapes as an unhandled
      // rejection (e.g. finishing a session that is already completed).
      setFinishError(err instanceof Error ? err.message : t('live.finishError'));
    }
  };

  if (isLoading || !session) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  }

  if (summary) {
    return <WorkoutSummary summary={summary} onDone={() => navigate('/workout', { replace: true })} />;
  }

  const completedSets = session.exercises.reduce((sum, e) => sum + e.sets.filter((s) => s.completed).length, 0);
  const totalSets = session.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const hasTargets = session.exercises.some((e) => e.targetSets != null);
  const plannedSets = session.exercises.reduce((sum, e) => sum + (e.targetSets ?? Math.max(e.sets.length, 1)), 0);
  const progressTarget = hasTargets ? Math.max(plannedSets, completedSets, 1) : Math.max(completedSets, 1);
  const setsLabel = hasTargets ? `${completedSets}/${progressTarget}` : String(completedSets);
  const coachExercise = selectCoachExercise(session.exercises);
  const coachTip = buildCoachTip(coachExercise, locale === 'id');

  return (
    <div className="animate-fade-in pb-40">
      {/* Sticky command header — session status, controls and the rest timer. */}
      <div className="sticky top-0 z-20 -mx-4 mb-4 border-b border-white/[0.07] bg-surface-950/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/workout')} className="btn-ghost -ml-2 p-2" aria-label={t('common.back')}>
            <AppIcon name="back" size={20} className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{session.name}</p>
            <p className="text-[11px] text-slate-500">
              <span className="num">{setsLabel}</span> {t('common.sets')}
            </p>
          </div>
          <div className="ml-auto text-right">
            <p className="num font-display text-xl font-bold leading-none text-white">{durationLabel(elapsed)}</p>
            <p className="text-[9px] uppercase tracking-widest text-slate-600">{t('live.duration_total')}</p>
          </div>
          <button
            onClick={togglePause}
            className={cn(
              'grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-colors',
              paused
                ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20',
            )}
            aria-label={paused ? t('live.resume') : t('live.pause')}
          >
            {paused ? (
              <AppIcon name="play" size={18} className="h-[18px] w-[18px]" />
            ) : (
              <AppIcon name="pause" size={18} className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>

        <ProgressBar
          className="mt-2.5"
          height="h-1"
          value={completedSets}
          max={progressTarget}
          barClassName="bg-gradient-to-r from-brand-400 to-accent-400"
        />

        {paused && (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-300">
            <AppIcon name="pause" size={14} className="h-3.5 w-3.5 shrink-0" />
            <span className="font-semibold">{t('live.paused')}</span>
            <span className="text-amber-300/70">· {t('live.leaveWarning')}</span>
          </div>
        )}

        {restActive && <RestTimerBar />}
      </div>

      {/* AI Coach banner — deterministic, network-free next-set guidance. */}
      <Card className="mb-4 border-accent-400/25 bg-gradient-to-r from-accent-500/[0.10] via-surface-900/70 to-brand-500/[0.06]">
        <div className="flex items-start gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-400/25 to-accent-500/25">
            <AppIcon name="ai" size={17} className="h-[17px] w-[17px] text-brand-200" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-accent-200">{t('ai.title')}</p>
              <Badge tone="brand">
                <ChipIcon name="target" />
                {locale === 'id' ? 'Saran set' : 'Next set'}
              </Badge>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200">{coachTip}</p>
            {coachExercise && (
              <p className="mt-1 text-[10px] text-slate-500">
                {coachExercise.exercise.name}
                {coachExercise.targetSets
                  ? ` · ${coachExercise.targetSets}×${coachExercise.targetReps ?? '?'}`
                  : ''}
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Exercises */}
      {session.exercises.length > 0 && (
        <SectionHeader
          title={t('live.exercises')}
          icon={<AppIcon name="workout" size={15} className="h-[15px] w-[15px] text-slate-500" />}
          action={
            <span className="chip">
              <ChipIcon name="check" className="text-brand-400" />
              <span className="num">{setsLabel}</span>
            </span>
          }
        />
      )}

      <div className="space-y-3">
        {session.exercises.map((se) => (
          <ExerciseCard key={se.id} sessionExercise={se} />
        ))}
      </div>

      {session.exercises.length === 0 && (
        <Card className="py-8 text-center">
          <p className="text-sm text-slate-400">{t('live.noExercises')}</p>
        </Card>
      )}

      <Button
        variant="secondary"
        className="mt-3 w-full"
        onClick={() => setAddExerciseOpen(true)}
        icon={<AppIcon name="addPlain" size={16} className="h-4 w-4" />}
      >
        {t('live.addExercise')}
      </Button>

      {/* Finish bar */}
      <div className="fixed inset-x-0 bottom-[68px] z-30 border-t border-white/[0.07] bg-surface-950/95 px-4 py-3 backdrop-blur-xl safe-bottom sm:static sm:bottom-auto sm:mt-4 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <Button
          className="w-full"
          onClick={() => setFinishOpen(true)}
          icon={<AppIcon name="check" size={16} className="h-4 w-4" />}
        >
          {t('live.finishWorkout')}
        </Button>
      </div>

      <Modal
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        title={t('live.finishConfirm')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setFinishOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button className="flex-1" onClick={handleFinish} loading={finishSession.isPending}>
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-400">{t('live.finishConfirmDesc')}</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Stat label={t('live.totalSets')} value={completedSets} tone="brand" icon={<ChipIcon name="check" />} />
          <Stat label={t('live.duration_total')} value={durationLabel(elapsed)} icon={<ChipIcon name="clock" />} />
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          {totalSets - completedSets > 0
            ? locale === 'id'
              ? `${totalSets - completedSets} set tercatat tanpa status selesai.`
              : `${totalSets - completedSets} logged ${totalSets - completedSets === 1 ? 'set has' : 'sets have'} no completed status.`
            : locale === 'id'
              ? 'Semua set tercatat sudah selesai.'
              : 'All logged sets are complete.'}
        </p>
        {finishError && (
          <p className="mt-3 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">{finishError}</p>
        )}
      </Modal>

      <AddExerciseModal open={addExerciseOpen} onClose={() => setAddExerciseOpen(false)} sessionId={session.id} />
    </div>
  );
}

// ── Rest timer (high-contrast, always visible while active) ──────────────────

function RestTimerBar() {
  const t = useT();
  const isId = useLocale() === 'id';
  const restTimer = useLiveWorkoutStore((s) => s.restTimer);
  const stopRestTimer = useLiveWorkoutStore((s) => s.stopRestTimer);
  const adjustRestTimer = useLiveWorkoutStore((s) => s.adjustRestTimer);
  const resetRestTimer = useLiveWorkoutStore((s) => s.resetRestTimer);

  const nearEnd = restTimer.remaining <= 10 && restTimer.remaining > 0;

  return (
    <div
      className={cn(
        'mt-3 rounded-2xl border p-3',
        nearEnd
          ? 'border-amber-400/40 bg-gradient-to-r from-amber-500/[0.16] via-surface-900/70 to-amber-500/[0.08]'
          : 'border-accent-400/30 bg-gradient-to-r from-accent-500/[0.16] via-surface-900/70 to-brand-500/[0.10]',
      )}
      role="timer"
      aria-live="polite"
    >
      <div className="flex items-center gap-3.5">
        <ProgressRing
          value={restTimer.remaining}
          max={restTimer.total || 1}
          size={76}
          stroke={6}
          tone={nearEnd ? 'warn' : 'brand'}
          center={<span className="num">{durationLabel(restTimer.remaining)}</span>}
          caption={isId ? 'sisa' : 'left'}
          ariaLabel={`${t('live.restTimer')} ${durationLabel(restTimer.remaining)}`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-accent-200">
            <AppIcon name="stopwatch" size={14} className="h-3.5 w-3.5" />
            {t('live.restTimer')}
          </div>
          {nearEnd ? (
            <p className="mt-1.5 text-xs font-medium text-amber-300">{t('live.resume')}</p>
          ) : (
            <p className="mt-1.5 text-xs text-slate-400">
              {t('live.duration_total')}: <span className="num">{durationLabel(restTimer.total)}</span>
            </p>
          )}
        </div>
        <Button
          onClick={stopRestTimer}
          icon={<AppIcon name="skipNext" size={16} className="h-4 w-4" />}
          aria-label={t('live.skip')}
        >
          {t('live.skip')}
        </Button>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <Button size="sm" variant="secondary" onClick={() => adjustRestTimer(-15)}>
          {t('live.subtractTime')}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => adjustRestTimer(15)}>
          {t('live.addTime')}
        </Button>
        <Button size="sm" variant="secondary" onClick={resetRestTimer}>
          {t('live.reset')}
        </Button>
      </div>
    </div>
  );
}

// ── Large tap-target numeric stepper ────────────────────────────────────────

function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  placeholder,
  decimals = 0,
  inputMode = 'decimal',
  unit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step?: number;
  min?: number;
  placeholder?: string;
  decimals?: number;
  inputMode?: 'numeric' | 'decimal';
  unit?: string;
}) {
  const bump = (direction: 1 | -1) => {
    const current = value.trim() === '' ? 0 : Number(value);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(min, base + direction * step);
    onChange(String(Number(next.toFixed(decimals))));
  };

  return (
    <div className="min-w-0 flex-1">
      <label className="mb-1 block text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
        {unit ? <span className="ml-0.5 text-slate-600">({unit})</span> : null}
      </label>
      <div className="flex items-stretch gap-1.5">
        <button
          type="button"
          onClick={() => bump(-1)}
          aria-label={`${label} −`}
          className="grid h-12 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition-colors hover:border-white/20 hover:text-white active:scale-95"
        >
          <AppIcon name="minus" size={18} className="h-[18px] w-[18px]" />
        </button>
        <Input
          type="number"
          inputMode={inputMode}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={label}
          className="h-12 min-w-0 flex-1 px-1 text-center num text-2xl"
        />
        <button
          type="button"
          onClick={() => bump(1)}
          aria-label={`${label} +`}
          className="grid h-12 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 transition-colors hover:border-white/20 hover:text-white active:scale-95"
        >
          <AppIcon name="addPlain" size={18} className="h-[18px] w-[18px]" />
        </button>
      </div>
    </div>
  );
}

function ExerciseCard({ sessionExercise }: { sessionExercise: SessionExercise }) {
  const t = useT();
  const addSet = useAddSet();
  const deleteSet = useDeleteSet();
  const startRestTimer = useLiveWorkoutStore((s) => s.startRestTimer);
  const [reps, setReps] = useState('');
  const [load, setLoad] = useState('');
  const [duration, setDuration] = useState('');

  const isCardio = sessionExercise.exercise.category === 'cardio';
  const isMobility = sessionExercise.exercise.category === 'mobility';
  const sets = sessionExercise.sets;
  const lastSet = sets[sets.length - 1];

  const handleAddSet = async () => {
    const body: Record<string, unknown> = {
      setNumber: sets.length + 1,
      completed: true,
    };
    if (isCardio || isMobility) {
      body.durationSeconds = Number(duration) * 60 || 0;
      if (isCardio) body.distanceMeters = Number(load) * 1000 || 0;
    } else {
      body.reps = Number(reps) || 0;
      body.loadKg = Number(load) || 0;
    }

    try {
      await addSet.mutateAsync({ sessionExerciseId: sessionExercise.id, ...body });
      if (!isCardio) startRestTimer(90);
      setReps('');
      setLoad('');
      setDuration('');
    } catch {
      // Keep the typed values so the user can retry; the mutation error is
      // surfaced through `addSet.isError` below.
    }
  };

  const targetLabel = sessionExercise.targetSets
    ? `${sessionExercise.targetSets}×${sessionExercise.targetReps ?? '?'}`
    : null;

  return (
    <Card>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">{sessionExercise.exercise.name}</p>
          <p className="text-[11px] capitalize text-slate-500">
            {sessionExercise.exercise.muscleGroup ?? sessionExercise.exercise.category}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {targetLabel && (
            <Badge tone="brand">
              <ChipIcon name="target" />
              <span className="num">{targetLabel}</span>
            </Badge>
          )}
          <Badge>
            <span className="num">{sets.length}</span> {t('common.sets')}
          </Badge>
        </div>
      </div>

      {/* Completed sets */}
      {sets.length > 0 && (
        <div className="mb-3 space-y-1.5">
          {sets.map((set) => (
            <div
              key={set.id}
              data-testid="workout-set"
              className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-brand-400/[0.05] px-2.5 py-2"
            >
              <span className="shrink-0 text-[11px] font-semibold text-brand-300">
                {t('live.set')} <span className="num">{set.setNumber}</span>
              </span>
              <span className="num flex-1 text-xs text-slate-300">
                {isCardio || isMobility
                  ? `${Math.round((set.durationSeconds ?? 0) / 60)} ${t('common.minutes')}${
                      set.distanceMeters ? ` · ${(set.distanceMeters / 1000).toFixed(2)} km` : ''
                    }`
                  : `${set.reps ?? 0} ${t('common.reps')} × ${set.loadKg ?? 0} ${t('common.kg')}`}
              </span>
              <button
                onClick={() => deleteSet.mutate(set.id)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-danger-500/10 hover:text-danger-400"
                aria-label={t('common.delete')}
              >
                <AppIcon name="delete" size={15} className="h-[15px] w-[15px]" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Input row — large, thumb-friendly controls */}
      <div className="flex items-end gap-2.5">
        {isCardio || isMobility ? (
          <>
            <Stepper
              label={t('live.duration')}
              unit={t('common.minutes')}
              value={duration}
              onChange={setDuration}
              step={1}
              inputMode="numeric"
              placeholder={lastSet?.durationSeconds ? String(Math.round(lastSet.durationSeconds / 60)) : '0'}
            />
            {isCardio && (
              <Stepper
                label={t('live.distance')}
                unit="km"
                value={load}
                onChange={setLoad}
                step={0.5}
                decimals={1}
                placeholder="0"
              />
            )}
          </>
        ) : (
          <>
            <Stepper
              label={t('live.reps')}
              value={reps}
              onChange={setReps}
              step={1}
              inputMode="numeric"
              placeholder={lastSet?.reps ? String(lastSet.reps) : '0'}
            />
            <Stepper
              label={t('live.weight')}
              unit={t('common.kg')}
              value={load}
              onChange={setLoad}
              step={2.5}
              decimals={1}
              placeholder={lastSet?.loadKg ? String(lastSet.loadKg) : '0'}
            />
          </>
        )}
      </div>

      {lastSet && (
        <p className="mt-2 text-[10px] text-slate-500">
          {t('live.lastPerformance')}:{' '}
          <span className="num text-slate-400">
            {isCardio || isMobility
              ? `${Math.round((lastSet.durationSeconds ?? 0) / 60)} ${t('common.minutes')}`
              : `${lastSet.reps ?? 0} ${t('common.reps')} × ${lastSet.loadKg ?? 0} ${t('common.kg')}`}
          </span>
        </p>
      )}

      <Button
        onClick={handleAddSet}
        loading={addSet.isPending}
        size="lg"
        className="mt-3 w-full"
        aria-label={t('live.addSet')}
        icon={<AppIcon name="addPlain" size={18} className="h-[18px] w-[18px]" />}
      >
        {t('live.addSet')}
      </Button>

      {addSet.isError && (
        <p className="mt-2 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">
          {(addSet.error as Error)?.message ?? t('error.generic')}
        </p>
      )}
      {deleteSet.isError && (
        <p className="mt-2 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">
          {(deleteSet.error as Error)?.message ?? t('error.generic')}
        </p>
      )}
    </Card>
  );
}

function AddExerciseModal({ open, onClose, sessionId }: { open: boolean; onClose: () => void; sessionId: string }) {
  const t = useT();
  const [search, setSearch] = useState('');
  const { data: exercises } = useExercises(search ? { q: search } : undefined);
  const addExercise = useAddSessionExercise();

  const handleAdd = async (exerciseId: string) => {
    try {
      await addExercise.mutateAsync({ sessionId, exerciseId });
      onClose();
    } catch {
      // Modal stays open; the error surfaces through `addExercise.isError`.
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('live.addExercise')} size="lg">
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('common.search')} />
      {addExercise.isError && (
        <p className="mt-2 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">
          {(addExercise.error as Error)?.message ?? t('error.generic')}
        </p>
      )}
      <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
        {(exercises ?? []).map((ex) => (
          <button
            key={ex.id}
            onClick={() => handleAdd(ex.id)}
            className="flex w-full items-center justify-between rounded-lg border border-white/[0.06] px-3 py-2 text-left transition-colors hover:border-white/20"
          >
            <div>
              <p className="text-sm font-medium text-slate-200">{ex.name}</p>
              <p className="text-[10px] capitalize text-slate-500">
                {ex.category} · {ex.muscleGroup ?? '-'}
              </p>
            </div>
            <AppIcon name="addPlain" size={16} className="h-4 w-4 text-slate-600" />
          </button>
        ))}
      </div>
    </Modal>
  );
}

function WorkoutSummary({
  summary,
  onDone,
}: {
  summary: {
    durationMinutes: number;
    totalVolume: number;
    totalSets: number;
    exerciseCount: number;
    newRecords: Array<{ exercise: string; label: string; value: number }>;
    summary: Array<{ exercise: string; sets: number; topSet: { reps: number | null; loadKg: number | null } | null }>;
  };
  onDone: () => void;
}) {
  const t = useT();

  return (
    <div className="mx-auto max-w-md animate-pop-in py-8">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-accent-500 shadow-glow">
          <AppIcon name="check" size={32} className="h-8 w-8 text-surface-950" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">{t('live.summary')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('live.finished')}</p>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <Card className="text-center">
          <AppIcon name="clock" size={16} className="mx-auto mb-1 h-4 w-4 text-brand-400" />
          <p className="num font-display text-xl font-bold text-white">{summary.durationMinutes}′</p>
          <p className="text-[10px] text-slate-500">{t('live.duration_total')}</p>
        </Card>
        <Card className="text-center">
          <AppIcon name="trophy" size={16} className="mx-auto mb-1 h-4 w-4 text-accent-400" />
          <p className="num font-display text-xl font-bold text-white">{summary.totalSets}</p>
          <p className="text-[10px] text-slate-500">{t('live.totalSets')}</p>
        </Card>
        <Card className="text-center">
          <AppIcon name="workout" size={16} className="mx-auto mb-1 h-4 w-4 text-slate-400" />
          <p className="num font-display text-xl font-bold text-white">{(summary.totalVolume / 1000).toFixed(1)}k</p>
          <p className="text-[10px] text-slate-500">kg volume</p>
        </Card>
      </div>

      {summary.newRecords.length > 0 && (
        <Card className="mt-3 border-amber-400/25 bg-amber-500/[0.07]">
          <div className="mb-2 flex items-center gap-2">
            <AppIcon name="trophy" size={16} className="h-4 w-4 text-amber-300" />
            <p className="text-sm font-semibold text-amber-200">{t('live.newPR')}</p>
          </div>
          <div className="space-y-1">
            {summary.newRecords.map((r, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{r.exercise}</span>
                <span className="num font-medium text-amber-300">
                  {r.label}: {r.value}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="mt-3">
        <p className="mb-2 text-sm font-semibold text-white">{t('live.exercises')}</p>
        <div className="space-y-1.5">
          {summary.summary.map((s, i) => (
            <div key={i} className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{s.exercise}</span>
              <span className="num text-slate-500">
                {s.sets} {t('common.sets')}
                {s.topSet?.loadKg ? ` · top ${s.topSet.loadKg}${t('common.kg')}×${s.topSet.reps}` : ''}
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Button className="mt-5 w-full" onClick={onDone}>
        {t('common.done')}
      </Button>
    </div>
  );
}
