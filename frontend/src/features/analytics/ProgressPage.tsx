import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppIcon, type IconName } from '@/components/ui/AppIcon';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, Card, EmptyState, Field, Input, LevelRing, Modal, ProgressBar, SectionHeader, Select, SkeletonCard, Stat } from '@/components/ui';
import { ProgressRing } from '@/components/ui/ProgressRing';
import {
  useAchievements,
  useCreateGoal,
  useCreateHabit,
  useDeleteGoal,
  useDeleteHabit,
  useGamification,
  useGoals,
  useHabits,
  useLogHabit,
  useNutritionAnalytics,
  useRecoveryAnalytics,
  useRecoveryScore,
  useSubmitCheckin,
  useUpdateGoalProgress,
  useWorkoutAnalytics,
} from '@/hooks/queries';
import { useLocale, useT } from '@/store/ui';
import { cn, DIFFICULTY_STYLES, formatNumber, READINESS_STYLES } from '@/lib/utils';

type Tab = 'overview' | 'workout' | 'nutrition' | 'recovery' | 'habits' | 'goals' | 'achievements';

const TABS: Array<{ value: Tab; labelKey: 'progress.overview' | 'progress.workout' | 'progress.nutrition' | 'progress.recovery' | 'progress.habits' | 'progress.goals' | 'progress.achievements'; icon: IconName }> = [
  { value: 'overview', labelKey: 'progress.overview', icon: 'progress' },
  { value: 'workout', labelKey: 'progress.workout', icon: 'workout' },
  { value: 'nutrition', labelKey: 'progress.nutrition', icon: 'forkKnife' },
  { value: 'recovery', labelKey: 'progress.recovery', icon: 'heartPulse' },
  { value: 'habits', labelKey: 'progress.habits', icon: 'fire' },
  { value: 'goals', labelKey: 'progress.goals', icon: 'target' },
  { value: 'achievements', labelKey: 'progress.achievements', icon: 'trophy' },
];

const CHART_TOOLTIP = {
  background: '#12141f',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 12,
  fontSize: 11,
} as const;

export function ProgressPage() {
  const t = useT();
  const locale = useLocale();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get('tab');
  const tab: Tab = (TABS.some((x) => x.value === rawTab) ? rawTab : 'overview') as Tab;
  const setTab = (value: Tab) => setParams(value === 'overview' ? {} : { tab: value }, { replace: true });
  const autoAdd = params.get('add') === '1';
  const autoCheckin = params.get('checkin') === '1';

  // One-shot deep-link actions; strip them after mount so they don't re-fire.
  useEffect(() => {
    if (!autoAdd && !autoCheckin) return;
    const next = new URLSearchParams(params);
    next.delete('add');
    next.delete('checkin');
    setParams(next, { replace: true });
  }, [autoAdd, autoCheckin, params, setParams]);

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <header className="pt-1">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-brand-400">
          <AppIcon name="graphUp" size={12} className="h-3 w-3" />
          {locale === 'id' ? 'Analitik' : 'Analytics'}
        </div>
        <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-white">{t('progress.title')}</h1>
        <p className="mt-0.5 text-xs text-slate-400">
          {locale === 'id' ? 'Pantau tren latihan, nutrisi, dan recovery Anda' : 'Track your training, nutrition, and recovery trends'}
        </p>
      </header>

      {/* Segmented tab bar */}
      <div className="-mx-4 overflow-x-auto px-4 no-scrollbar">
        <div className="flex w-max gap-1 rounded-xl border border-white/[0.07] bg-surface-900/60 p-1 sm:w-full">
          {TABS.map(({ value, labelKey, icon }) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              aria-pressed={tab === value}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:flex-1 sm:justify-center',
                tab === value ? 'bg-brand-500/15 text-brand-300' : 'text-slate-500 hover:text-slate-300',
              )}
            >
              <AppIcon name={icon} size={14} className="h-3.5 w-3.5" />
              {t(labelKey)}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && <OverviewTab />}
      {tab === 'workout' && <WorkoutTab />}
      {tab === 'nutrition' && <NutritionTab />}
      {tab === 'recovery' && <RecoveryTab initialCheckinOpen={autoCheckin} />}
      {tab === 'habits' && <HabitsTab initialAddOpen={autoAdd} />}
      {tab === 'goals' && <GoalsTab initialAddOpen={autoAdd} />}
      {tab === 'achievements' && <AchievementsTab />}
    </div>
  );
}

