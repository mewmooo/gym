import { Link, useNavigate } from 'react-router-dom';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, EmptyState, ProgressBar, SectionHeader, SkeletonCard } from '@/components/ui';
import { ProgressRing } from '@/components/ui/ProgressRing';
import {
  useAiInsights,
  useAnalyticsOverview,
  useGamification,
  useHabits,
  useLogHabit,
  useMe,
  useNutritionJournal,
  useRecoveryScore,
  useTodayWorkout,
  useAchievements,
} from '@/hooks/queries';
import { useT, useLocale } from '@/store/ui';
import { cn, formatNumber, READINESS_STYLES } from '@/lib/utils';
import { ReturnTrainingBanner } from '@/features/return-training/ReturnTrainingPage';
import { AiStatusBubble } from './AiStatusBubble';
import { HeroStage } from './HeroStage';

export function DashboardPage() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const { data: me } = useMe();
  const { data: overview, isLoading } = useAnalyticsOverview();
  const { data: today } = useTodayWorkout();
  const { data: recovery } = useRecoveryScore();
  const { data: journal } = useNutritionJournal();
  const { data: habits } = useHabits();
  const { data: gamification } = useGamification();
  const { data: insights } = useAiInsights();
  const { data: achievements } = useAchievements();
  const logHabit = useLogHabit();

  const latestAchievement = achievements?.find((a) => a.unlocked);
  const todayHabits = (habits ?? []).filter((h) => h.scheduledToday);
  const habitsDone = todayHabits.filter((h) => h.completedToday).length;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-[320px] animate-pulse rounded-3xl bg-surface-800/60" />
        <SkeletonCard lines={3} />
        <SkeletonCard lines={2} />
      </div>
    );
  }

  const calorieTarget = journal?.target?.calories ?? overview?.nutrition.targetCalories ?? 0;
  const caloriesToday = journal?.totals.calories ?? overview?.nutrition.caloriesToday ?? 0;
  const caloriesLeft = Math.max(0, calorieTarget - caloriesToday);
  const hasInProgress = Boolean(today?.inProgress);
  const recoveryReady = recovery && recovery.dataQuality !== 'insufficient';
  const recoveryTone = !recovery ? 'brand' : recovery.score >= 70 ? 'success' : recovery.score >= 50 ? 'warn' : 'danger';

  return (
    <div className="space-y-4 animate-fade-in">
      <HeroStage
        name={me?.profile?.name?.split(' ')[0] ?? t('dashboard.athleteFallback')}
        level={gamification?.currentLevel ?? 1}
        totalXp={gamification?.totalXp ?? 0}
        progressPct={gamification?.progressPct ?? 0}
        xpToNextLevel={gamification?.xpToNextLevel ?? 0}
      />

      <AiStatusBubble />

      <ReturnTrainingBanner />

      {/* ── Today's Workout ── */}
      <Card accent glow={hasInProgress ? 'brand' : undefined} className="overflow-hidden">
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-brand-400/[0.09] blur-3xl" />

        <div className="relative">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-brand-400">
              <AppIcon name="workout" size={14} className="h-3.5 w-3.5" />
              {t('dashboard.todayWorkout')}
            </div>
            {hasInProgress && (
              <span className="flex items-center gap-1.5 text-[10px] font-medium text-brand-300">
                <span className="glow-dot animate-pulse" />
                {t('dashboard.continueWorkout')}
              </span>
            )}
          </div>

          {today?.today && !today.today.isRestDay ? (
            <>
              <h2 className="font-display text-xl font-bold leading-tight text-white">{today.today.label}</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {today.today.exercises.length} {t('live.exercises')} · {today.program?.name}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {today.today.exercises.slice(0, 3).map((ex) => (
                  <span key={ex.id} className="chip border-white/[0.08] bg-white/[0.03] text-[10px]">
                    {ex.exercise.name}
                  </span>
                ))}
                {today.today.exercises.length > 3 && (
                  <span className="chip border-white/[0.08] bg-white/[0.03] text-[10px]">
                    +{today.today.exercises.length - 3}
                  </span>
                )}
              </div>

              <div className="mt-4 flex gap-2">
                <Button
                  className="flex-1"
                  onClick={() => navigate(hasInProgress && today.inProgress ? `/workout/session/${today.inProgress.id}` : '/workout')}
                  icon={<AppIcon name="play" size={14} className="h-3.5 w-3.5" />}
                >
                  {hasInProgress ? t('dashboard.continueWorkout') : t('dashboard.startWorkout')}
                </Button>
                <Button variant="secondary" onClick={() => navigate('/workout')}>
                  {t('dashboard.viewProgram')}
                </Button>
              </div>
            </>
          ) : today?.today?.isRestDay || today?.program ? (
            <EmptyState
              compact
              icon={<AppIcon name="moon" size={20} className="h-5 w-5" />}
              title={today?.today?.isRestDay ? t('dashboard.restDay') : t('dashboard.noWorkout')}
              description={
                today?.today?.isRestDay
                  ? locale === 'en'
                    ? 'Recovery is part of training. Enjoy your rest.'
                    : 'Recovery adalah bagian dari latihan. Nikmati istirahat Anda.'
                  : locale === 'en'
                    ? 'Start a free workout or review your weekly program.'
                    : 'Mulai free workout atau lihat program mingguan Anda.'
              }
              action={
                <Button variant="secondary" size="sm" onClick={() => navigate('/workout')}>
                  {t('workout.freeWorkout')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              compact
              icon={<AppIcon name="ai" size={20} className="h-5 w-5" />}
              title={t('workout.noProgram')}
              description={t('workout.noProgramDesc')}
              action={
                <Button size="sm" onClick={() => navigate('/workout')} icon={<AppIcon name="ai" size={14} className="h-3.5 w-3.5" />}>
                  {t('workout.generateProgram')}
                </Button>
              }
            />
          )}
        </div>
      </Card>

      {/* ── Recovery + Nutrition (progress rings) ── */}
      <div className="grid grid-cols-2 gap-3">
        <Card hover onClick={() => navigate('/progress?tab=recovery')} className="flex flex-col">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">
              <AppIcon name="heartPulse" size={12} className="h-3 w-3" />
              {t('dashboard.recovery')}
            </span>
            <AppIcon name="forward" size={12} className="h-3 w-3 text-slate-700" />
          </div>
          {recoveryReady ? (
            <div className="mt-3 flex flex-col items-center gap-2">
              <ProgressRing
                value={recovery!.score}
                max={100}
                size={88}
                stroke={7}
                tone={recoveryTone}
                center={recovery!.score}
                caption={READINESS_STYLES[recovery!.readiness]?.label[locale] ?? recovery!.readiness}
                ariaLabel={`${t('dashboard.recovery')} ${recovery!.score}/100`}
              />
              <span className={cn('text-[10px] font-semibold', recovery!.score >= 70 ? 'text-success-400' : recovery!.score >= 50 ? 'text-warn-400' : 'text-danger-400')}>
                {recovery!.needsCheckin ? t('dashboard.checkinNow') : t('dashboard.readyToday')}
              </span>
            </div>
          ) : (
            <div className="mt-3 flex flex-1 flex-col items-center justify-center text-center">
              <ProgressRing value={0} max={100} size={80} stroke={6} tone="brand" center="—" caption={t('dashboard.recovery')} />
              <p className="mt-2 text-[10px] leading-snug text-slate-500">{t('recovery.insufficientDesc')}</p>
              <p className="mt-1 text-[10px] font-semibold text-brand-400">{t('dashboard.checkinNow')} →</p>
            </div>
          )}
        </Card>

        <Card hover onClick={() => navigate('/nutrition?recommend=1')} className="flex flex-col">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">
              <AppIcon name="nutrition" size={12} className="h-3 w-3" />
              {t('dashboard.nutrition')}
            </span>
            <AppIcon name="forward" size={12} className="h-3 w-3 text-slate-700" />
          </div>
          {calorieTarget > 0 ? (
            <div className="mt-3 flex flex-col items-center gap-2">
              <ProgressRing
                value={caloriesToday}
                max={calorieTarget}
                size={88}
                stroke={7}
                tone={caloriesToday > calorieTarget ? 'gold' : 'brand'}
                center={formatNumber(caloriesLeft)}
                caption={t('dashboard.caloriesLeft')}
                ariaLabel={`${t('dashboard.nutrition')} ${caloriesToday}/${calorieTarget}`}
              />
              <span className="text-[10px] text-slate-500">
                {formatNumber(caloriesToday)} / {formatNumber(calorieTarget)} {t('common.kcal')}
              </span>
            </div>
          ) : (
            <div className="mt-3 flex flex-1 flex-col items-center justify-center text-center">
              <ProgressRing value={caloriesToday} max={Math.max(caloriesToday, 2000)} size={80} stroke={6} tone="brand" center={formatNumber(caloriesToday)} caption={t('common.kcal')} />
              <p className="mt-2 text-[10px] font-semibold text-brand-400">{t('nutrition.aiProposal')} →</p>
            </div>
          )}
        </Card>
      </div>

      {/* ── Macros ── */}
      {journal?.target && (
        <Card>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-[10px] uppercase tracking-wide text-slate-500">{t('dashboard.protein')}</span>
                <span className="text-[10px] font-medium text-slate-400">
                  {Math.round(journal.totals.protein)}
                  <span className="text-slate-600">/{Math.round(journal.target.protein)}g</span>
                </span>
              </div>
              <ProgressBar value={journal.totals.protein} max={journal.target.protein} height="h-1" barClassName="bg-brand-400" />
            </div>
            <div>
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-[10px] uppercase tracking-wide text-slate-500">{t('dashboard.carbs')}</span>
                <span className="text-[10px] font-medium text-slate-400">
                  {Math.round(journal.totals.carbs)}
                  <span className="text-slate-600">/{Math.round(journal.target.carbs)}g</span>
                </span>
              </div>
              <ProgressBar value={journal.totals.carbs} max={journal.target.carbs} height="h-1" barClassName="bg-accent-400" />
            </div>
            <div>
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-[10px] uppercase tracking-wide text-slate-500">{t('dashboard.fat')}</span>
                <span className="text-[10px] font-medium text-slate-400">
                  {Math.round(journal.totals.fat)}
                  <span className="text-slate-600">/{Math.round(journal.target.fat)}g</span>
                </span>
              </div>
              <ProgressBar value={journal.totals.fat} max={journal.target.fat} height="h-1" barClassName="bg-gold-400" />
            </div>
          </div>
        </Card>
      )}

      {/* ── Daily Habits ── */}
      {todayHabits.length > 0 && (
        <Card>
          <SectionHeader
            title={t('dashboard.habits')}
            icon={<AppIcon name="fire" size={16} className="h-4 w-4 text-gold-400" />}
            action={
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-medium text-slate-500">
                  {habitsDone}/{todayHabits.length}
                </span>
                <Link to="/progress?tab=habits" className="text-[10px] font-medium text-brand-400 hover:text-brand-300">
                  {t('common.all')}
                </Link>
              </div>
            }
          />

          <div className="space-y-1.5">
            {todayHabits.slice(0, 4).map((habit) => (
              <button
                key={habit.id}
                onClick={() => !habit.completedToday && logHabit.mutate({ id: habit.id, value: habit.targetValue })}
                disabled={habit.completedToday || logHabit.isPending}
                className={cn(
                  'group flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-all',
                  habit.completedToday
                    ? 'border-brand-400/25 bg-brand-400/[0.06]'
                    : 'border-white/[0.06] bg-white/[0.015] hover:border-white/[0.14] hover:bg-white/[0.035]',
                )}
              >
                <div
                  className={cn(
                    'grid h-6 w-6 shrink-0 place-items-center rounded-lg border transition-all',
                    habit.completedToday
                      ? 'border-brand-400 bg-brand-400 text-surface-950'
                      : 'border-white/20 text-transparent group-hover:border-brand-400/50',
                  )}
                >
                  <AppIcon name="check" size={14} className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-xs font-medium', habit.completedToday ? 'text-brand-200' : 'text-slate-200')}>
                    {habit.name}
                  </p>
                  {habit.streakCount > 0 && (
                    <p className="flex items-center gap-0.5 text-[9px] text-slate-500">
                      <AppIcon name="fire" size={10} className="h-2.5 w-2.5 text-gold-400" />
                      {habit.streakCount} {t('habits.streak').toLowerCase()}
                    </p>
                  )}
                </div>
                {habit.habitType !== 'checklist' && (
                  <span className="shrink-0 font-display text-[10px] font-semibold text-slate-500">
                    {habit.todayValue}/{habit.targetValue}
                    {habit.unit ? <span className="ml-0.5 text-[8px] font-normal">{habit.unit}</span> : null}
                  </span>
                )}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* ── AI Insights ── */}
      {insights && insights.insights.length > 0 && (
        <Card glow="accent" accent>
          <SectionHeader
            title={t('dashboard.insights')}
            icon={<AppIcon name="ai" size={16} className="h-4 w-4 text-accent-400" />}
            action={<span className="glow-dot bg-accent-400" />}
          />
          <div className="space-y-1.5">
            {insights.insights.slice(0, 3).map((insight, i) => (
              <div key={i} className="rounded-xl border border-white/[0.06] bg-surface-950/40 px-2.5 py-2">
                <div className="flex items-start gap-1.5">
                  <span
                    className={cn(
                      'mt-1 h-1 w-1 shrink-0 rounded-full',
                      insight.severity === 'caution' ? 'bg-amber-400' : insight.severity === 'positive' ? 'bg-brand-400' : 'bg-accent-400',
                    )}
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-200">{insight.title}</p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">{insight.body}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ── Achievement highlight ── */}
      {latestAchievement && (
        <Link to="/progress?tab=achievements">
          <Card hover glow="amber" className="flex items-center gap-3">
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-xl bg-amber-400/25 blur-lg" />
              <div className="relative grid h-11 w-11 place-items-center rounded-xl border border-amber-400/25 bg-amber-400/10">
                <AppIcon name="trophy" size={20} className="h-5 w-5 text-amber-300" />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] uppercase tracking-widest text-amber-400/70">{t('dashboard.achievementHighlight')}</p>
              <p className="truncate text-sm font-semibold text-white">{latestAchievement.name}</p>
              <p className="truncate text-[10px] text-slate-500">{latestAchievement.description}</p>
            </div>
            <span className="shrink-0 rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 font-display text-[10px] font-bold text-amber-300">
              +{latestAchievement.xpReward}
            </span>
          </Card>
        </Link>
      )}

      {/* ── Quick log ── */}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={() => navigate('/nutrition?add=1')} icon={<AppIcon name="forkKnife" size={16} className="h-4 w-4" />}>
          {t('dashboard.logFood')}
        </Button>
        <Button variant="secondary" onClick={() => navigate('/progress?tab=recovery&checkin=1')} icon={<AppIcon name="heartPulse" size={16} className="h-4 w-4" />}>
          {t('recovery.checkin')}
        </Button>
      </div>
    </div>
  );
}