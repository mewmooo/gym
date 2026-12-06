import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, SectionHeader, SkeletonCard } from '@/components/ui';
import {
  useApproveProgram,
  useCurrentFocus,
  useExercises,
  useGenerateProgram,
  usePersonalRecords,
  usePrograms,
  useStartSession,
  useTodayWorkout,
  useWorkoutHistory,
} from '@/hooks/queries';
import { useT, useLocale } from '@/store/ui';
import { cn, formatDate, relativeDay, WEEKDAYS } from '@/lib/utils';

type Tab = 'program' | 'history' | 'records';

const TABS: Array<{ value: Tab; labelKey: 'workout.program' | 'workout.history' | 'workout.personalRecords'; icon: 'workout' | 'history' | 'trophy' }> = [
  { value: 'program', labelKey: 'workout.program', icon: 'workout' },
  { value: 'history', labelKey: 'workout.history', icon: 'history' },
  { value: 'records', labelKey: 'workout.personalRecords', icon: 'trophy' },
];

export function WorkoutPage() {
  const t = useT();
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>('program');

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <header className="pt-1">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-brand-400">
          <AppIcon name="bolt" size={12} className="h-3 w-3" />
          {locale === 'id' ? 'Pusat Latihan' : 'Training Hub'}
        </div>
        <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-white">{t('workout.title')}</h1>
        <p className="mt-0.5 text-xs text-slate-400">
          {locale === 'id' ? 'Jadwal, program, dan sesi latihan Anda dalam satu tempat' : 'Your schedule, program, and sessions in one place'}
        </p>
      </header>

      {/* Segmented tabs */}
      <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-surface-900/60 p-1">
        {TABS.map(({ value, labelKey, icon }) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            aria-pressed={tab === value}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
              tab === value ? 'bg-brand-500/15 text-brand-300' : 'text-slate-500 hover:text-slate-300',
            )}
          >
            <AppIcon name={icon} size={14} className="h-3.5 w-3.5" />
            <span className="truncate">{t(labelKey)}</span>
          </button>
        ))}
      </div>

      {tab === 'program' && <ProgramTab />}
      {tab === 'history' && <HistoryTab />}
      {tab === 'records' && <RecordsTab />}
    </div>
  );
}

