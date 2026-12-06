import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, Field, Modal, Select, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useLocale, useT } from '@/store/ui';
import { cn, WEEKDAYS } from '@/lib/utils';
import type { WorkoutProgram } from '@/types';

export function ProgramDetailPage() {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const [scheduleOpen, setScheduleOpen] = useState<string | null>(null);
  const [weekday, setWeekday] = useState<string>('');

  const { data: program, isLoading } = useQuery({
    queryKey: ['program', id],
    queryFn: () => api.get<WorkoutProgram>(`/workouts/programs/${id}`),
    enabled: Boolean(id),
  });

  const updateDay = async (dayId: string, newWeekday: number | null) => {
    await api.patch(`/workouts/programs/${id}/days/${dayId}`, { weekday: newWeekday });
    qc.invalidateQueries({ queryKey: ['program', id] });
    qc.invalidateQueries({ queryKey: ['programs'] });
    qc.invalidateQueries({ queryKey: ['today'] });
    setScheduleOpen(null);
  };

  const approve = async () => {
    await api.post(`/workouts/programs/${id}/approve`);
    qc.invalidateQueries({ queryKey: ['programs'] });
    qc.invalidateQueries({ queryKey: ['today'] });
    navigate('/workout');
  };

  const startDay = async (workoutDayId: string) => {
    const session = await api.post<{ id: string }>('/workouts/sessions', { workoutDayId });
    navigate(`/workout/session/${session.id}`);
  };

  if (isLoading) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  }

  if (!program) return null;

  const trainingDays = program.days.filter((d) => !d.isRestDay).length;

  return (
    <div className="space-y-4 animate-fade-in pb-6">
      {/* Header */}
      <header className="flex items-start gap-3 pt-1">
        <button onClick={() => navigate('/workout')} className="btn-ghost -ml-2 min-h-[44px] p-2" aria-label={t('common.back')}>
          <AppIcon name="back" size={20} className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-bold tracking-tight text-white">{program.name}</h1>
          <div className="mt-0.5 flex items-center gap-2">
            {program.focus && (
              <span className="flex items-center gap-1 text-[11px] text-slate-500">
                <AppIcon name="target" size={12} className="h-3 w-3 text-accent-400" />
                {program.focus.name}
              </span>
            )}
            <span className="text-[11px] text-slate-500">
              · {trainingDays} {isId ? 'hari latihan' : 'training days'}
            </span>
          </div>
        </div>
        <Badge tone={program.status === 'active' ? 'brand' : program.status === 'draft' ? 'warn' : 'neutral'}>
          {program.status === 'active' ? t('workout.programActive') : program.status === 'draft' ? t('workout.programDraft') : t('workout.archived')}
        </Badge>
      </header>

      {program.goalSummary && (
        <Card glow={program.status === 'draft' ? 'amber' : undefined} accent={program.status === 'draft'}>
          <div className="flex items-start gap-2.5">
            <AppIcon name="ai" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-relaxed text-slate-300">{program.goalSummary}</p>
              {program.aiMeta?.confidence && (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-accent-400/25 bg-accent-500/[0.08] px-2 py-0.5 text-[10px] text-accent-300">
                  <AppIcon name="ai" size={11} className="h-2.5 w-2.5" />
                  {isId ? 'Keyakinan AI' : 'AI confidence'}: {program.aiMeta.confidence}
                </span>
              )}
              {program.aiMeta?.reasoning && program.aiMeta.reasoning.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {program.aiMeta.reasoning.map((r, i) => (
                    <li key={i} className="flex gap-1.5 text-[11px] leading-relaxed text-slate-400">
                      <span className="text-accent-400">•</span>
                      {r}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>
      )}

      {program.status === 'draft' && (
        <Button className="w-full" size="lg" onClick={approve} icon={<AppIcon name="check" size={18} />}>
          {t('workout.approveProgram')}
        </Button>
      )}

      {/* Day cards */}
      <div className="space-y-2.5">
        {program.days.map((day, index) => (
          <Card key={day.id} className={cn(day.isRestDay && 'opacity-90')}>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03] font-display text-sm font-bold text-slate-300">
                  {day.dayNumber || index + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-white">{day.label}</p>
                    {day.isRestDay && <Badge>{t('workout.restDay')}</Badge>}
                  </div>
                  <button
                    onClick={() => {
                      setScheduleOpen(day.id);
                      setWeekday(day.weekday === null ? '' : String(day.weekday));
                    }}
                    className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-brand-400 transition-colors hover:text-brand-300"
                  >
                    <AppIcon name="calendar" size={11} className="h-2.5 w-2.5" />
                    {day.weekday !== null ? WEEKDAYS[locale][day.weekday] : t('workout.unscheduled')} · {t('workout.changeShort')}
                  </button>
                </div>
              </div>
              {!day.isRestDay && (
                <Button size="sm" variant="secondary" onClick={() => startDay(day.id)} aria-label={t('workout.startSession')}>
                  <AppIcon name="play" size={12} className="h-3 w-3" />
                  {t('common.next')}
                </Button>
              )}
            </div>

            {day.isRestDay ? (
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5">
                <AppIcon name="moon" size={14} className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                <p className="text-[11px] text-slate-500">{t('workout.restDayNote')}</p>
              </div>
            ) : (
              <div className="space-y-1">
                {day.exercises.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center gap-2.5 rounded-xl border border-white/[0.05] bg-white/[0.02] px-2.5 py-2"
                  >
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.03]">
                      <AppIcon name="workout" size={13} className="h-3.5 w-3.5 text-slate-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-200">{ex.exercise.name}</p>
                      <p className="text-[10px] capitalize text-slate-500">
                        {ex.exercise.muscleGroup ?? ex.exercise.category} · {ex.exercise.equipment ?? '-'}
                      </p>
                    </div>
                    <span className="num shrink-0 rounded-lg bg-brand-400/10 px-2 py-1 text-[11px] font-semibold text-brand-300">
                      {ex.targetSets}×{ex.targetReps}
                    </span>
                    <span className="num hidden shrink-0 text-[10px] text-slate-600 sm:block">{ex.restSeconds}s</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(scheduleOpen)}
        onClose={() => setScheduleOpen(null)}
        title={t('workout.scheduleTitle')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setScheduleOpen(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={() => scheduleOpen && updateDay(scheduleOpen, weekday === '' ? null : Number(weekday))}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <Field label={t('workout.weekday')}>
          <Select value={weekday} onChange={(e) => setWeekday(e.target.value)}>
            <option value="">{t('workout.unscheduled')}</option>
            {WEEKDAYS[locale].map((label, idx) => (
              <option key={idx} value={idx}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
      </Modal>
    </div>
  );
}