// ── Overview ──

function OverviewTab() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const { data: gamification } = useGamification();
  const { data: workout } = useWorkoutAnalytics(30);
  const { data: recovery } = useRecoveryScore();
  const { data: achievements } = useAchievements();

  if (!gamification) return <SkeletonCard lines={4} />;

  const unlocked = achievements?.filter((a) => a.unlocked).length ?? 0;
  const recoveryReady = recovery && recovery.dataQuality !== 'insufficient';

  return (
    <div className="space-y-4">
      {/* Level card */}
      <Card glow="accent" accent className="border-accent-400/20">
        <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-accent-500/15 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <LevelRing level={gamification.currentLevel} progressPct={gamification.progressPct} size={76} stroke={6} />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-widest text-accent-400">Global Level</p>
            <p className="num font-display text-3xl font-bold tracking-tight text-white">
              {formatNumber(gamification.totalXp)}
              <span className="ml-1 text-sm font-normal text-slate-500">XP</span>
            </p>
            <div className="mt-2">
              <ProgressBar value={gamification.progressPct} barClassName="bg-gradient-to-r from-brand-400 to-accent-400" height="h-1.5" />
              <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                <span className="num">{gamification.xpIntoLevel} XP</span>
                <span className="num">
                  {gamification.xpToNextLevel} XP → Lv {gamification.currentLevel + 1}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-2.5">
        <Card className="text-center">
          <p className="num font-display text-xl font-bold text-white">{workout?.summary.sessions ?? 0}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">{t('progress.sessions30')}</p>
        </Card>
        <Card className="text-center">
          <p className="num font-display text-xl font-bold text-amber-300">{unlocked}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">{t('progress.achievements')}</p>
        </Card>
        <Card className="text-center">
          <p className={cn('num font-display text-xl font-bold', READINESS_STYLES[recovery?.readiness ?? '']?.className ?? 'text-white')}>
            {recoveryReady ? recovery?.score : '—'}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">{t('progress.recovery')}</p>
        </Card>
      </div>

      <Card hover onClick={() => navigate('/progress/body')} className="flex items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-sky-400/20 bg-sky-500/15">
          <AppIcon name="ruler" size={20} className="h-5 w-5 text-sky-400" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{locale === 'id' ? 'Progres Tubuh' : 'Body Progress'}</p>
          <p className="text-[11px] text-slate-500">{t('progress.bodyTabsDesc')}</p>
        </div>
        <AppIcon name="forward" size={16} className="h-4 w-4 shrink-0 text-slate-600" />
      </Card>

      {workout && workout.timeline.length > 0 && (
        <Card>
          <SectionHeader title={t('progress.volume')} icon={<AppIcon name="graphUp" size={16} className="h-4 w-4 text-brand-400" />} />
          <ResponsiveContainer width="100%" height={170}>
            <AreaChart data={workout.timeline} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="volumeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00e5ff" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#00e5ff" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} tickFormatter={(v) => v.slice(5)} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip contentStyle={CHART_TOOLTIP} labelStyle={{ color: '#94a3b8' }} />
              <Area type="monotone" dataKey="volume" stroke="#00e5ff" strokeWidth={2} fill="url(#volumeGrad)" name={t('progress.chartVolume')} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
      )}
    </div>
  );
}

// ── Workout ──