function ProgramTab() {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const navigate = useNavigate();
  const { data: programs, isLoading } = usePrograms();
  const { data: today } = useTodayWorkout();
  const { data: focus } = useCurrentFocus();
  const generate = useGenerateProgram();
  const approve = useApproveProgram();
  const startSession = useStartSession();
  const [freeWorkoutOpen, setFreeWorkoutOpen] = useState(false);
  const [aiInstruction, setAiInstruction] = useState('');

  const activeProgram = programs?.find((p) => p.status === 'active');
  const draftProgram = programs?.find((p) => p.status === 'draft');

  const handleGenerate = async () => {
    try {
      const result = await generate.mutateAsync(aiInstruction || undefined);
      if (result.program) setAiInstruction('');
    } catch {
      // `generate.isError` already renders the message below.
    }
  };

  const handleStart = async (dayId?: string) => {
    try {
      const session = await startSession.mutateAsync(dayId ? { workoutDayId: dayId } : { isFreeWorkout: true });
      navigate(`/workout/session/${session.id}`);
    } catch {
      // Nothing to do: `startSession.isError` drives the button state.
    }
  };

  if (isLoading) return <SkeletonCard lines={4} />;

  const todayDay = today?.today ?? null;

  return (
    <div className="space-y-4">
      {/* ── Today / continue hero ── */}
      {today?.inProgress ? (
        <Card glow="brand" accent className="border-brand-400/25">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-400/15">
                <AppIcon name="play" size={20} className="h-5 w-5 text-brand-300" />
              </div>
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-brand-400">
                  <span className="glow-dot animate-pulse" />
                  {t('dashboard.continueWorkout')}
                </span>
                <p className="mt-0.5 truncate font-display text-base font-bold text-white">{today.inProgress.name}</p>
                <p className="text-xs text-slate-400">
                  {today.inProgress.exercises.length} {t('live.exercises')}
                </p>
              </div>
            </div>
            <Button onClick={() => navigate(`/workout/session/${today.inProgress!.id}`)} icon={<AppIcon name="play" size={16} className="h-4 w-4" />}>
              {t('common.next')}
            </Button>
          </div>
        </Card>
      ) : today?.program && todayDay && !todayDay.isRestDay ? (
        <Card glow="brand" accent className="border-brand-400/25">
          <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-brand-400/[0.09] blur-3xl" />
          <div className="relative">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-brand-400">
              <AppIcon name="workout" size={14} className="h-3.5 w-3.5" />
              {t('dashboard.todayWorkout')}
            </div>
            <h2 className="font-display text-xl font-bold leading-tight text-white">{todayDay.label}</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {todayDay.exercises.length} {t('live.exercises')} · {today.program.name}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {todayDay.exercises.slice(0, 3).map((ex) => (
                <span key={ex.id} className="chip border-white/[0.08] bg-white/[0.03] text-[10px]">
                  {ex.exercise.name}
                </span>
              ))}
              {todayDay.exercises.length > 3 && (
                <span className="chip border-white/[0.08] bg-white/[0.03] text-[10px]">+{todayDay.exercises.length - 3}</span>
              )}
            </div>
            <div className="mt-4 flex gap-2">
              <Button className="flex-1" onClick={() => handleStart(todayDay.id)} loading={startSession.isPending} icon={<AppIcon name="play" size={16} className="h-4 w-4" />}>
                {t('dashboard.startWorkout')}
              </Button>
              <Button variant="secondary" onClick={() => navigate(`/workout/program/${today.program!.id}`)}>
                {t('dashboard.viewProgram')}
              </Button>
            </div>
          </div>
        </Card>
      ) : today?.program ? (
        <Card>
          <EmptyState
            compact
            icon={<AppIcon name={todayDay?.isRestDay ? 'moon' : 'workout'} size={20} className="h-5 w-5" />}
            title={todayDay?.isRestDay ? t('dashboard.restDay') : t('dashboard.noWorkout')}
            description={
              todayDay?.isRestDay
                ? t('workout.restDayNote')
                : isId
                  ? 'Mulai free workout atau lihat program mingguan Anda.'
                  : 'Start a free workout or review your weekly program.'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => setFreeWorkoutOpen(true)}>
                {t('workout.freeWorkout')}
              </Button>
            }
          />
        </Card>
      ) : null}

      {/* Focus indicator */}
      {focus?.current && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-surface-900/50 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <AppIcon name="bolt" size={14} className="h-3.5 w-3.5 shrink-0 text-accent-400" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wide text-slate-500">{t('profile.focus')}</p>
              <p className="truncate text-xs font-semibold text-slate-200">{focus.current.name}</p>
            </div>
          </div>
          <button onClick={() => navigate('/profile')} className="shrink-0 text-[11px] font-medium text-brand-400 hover:text-brand-300">
            {t('workout.changeFocus')}
          </button>
        </div>
      )}

      {/* Draft program awaiting approval */}
      {draftProgram && (
        <Card glow="amber" accent className="border-amber-400/25">
          <div className="mb-2 flex items-center gap-2">
            <AppIcon name="ai" size={16} className="h-4 w-4 text-amber-300" />
            <Badge tone="warn">{t('workout.programDraft')}</Badge>
          </div>
          <p className="font-display text-base font-bold text-white">{draftProgram.name}</p>
          {draftProgram.goalSummary && <p className="mt-1 text-xs leading-relaxed text-slate-400">{draftProgram.goalSummary}</p>}
          {draftProgram.aiMeta?.reasoning && draftProgram.aiMeta.reasoning.length > 0 && (
            <ul className="mt-2 space-y-1">
              {draftProgram.aiMeta.reasoning.slice(0, 3).map((r, i) => (
                <li key={i} className="flex gap-1.5 text-[11px] leading-relaxed text-slate-400">
                  <span className="text-amber-400">•</span>
                  {r}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex gap-2">
            <Button size="sm" className="flex-1" onClick={() => approve.mutate(draftProgram.id)} loading={approve.isPending}>
              {t('workout.approveProgram')}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate(`/workout/program/${draftProgram.id}`)}>
              {t('dashboard.viewProgram')}
            </Button>
          </div>
        </Card>
      )}

      {/* Active program weekly schedule */}
      {activeProgram ? (
        <Card>
          <SectionHeader
            title={t('workout.weeklySchedule')}
            icon={<AppIcon name="calendar" size={16} className="h-4 w-4 text-brand-400" />}
            action={
              <button
                onClick={() => navigate(`/workout/program/${activeProgram.id}`)}
                className="text-[11px] font-medium text-brand-400 hover:text-brand-300"
              >
                {t('workout.detail')}
              </button>
            }
          />
          <p className="-mt-1 mb-3 truncate text-xs text-slate-500">{activeProgram.name}</p>
          <div className="space-y-2">
            {activeProgram.days.map((day) => {
              const isToday = day.weekday === new Date().getDay();
              return (
                <div
                  key={day.id}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-colors',
                    isToday ? 'border-brand-400/30 bg-brand-400/[0.07]' : 'border-white/[0.06] bg-white/[0.015]',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className={cn('truncate text-sm font-medium', isToday ? 'text-brand-200' : 'text-slate-200')}>{day.label}</p>
                      {day.weekday !== null && (
                        <span className="shrink-0 text-[10px] text-slate-500">{WEEKDAYS[locale][day.weekday]}</span>
                      )}
                      {isToday && <Badge tone="brand">{t('common.today')}</Badge>}
                    </div>
                    {!day.isRestDay && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {day.exercises.map((e) => e.exercise.name).join(' · ')}
                      </p>
                    )}
                  </div>
                  {day.isRestDay ? (
                    <AppIcon name="moon" size={16} className="h-4 w-4 shrink-0 text-slate-600" />
                  ) : (
                    <Button
                      size="sm"
                      variant={isToday ? 'primary' : 'secondary'}
                      onClick={() => handleStart(day.id)}
                      loading={startSession.isPending}
                      aria-label={`${t('workout.startSession')} ${day.label}`}
                    >
                      <AppIcon name="play" size={12} className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        !draftProgram &&
        !today?.program && (
          <EmptyState
            icon={<AppIcon name="workout" size={32} className="h-8 w-8" />}
            title={t('workout.noProgram')}
            description={t('workout.noProgramDesc')}
          />
        )
      )}

      {/* Generate with AI */}
      <Card glow="accent" accent>
        <SectionHeader
          title={t('workout.generateProgram')}
          icon={<AppIcon name="ai" size={16} className="h-4 w-4 text-accent-400" />}
          action={<span className="glow-dot bg-accent-400" />}
        />
        <p className="mb-3 text-xs leading-relaxed text-slate-400">{t('workout.aiDesc')}</p>
        <Field label={`${t('workout.additionalInstruction')} (${t('common.optional')})`}>
          <Input
            value={aiInstruction}
            onChange={(e) => setAiInstruction(e.target.value)}
            placeholder={t('workout.generatePlaceholder')}
          />
        </Field>
        <Button className="mt-3 w-full" onClick={handleGenerate} loading={generate.isPending} icon={<AppIcon name="ai" size={16} className="h-4 w-4" />}>
          {generate.isPending ? t('workout.generating') : t('workout.generateProgram')}
        </Button>
        {generate.isError && (
          <p className="mt-2 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">{(generate.error as Error).message}</p>
        )}
      </Card>

      <Button variant="secondary" className="w-full" onClick={() => setFreeWorkoutOpen(true)} icon={<AppIcon name="addPlain" size={16} className="h-4 w-4" />}>
        {t('workout.freeWorkout')}
      </Button>

      <FreeWorkoutModal open={freeWorkoutOpen} onClose={() => setFreeWorkoutOpen(false)} />
    </div>
  );
}

function FreeWorkoutModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const startSession = useStartSession();
  const [name, setName] = useState('Free Workout');
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [startError, setStartError] = useState<string | null>(null);
  const { data: exercises } = useExercises(search ? { q: search } : undefined);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const start = async () => {
    setStartError(null);
    try {
      const session = await startSession.mutateAsync({
        name,
        isFreeWorkout: true,
        exercises: selected.map((exerciseId) => ({ exerciseId })),
      });
      onClose();
      navigate(`/workout/session/${session.id}`);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : t('error.generic'));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('workout.freeWorkout')}
      size="lg"
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button className="flex-1" onClick={start} loading={startSession.isPending} disabled={selected.length === 0}>
            {t('workout.startSession')} ({selected.length})
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label={t('workout.sessionName')}>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t('workout.searchExercise')}>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Bench press, squat..." />
        </Field>
        {startError && <p className="rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">{startError}</p>}
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {(exercises ?? []).map((ex) => {
            const active = selected.includes(ex.id);
            return (
              <button
                key={ex.id}
                onClick={() => toggle(ex.id)}
                aria-pressed={active}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                  active ? 'border-brand-400/40 bg-brand-400/10' : 'border-white/[0.06] hover:border-white/15',
                )}
              >
                <div>
                  <p className={cn('font-medium', active ? 'text-brand-200' : 'text-slate-200')}>{ex.name}</p>
                  <p className="text-[10px] capitalize text-slate-500">
                    {ex.category} · {ex.muscleGroup ?? '-'} · {ex.equipment ?? '-'}
                  </p>
                </div>
                {active && <AppIcon name="check" size={16} className="h-4 w-4 text-brand-400" />}
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

function HistoryTab() {
  const t = useT();
  const locale = useLocale();
  const dateLocale = locale === 'id' ? 'id-ID' : 'en-US';
  const navigate = useNavigate();
  const { data, isLoading } = useWorkoutHistory();

  if (isLoading) return <SkeletonCard lines={4} />;

  if (!data || data.items.length === 0) {
    return <EmptyState icon={<AppIcon name="history" size={32} className="h-8 w-8" />} title={t('progress.noData')} description={t('progress.noDataDesc')} />;
  }

  return (
    <div className="space-y-2.5">
      {data.items.map((session) => (
        <Card
          key={session.id}
          hover
          onClick={() => navigate(`/workout/history/${session.id}`)}
          className="flex items-center gap-3"
        >
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/[0.06] bg-white/[0.03]">
            <AppIcon name="workout" size={20} className="h-5 w-5 text-slate-500" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold text-white">{session.name}</p>
              {session.isFreeWorkout && <Badge>Free</Badge>}
              {session.status === 'ABANDONED' && <Badge tone="danger">{t('workout.abandoned')}</Badge>}
            </div>
            <p className="truncate text-[11px] text-slate-500">
              {relativeDay(session.startedAt, dateLocale)} · {session.exerciseCount} {t('live.exercises')} · {session.totalSets}{' '}
              {t('common.sets')}
              {session.durationMinutes ? ` · ${session.durationMinutes}′` : ''}
            </p>
            {session.totalVolume > 0 && (
              <p className="mt-0.5 text-[11px] text-slate-600">
                Volume <span className="num">{session.totalVolume.toLocaleString('id-ID')}</span> kg
              </p>
            )}
          </div>
          <AppIcon name="forward" size={16} className="h-4 w-4 shrink-0 text-slate-700" />
        </Card>
      ))}
    </div>
  );
}

function RecordsTab() {
  const t = useT();
  const locale = useLocale();
  const dateLocale = locale === 'id' ? 'id-ID' : 'en-US';
  const { data: prs, isLoading } = usePersonalRecords();

  if (isLoading) return <SkeletonCard lines={4} />;

  if (!prs || prs.length === 0) {
    return (
      <EmptyState
        icon={<AppIcon name="trophy" size={32} className="h-8 w-8" />}
        title={t('progress.noData')}
        description={t('workout.noPrDesc')}
      />
    );
  }

  const grouped = prs.reduce<Record<string, typeof prs>>((acc, pr) => {
    acc[pr.exercise] = acc[pr.exercise] ?? [];
    acc[pr.exercise].push(pr);
    return acc;
  }, {});

  return (
    <div className="space-y-2.5">
      {Object.entries(grouped).map(([exercise, records]) => (
        <Card key={exercise}>
          <div className="mb-2 flex items-center gap-2">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-amber-400/20 bg-amber-400/10">
              <AppIcon name="trophy" size={15} className="h-3.5 w-3.5 text-amber-300" />
            </div>
            <p className="truncate text-sm font-semibold text-white">{exercise}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {records.map((pr) => (
              <div key={pr.id} className="rounded-xl bg-white/[0.03] px-2.5 py-2">
                <p className="text-[10px] uppercase tracking-wide text-slate-500">{pr.label}</p>
                <p className="num font-display text-base font-bold text-brand-300">
                  {pr.value}
                  {pr.recordType === 'max_load' || pr.recordType === 'max_volume' ? ' kg' : ''}
                </p>
                <p className="text-[10px] text-slate-600">{formatDate(pr.achievedAt, dateLocale)}</p>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
