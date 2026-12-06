import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, EmptyState, Modal, SectionHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useLocale, useT } from '@/store/ui';
import { cn, formatDate, formatTime } from '@/lib/utils';
import type { WorkoutSession, WorkoutSet } from '@/types';

interface ChangeLogs {
  workoutLogs: Array<{ id: string; changedBy: string; changeData: Record<string, unknown>; createdAt: string }>;
  dataLogs: Array<{ id: string; action: string; before: unknown; after: unknown; createdAt: string }>;
}

/** Heaviest completed set within an exercise, used as the session highlight. */
function bestSet(sets: WorkoutSet[]): WorkoutSet | null {
  const scored = sets.filter((s) => s.completed);
  if (scored.length === 0) return null;
  return scored.reduce((best, s) => {
    const score = (v: WorkoutSet) => (v.loadKg ?? 0) * (v.reps ?? 0) || v.durationSeconds || 0;
    return score(s) > score(best) ? s : best;
  });
}

function setSummary(set: WorkoutSet, minutesLabel: string) {
  if (set.durationSeconds) {
    return `${Math.round(set.durationSeconds / 60)} ${minutesLabel}${set.distanceMeters ? ` · ${(set.distanceMeters / 1000).toFixed(2)} km` : ''}`;
  }
  return `${set.reps ?? 0} reps × ${set.loadKg ?? 0} kg`;
}