function WorkoutTab() {
  const t = useT();
  const { data, isLoading } = useWorkoutAnalytics(30);

  if (isLoading) return <SkeletonCard lines={5} />;
  if (!data || data.summary.sessions === 0) {
    return <EmptyState icon={<AppIcon name="workout" size={32} className="h-8 w-8" />} title={t('progress.noData')} description={t('progress.noDataDesc')} />;
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <Card>
          <Stat label={t('progress.totalSessions')} value={data.summary.sessions} tone="brand" />
        </Card>
        <Card>
          <Stat label={t('progress.totalVolume')} value={`${(data.summary.totalVolume / 1000).toFixed(1)}k`} unit={t('common.kg')} tone="accent" />
        </Card>
        <Card>
          <Stat label={t('progress.avgDuration')} value={data.summary.avgDurationMinutes} unit={t('common.minutes')} />
        </Card>
        <Card>
          <Stat label={t('progress.frequency')} value={data.summary.frequencyPerWeek} unit={t('progress.perWeek')} tone="warn" />
        </Card>
      </div>

      <Card>
        <SectionHeader title={t('progress.volume')} icon={<AppIcon name="graphUp" size={16} className="h-4 w-4 text-accent-400" />} />
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data.timeline} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} tickFormatter={(v) => v.slice(5)} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} width={40} />
            <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
            <Bar dataKey="volume" fill="#8b5cf6" radius={[4, 4, 0, 0]} name={t('progress.chartVolume')} />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      <Card>
        <SectionHeader title={t('progress.topExercises')} icon={<AppIcon name="workout" size={16} className="h-4 w-4 text-slate-400" />} />
        <div className="space-y-2">
          {data.exercises.slice(0, 6).map((ex) => (
            <div key={ex.name} className="flex items-center justify-between text-xs">
              <span className="truncate text-slate-300">{ex.name}</span>
              <span className="shrink-0 text-slate-500">
                <span className="num">{ex.sessions}</span>× · <span className="num">{formatNumber(ex.volume)}</span> kg
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ── Nutrition ──

function NutritionTab() {
  const t = useT();
  const { data, isLoading } = useNutritionAnalytics(30);

  if (isLoading) return <SkeletonCard lines={5} />;
  if (!data || data.daysLogged === 0) {
    return <EmptyState icon={<AppIcon name="forkKnife" size={32} className="h-8 w-8" />} title={t('progress.noData')} description={t('progress.noDataDesc')} />;
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <Card>
          <Stat label={t('progress.avgCalories')} value={data.averages.calories} unit={t('common.kcal')} tone="brand" />
        </Card>
        <Card>
          <Stat label={t('progress.daysLogged')} value={data.daysLogged} unit={t('common.days')} tone="accent" />
        </Card>
      </div>

      <Card>
        <SectionHeader title={t('nutrition.calories')} icon={<AppIcon name="forkKnife" size={16} className="h-4 w-4 text-brand-400" />} />
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={data.timeline} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} tickFormatter={(v) => v.slice(5)} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} width={40} />
            <Tooltip contentStyle={CHART_TOOLTIP} />
            <Line type="monotone" dataKey="calories" stroke="#00e5ff" strokeWidth={2} dot={{ r: 2 }} name={t('nutrition.calories')} />
            {data.target && (
              <Line type="monotone" dataKey={() => data.target!.calories} stroke="#8b5cf6" strokeWidth={1.5} strokeDasharray="5 5" dot={false} name={t('progress.chartTarget')} />
            )}
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <Card>
        <SectionHeader title={t('progress.avgMacros')} icon={<AppIcon name="percent" size={16} className="h-4 w-4 text-slate-400" />} />
        <div className="grid grid-cols-3 gap-3">
          <Stat label={t('nutrition.protein')} value={data.averages.protein} unit="g" tone="brand" />
          <Stat label={t('nutrition.carbs')} value={data.averages.carbs} unit="g" tone="accent" />
          <Stat label={t('nutrition.fat')} value={data.averages.fat} unit="g" tone="warn" />
        </div>
      </Card>
    </div>
  );
}

// ── Recovery ──

function RecoveryTab({ initialCheckinOpen = false }: { initialCheckinOpen?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const { data: current } = useRecoveryScore();
  const { data: history } = useRecoveryAnalytics(30);
  const submitCheckin = useSubmitCheckin();
  const [checkinOpen, setCheckinOpen] = useState(initialCheckinOpen);
  const [answers, setAnswers] = useState({ fatigue: 3, sleepQuality: 3, soreness: 3, motivation: 3 });

  const submit = async () => {
    await submitCheckin.mutateAsync(answers);
    setCheckinOpen(false);
  };

  const recoveryReady = current && current.dataQuality !== 'insufficient';
  const recoveryTone = !current ? 'brand' : current.score >= 70 ? 'success' : current.score >= 50 ? 'warn' : 'danger';

  return (
    <div className="space-y-3">
      {current && (
        <Card glow="accent" accent>
          <div className="flex items-center gap-4">
            <ProgressRing
              value={recoveryReady ? current.score : 0}
              max={100}
              size={104}
              stroke={8}
              tone={recoveryTone}
              center={recoveryReady ? current.score : '—'}
              caption={t('recovery.score')}
              ariaLabel={`${t('recovery.score')} ${recoveryReady ? current.score : 0}/100`}
            />
            <div className="min-w-0 flex-1">
              <p className={cn('font-display text-base font-bold', READINESS_STYLES[current.readiness]?.className ?? 'text-white')}>
                {READINESS_STYLES[current.readiness]?.label[locale]}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{current.recommendation}</p>
              <Button size="sm" className="mt-3" onClick={() => setCheckinOpen(true)} icon={<AppIcon name="heartPulse" size={14} className="h-3.5 w-3.5" />}>
                {t('recovery.checkin')}
              </Button>
            </div>
          </div>

          {current.factors.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-3">
              {current.factors.map((f) => (
                <div key={f.name} className="flex items-center justify-between text-[11px]">
                  <span className="capitalize text-slate-400">{f.name.replace('_', ' ')}</span>
                  <Badge
                    tone={f.status === 'good' ? 'brand' : f.status === 'moderate' ? 'warn' : f.status === 'unknown' ? 'neutral' : 'danger'}
                  >
                    {f.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}

          <p className="mt-3 text-[10px] text-slate-600">{t('recovery.disclaimer')}</p>
        </Card>
      )}

      {history && history.timeline.length > 1 && (
        <Card>
          <SectionHeader title={t('progress.recoveryHistory')} icon={<AppIcon name="heartPulse" size={16} className="h-4 w-4 text-accent-400" />} />
          <ResponsiveContainer width="100%" height={170}>
            <AreaChart data={history.timeline} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="recGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} tickFormatter={(v) => v.slice(5)} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} width={32} />
              <Tooltip contentStyle={CHART_TOOLTIP} />
              <Area type="monotone" dataKey="score" stroke="#8b5cf6" strokeWidth={2} fill="url(#recGrad)" name={t('progress.chartScore')} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
      )}

      <Modal
        open={checkinOpen}
        onClose={() => setCheckinOpen(false)}
        title={t('recovery.checkin')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setCheckinOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button className="flex-1" onClick={submit} loading={submitCheckin.isPending}>
              {t('recovery.submit')}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-slate-400">{t('recovery.checkinDesc')}</p>
        <div className="space-y-4">
          {(
            [
              ['fatigue', t('recovery.fatigue')],
              ['sleepQuality', t('recovery.sleep')],
              ['soreness', t('recovery.soreness')],
              ['motivation', t('recovery.motivation')],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="label">{label}</label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    key={v}
                    onClick={() => setAnswers({ ...answers, [key]: v })}
                    aria-pressed={answers[key] === v}
                    className={cn(
                      'min-h-[44px] flex-1 rounded-lg border text-xs font-semibold transition-colors',
                      answers[key] === v
                        ? 'border-brand-400/50 bg-brand-400/15 text-brand-300'
                        : 'border-white/10 bg-white/[0.03] text-slate-500 hover:border-white/20',
                    )}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

// ── Habits ──

function HabitsTab({ initialAddOpen = false }: { initialAddOpen?: boolean }) {
  const t = useT();
  const { data: habits, isLoading } = useHabits();
  const logHabit = useLogHabit();
  const createHabit = useCreateHabit();
  const deleteHabit = useDeleteHabit();
  const [addOpen, setAddOpen] = useState(initialAddOpen);
  const [form, setForm] = useState({ name: '', habitType: 'checklist', targetValue: 1, unit: '' });

  if (isLoading) return <SkeletonCard lines={4} />;

  return (
    <div className="space-y-3">
      <Button variant="secondary" className="w-full" onClick={() => setAddOpen(true)} icon={<AppIcon name="addPlain" size={16} className="h-4 w-4" />}>
        {t('habits.add')}
      </Button>

      {!habits || habits.length === 0 ? (
        <EmptyState icon={<AppIcon name="fire" size={32} className="h-8 w-8" />} title={t('habits.noHabits')} />
      ) : (
        habits.map((habit) => (
          <Card key={habit.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-white">{habit.name}</p>
                  {habit.createdBy === 'template' && <Badge>template</Badge>}
                </div>
                <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <AppIcon name="fire" size={12} className="h-3 w-3 text-gold-400" />
                    <span className="num">{habit.streakCount}</span> {t('habits.streak').toLowerCase()}
                  </span>
                  <span>
                    {t('habits.bestStreak')}: <span className="num">{habit.bestStreak}</span>
                  </span>
                  {habit.unit && (
                    <span className="num">
                      {habit.todayValue}/{habit.targetValue} {habit.unit}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  onClick={() =>
                    logHabit.mutate({
                      id: habit.id,
                      value: habit.completedToday ? 0 : habit.targetValue,
                    })
                  }
                  disabled={logHabit.isPending}
                  className={cn(
                    'grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-all',
                    habit.completedToday
                      ? 'border-brand-400 bg-brand-400 text-surface-950'
                      : 'border-white/15 text-slate-600 hover:border-brand-400/50 hover:text-brand-400',
                  )}
                  aria-label={habit.completedToday ? t('habits.completed') : t('habits.notCompleted')}
                >
                  <AppIcon name="check" size={18} className="h-4 w-4" />
                </button>
                <button
                  onClick={() => deleteHabit.mutate(habit.id)}
                  disabled={deleteHabit.isPending}
                  className="grid h-11 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-600 transition-colors hover:border-danger-400/40 hover:text-danger-400"
                  aria-label={t('common.delete')}
                  title={t('common.delete')}
                >
                  <AppIcon name="delete" size={16} className="h-4 w-4" />
                </button>
              </div>
            </div>
          </Card>
        ))
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t('habits.add')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setAddOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={async () => {
                await createHabit.mutateAsync(form);
                setAddOpen(false);
                setForm({ name: '', habitType: 'checklist', targetValue: 1, unit: '' });
              }}
              loading={createHabit.isPending}
              disabled={!form.name.trim()}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label={t('habits.name')}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('habits.namePlaceholder')} />
          </Field>
          <Field label={t('common.type')}>
            <Select value={form.habitType} onChange={(e) => setForm({ ...form, habitType: e.target.value })}>
              <option value="checklist">{t('habits.checklist')}</option>
              <option value="quantity">{t('habits.quantity')}</option>
              <option value="duration">{t('habits.duration')}</option>
            </Select>
          </Field>
          {form.habitType !== 'checklist' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('habits.target')}>
                <Input
                  type="number"
                  value={form.targetValue}
                  onChange={(e) => setForm({ ...form, targetValue: Number(e.target.value) })}
                />
              </Field>
              <Field label={t('goals.unit')}>
                <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder={t('habits.unitPlaceholder')} />
              </Field>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

// ── Goals ──

function GoalsTab({ initialAddOpen = false }: { initialAddOpen?: boolean }) {
  const t = useT();
  const { data: goals, isLoading } = useGoals();
  const createGoal = useCreateGoal();
  const updateProgress = useUpdateGoalProgress();
  const deleteGoal = useDeleteGoal();
  const [addOpen, setAddOpen] = useState(initialAddOpen);
  const [progressOpen, setProgressOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', description: '', goalType: 'supporting', targetValue: 1, unit: '' });
  const [progressValue, setProgressValue] = useState('');

  if (isLoading) return <SkeletonCard lines={4} />;

  const primary = goals?.filter((g) => g.goalType === 'primary') ?? [];
  const supporting = goals?.filter((g) => g.goalType === 'supporting') ?? [];

  const renderGoal = (goal: NonNullable<typeof goals>[number]) => {
    const pct = goal.targetValue && goal.targetValue > 0 ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)) : 0;
    return (
      <Card key={goal.id}>
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{goal.title}</p>
            {goal.description && <p className="truncate text-[11px] text-slate-500">{goal.description}</p>}
          </div>
          <Badge tone={goal.status === 'achieved' ? 'brand' : 'neutral'}>
            {goal.status === 'achieved' ? t('goals.achieved') : t('goals.active')}
          </Badge>
        </div>
        <div className="mb-1 flex justify-between text-[11px] text-slate-400">
          <span className="num">
            {goal.currentValue} / {goal.targetValue ?? '—'} {goal.unit ?? ''}
          </span>
          <span className="num">{pct}%</span>
        </div>
        <ProgressBar value={pct} barClassName="bg-gradient-to-r from-brand-400 to-accent-400" />
        <div className="mt-2 flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            className="flex-1"
            onClick={() => {
              setProgressOpen(goal.id);
              setProgressValue(String(goal.currentValue));
            }}
          >
            {t('goals.updateProgress')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => deleteGoal.mutate(goal.id)}>
            {t('common.delete')}
          </Button>
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-3">
      <Button variant="secondary" className="w-full" onClick={() => setAddOpen(true)} icon={<AppIcon name="addPlain" size={16} className="h-4 w-4" />}>
        {t('goals.add')}
      </Button>

      {primary.length > 0 && (
        <div className="space-y-2">
          <p className="px-1 text-[10px] uppercase tracking-widest text-brand-400">{t('goals.primary')}</p>
          {primary.map(renderGoal)}
        </div>
      )}

      {supporting.length > 0 && (
        <div className="space-y-2">
          <p className="px-1 text-[10px] uppercase tracking-widest text-slate-500">{t('goals.supporting')}</p>
          {supporting.map(renderGoal)}
        </div>
      )}

      {(!goals || goals.length === 0) && <EmptyState icon={<AppIcon name="target" size={32} className="h-8 w-8" />} title={t('goals.noGoals')} />}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t('goals.add')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setAddOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={async () => {
                await createGoal.mutateAsync(form);
                setAddOpen(false);
                setForm({ title: '', description: '', goalType: 'supporting', targetValue: 1, unit: '' });
              }}
              loading={createGoal.isPending}
              disabled={!form.title.trim()}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label={t('goals.title_field')}>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Bench press 100kg" />
          </Field>
          <Field label={t('goals.description')}>
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Field label={t('common.type')}>
            <Select value={form.goalType} onChange={(e) => setForm({ ...form, goalType: e.target.value })}>
              <option value="primary">{t('goals.primary')}</option>
              <option value="supporting">{t('goals.supporting')}</option>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('goals.target')}>
              <Input
                type="number"
                value={form.targetValue}
                onChange={(e) => setForm({ ...form, targetValue: Number(e.target.value) })}
              />
            </Field>
            <Field label={t('goals.unit')}>
              <Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} placeholder="kg" />
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(progressOpen)}
        onClose={() => setProgressOpen(null)}
        title={t('goals.updateProgress')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setProgressOpen(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={async () => {
                if (!progressOpen) return;
                await updateProgress.mutateAsync({ id: progressOpen, currentValue: Number(progressValue) });
                setProgressOpen(null);
              }}
              loading={updateProgress.isPending}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <Field label={t('progress.currentValue')}>
          <Input type="number" value={progressValue} onChange={(e) => setProgressValue(e.target.value)} className="text-center" />
        </Field>
      </Modal>
    </div>
  );
}

// ── Achievements ──

function AchievementsTab() {
  const t = useT();
  const { data: achievements, isLoading } = useAchievements();
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  if (isLoading) return <SkeletonCard lines={5} />;

  const filtered = (achievements ?? []).filter((a) =>
    filter === 'all' ? true : filter === 'unlocked' ? a.unlocked : !a.unlocked,
  );

  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-surface-900/60 p-1">
        {(
          [
            ['all', t('common.all')],
            ['unlocked', t('achievements.unlocked')],
            ['locked', t('achievements.locked')],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={cn(
              'flex-1 rounded-lg py-2 text-xs font-semibold transition-colors',
              filter === value ? 'bg-brand-500/15 text-brand-300' : 'text-slate-500 hover:text-slate-300',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.map((a) => (
        <Card key={a.id} className={cn(!a.unlocked && 'opacity-60')}>
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'grid h-11 w-11 shrink-0 place-items-center rounded-xl border',
                a.unlocked ? 'border-amber-400/25 bg-gradient-to-br from-amber-400/20 to-accent-500/20' : 'border-white/[0.06] bg-white/[0.04]',
              )}
            >
              <AppIcon name="medal" size={20} className={cn('h-5 w-5', a.unlocked ? 'text-amber-300' : 'text-slate-600')} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className={cn('truncate text-sm font-semibold', a.unlocked ? 'text-white' : 'text-slate-400')}>{a.name}</p>
                <span className={cn('shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-medium capitalize', DIFFICULTY_STYLES[a.difficulty])}>
                  {t(`achievements.difficulty.${a.difficulty}`)}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">{a.description}</p>
              <div className="mt-2 flex items-center gap-2">
                <ProgressBar value={a.progressPct} height="h-1" className="flex-1" barClassName={a.unlocked ? 'bg-brand-400' : 'bg-slate-600'} />
                <span className="shrink-0 text-[10px] text-slate-500">
                  <span className="num">{a.progress}</span>/<span className="num">{a.target}</span>
                </span>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="num font-display text-sm font-bold text-brand-400">+{a.xpReward}</p>
              <p className="text-[9px] text-slate-600">XP</p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