export function SessionDetailPage() {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const dateLocale = locale === 'id' ? 'id-ID' : 'en-US';
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: session, isLoading } = useQuery({
    queryKey: ['session-detail', id],
    queryFn: () => api.get<WorkoutSession>(`/workouts/sessions/${id}`),
    enabled: Boolean(id),
  });

  const { data: logs } = useQuery({
    queryKey: ['session-logs', id],
    queryFn: () => api.get<ChangeLogs>(`/workouts/sessions/${id}/change-logs`),
    enabled: Boolean(id),
  });

  const handleDelete = async () => {
    if (!id) return;
    await api.delete(`/workouts/sessions/${id}`);
    qc.invalidateQueries({ queryKey: ['history'] });
    qc.invalidateQueries({ queryKey: ['prs'] });
    qc.invalidateQueries({ queryKey: ['analytics'] });
    navigate('/workout', { replace: true });
  };

  if (isLoading) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  }

  if (!session) {
    return <EmptyState icon={<AppIcon name="history" size={32} className="h-8 w-8" />} title={t('progress.noData')} />;
  }

  const totalSets = session.exercises.reduce((sum, e) => sum + e.sets.length, 0);
  const completedSets = session.exercises.reduce((sum, e) => sum + e.sets.filter((s) => s.completed).length, 0);
  const totalVolume = Math.round(
    session.exercises.reduce(
      (sum, e) => sum + e.sets.reduce((v, s) => v + (s.loadKg ?? 0) * (s.reps ?? 0), 0),
      0,
    ),
  );
  const duration = session.finishedAt
    ? Math.max(1, Math.round((new Date(session.finishedAt).getTime() - new Date(session.startedAt).getTime()) / 60000))
    : null;

  const stats = [
    { icon: 'clock' as const, tone: 'text-brand-400', value: duration ?? '—', unit: '′', label: t('live.duration_total') },
    { icon: 'workout' as const, tone: 'text-accent-400', value: totalSets, unit: '', label: t('live.totalSets') },
    { icon: 'trophy' as const, tone: 'text-amber-400', value: (totalVolume / 1000).toFixed(1), unit: 'k', label: `${t('common.kg')} volume` },
    { icon: 'check' as const, tone: 'text-success-400', value: completedSets, unit: '', label: t('workout.completed') },
  ];

  return (
    <div className="space-y-4 animate-fade-in pb-6">
      {/* Header */}
      <header className="flex items-start gap-3 pt-1">
        <button onClick={() => navigate('/workout')} className="btn-ghost -ml-2 min-h-[44px] p-2" aria-label={t('common.back')}>
          <AppIcon name="back" size={20} className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-bold tracking-tight text-white">{session.name}</h1>
          <p className="text-[11px] text-slate-500">
            {formatDate(session.startedAt, dateLocale)} · {formatTime(session.startedAt, dateLocale)}
          </p>
        </div>
        {session.status === 'ABANDONED' ? (
          <Badge tone="danger">
            <AppIcon name="close" size={12} className="h-3 w-3" />
            {t('workout.abandoned')}
          </Badge>
        ) : session.isFreeWorkout ? (
          <Badge>
            <AppIcon name="bolt" size={12} className="h-3 w-3" />
            Free
          </Badge>
        ) : (
          <Badge tone="brand">
            <AppIcon name="check" size={12} className="h-3 w-3" />
            {t('workout.completed')}
          </Badge>
        )}
      </header>

      {/* Summary stat row */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="text-center">
            <AppIcon name={stat.icon} size={16} className={cn('mx-auto mb-1 h-4 w-4', stat.tone)} />
            <p className="num font-display text-xl font-bold leading-none text-white">
              {stat.value}
              {stat.unit && <span className="ml-0.5 text-xs font-normal text-slate-500">{stat.unit}</span>}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">{stat.label}</p>
          </Card>
        ))}
      </div>

      {/* Exercises */}
      <div className="space-y-2.5">
        {session.exercises.map((se, index) => {
          const highlight = bestSet(se.sets);
          return (
            <Card key={se.id}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/[0.05] font-display text-xs font-bold text-slate-400">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{se.exercise.name}</p>
                    <p className="text-[10px] capitalize text-slate-500">{se.exercise.muscleGroup ?? se.exercise.category}</p>
                  </div>
                </div>
                {highlight && (
                  <span className="shrink-0 rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                    <AppIcon name="trophy" size={11} className="mr-1 inline h-2.5 w-2.5" />
                    {isId ? 'Set terbaik' : 'Best'}: {highlight.reps ?? 0}×{highlight.loadKg ?? 0}kg
                  </span>
                )}
              </div>

              <div className="space-y-1">
                {se.sets.map((set) => (
                  <div key={set.id} className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-2 text-xs">
                    <span className="num w-12 shrink-0 text-slate-500">Set {set.setNumber}</span>
                    <span className="num flex-1 text-slate-300">{setSummary(set, t('common.minutes'))}</span>
                    {set.rpe && <span className="shrink-0 text-[10px] text-slate-600">RPE {set.rpe}</span>}
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-medium',
                        set.completed ? 'bg-brand-400/15 text-brand-400' : 'bg-white/[0.05] text-slate-600',
                      )}
                    >
                      {set.completed ? '✓' : '—'}
                    </span>
                  </div>
                ))}
                {se.sets.length === 0 && <p className="text-[11px] text-slate-600">{t('workout.noSets')}</p>}
              </div>
            </Card>
          );
        })}
      </div>

      {session.notes && (
        <Card>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{t('common.notes')}</p>
          <p className="text-sm leading-relaxed text-slate-300">{session.notes}</p>
        </Card>
      )}

      {logs && (logs.workoutLogs.length > 0 || logs.dataLogs.length > 0) && (
        <Card>
          <SectionHeader title={t('workout.changeHistory')} icon={<AppIcon name="history" size={16} className="h-4 w-4 text-slate-400" />} />
          <div className="space-y-1.5">
            {[...logs.workoutLogs, ...logs.dataLogs.map((d) => ({ ...d, changeData: { action: d.action } }))]
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .slice(0, 10)
              .map((log) => (
                <div key={log.id} className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{String(log.changeData?.action ?? 'update')}</span>
                  <span className="text-slate-600">{formatDate(log.createdAt, dateLocale)}</span>
                </div>
              ))}
          </div>
        </Card>
      )}

      <Button
        variant="ghost"
        className="w-full text-danger-400 hover:bg-danger-500/10"
        onClick={() => setDeleteOpen(true)}
        icon={<AppIcon name="delete" size={16} className="h-4 w-4" />}
      >
        {t('common.delete')}
      </Button>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={t('workout.deleteSessionTitle')}
        size="sm"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setDeleteOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" className="flex-1" onClick={handleDelete}>
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-400">{t('workout.deleteSessionDesc')}</p>
      </Modal>
    </div>
  );
}
