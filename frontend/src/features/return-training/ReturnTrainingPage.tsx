import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, Modal, ProgressBar, SectionHeader, Spinner } from '@/components/ui';
import { useDecideReturnPlan, useProposeReturnPlan, useReturnTrainingStatus } from '@/hooks/queries';
import { useT, useLocale } from '@/store/ui';
import { cn } from '@/lib/utils';

/**
 * Adaptive Return-to-Training (PRD 12).
 * Shown as a banner on the dashboard and as a full page for the full flow.
 */
export function ReturnTrainingBanner() {
  const t = useT();
  const locale = useLocale();
  const { data } = useReturnTrainingStatus();
  const navigate = useNavigate();

  if (!data?.hasBreak || data.pendingPlan) return null;

  return (
    <Card
      hover
      glow="amber"
      onClick={() => navigate('/workout/return')}
      className="border-amber-400/25"
    >
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <div className="absolute inset-0 rounded-xl bg-amber-400/25 blur-lg" />
          <div className="relative grid h-11 w-11 place-items-center rounded-xl border border-amber-400/25 bg-amber-400/10">
            <AppIcon name="heartPulse" size={20} className="h-5 w-5 text-amber-300" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-400/80">{t('return.badge')}</p>
          <p className="text-sm font-semibold text-white">
            {locale === 'id' ? `Jeda latihan ${data.daysSinceLastSession} hari` : `Paused for ${data.daysSinceLastSession} days`}
          </p>
          <p className="truncate text-[11px] text-slate-400">{t('return.aiShort')}</p>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-amber-300">
          {t('common.next')}
          <AppIcon name="forward" size={14} className="h-3.5 w-3.5" />
        </span>
      </div>
    </Card>
  );
}

export function ReturnTrainingPage() {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const navigate = useNavigate();
  const { data: status, isLoading } = useReturnTrainingStatus();
  const propose = useProposeReturnPlan();
  const decide = useDecideReturnPlan();

  const [checkinOpen, setCheckinOpen] = useState(false);
  const [answers, setAnswers] = useState({ fatigue: 3, sleepQuality: 3, soreness: 3, motivation: 3 });
  const [plan, setPlan] = useState<Awaited<ReturnType<typeof propose.mutateAsync>> | null>(null);
  const [decisionMade, setDecisionMade] = useState<string | null>(null);

  const handlePropose = async () => {
    const result = await propose.mutateAsync(answers);
    setPlan(result);
    setCheckinOpen(false);
  };

  if (isLoading) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  }

  const days = status?.daysSinceLastSession ?? 0;
  const threshold = status?.thresholdDays ?? 14;

  return (
    <div className="space-y-4 animate-fade-in pb-6">
      {/* Header */}
      <header className="flex items-start gap-3 pt-1">
        <button onClick={() => navigate('/workout')} className="btn-ghost -ml-2 min-h-[44px] p-2" aria-label={t('common.back')}>
          <AppIcon name="back" size={20} className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-amber-400">
            <AppIcon name="heartPulse" size={12} className="h-3 w-3" />
            {t('return.badge')}
          </div>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-white">{t('return.title')}</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {isId ? 'Rencana kembali berlatih secara bertahap' : 'A gradual return-to-training plan'}
          </p>
        </div>
      </header>

      {!status?.hasBreak ? (
        <Card className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-brand-400/20 bg-brand-400/10">
            <AppIcon name="check" size={28} className="h-7 w-7 text-brand-300" />
          </div>
          <p className="mt-3 font-display text-base font-bold text-white">
            {isId ? 'Kamu masih on-track' : "You're still on track"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-400">
            {status?.isNewUser
              ? t('return.noHistory')
              : isId
                ? `Jeda latihan ${days} hari — belum melewati batas ${threshold} hari, sehingga belum diperlukan rencana khusus.`
                : `You have paused for ${days} days — under the ${threshold}-day threshold, so a special plan is not needed yet.`}
          </p>
          <Button className="mt-4 w-full" onClick={() => navigate('/workout')}>
            {t('return.goToWorkout')}
          </Button>
        </Card>
      ) : (
        <>
          {/* Status hero */}
          <Card glow="amber" accent className="border-amber-400/25">
            <div className="flex items-center gap-4">
              <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-amber-400/25 bg-amber-400/10">
                <div className="text-center">
                  <p className="num font-display text-3xl font-bold leading-none text-amber-200">{days}</p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-wide text-amber-400/80">{t('common.days')}</p>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-amber-400/80">{t('return.badge')}</p>
                <p className="mt-0.5 font-display text-base font-bold leading-snug text-white">
                  {isId ? `Kamu berhenti berlatih ${days} hari` : `You stopped training ${days} days ago`}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{t('return.aiDesc')}</p>
              </div>
            </div>
          </Card>

          {!status.aiAvailable && (
            <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
              <AppIcon name="info" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <p className="text-[11px] leading-relaxed text-slate-400">{t('return.aiOff')}</p>
            </div>
          )}

          {!plan && status.aiAvailable && (
            <Button
              className="w-full"
              size="lg"
              onClick={() => setCheckinOpen(true)}
              icon={<AppIcon name="ai" size={18} />}
            >
              {t('return.startCheckin')}
            </Button>
          )}

          {plan && (
            <>
              <Card>
                <SectionHeader
                  title={t('return.plan')}
                  icon={<AppIcon name="graphUp" size={16} className="h-4 w-4 text-brand-400" />}
                  action={<Badge tone="brand">{plan.plan.confidence}</Badge>}
                />
                <p className="mb-3 text-xs leading-relaxed text-slate-400">{plan.plan.summary}</p>

                <div className="space-y-2">
                  {plan.plan.weeks.map((week) => (
                    <div key={week.weekNumber} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-400/15 font-display text-xs font-bold text-brand-300">
                            {week.weekNumber}
                          </span>
                          <p className="text-xs font-semibold text-slate-200">
                            {isId ? `Minggu ${week.weekNumber}` : `Week ${week.weekNumber}`}
                          </p>
                        </div>
                        <span className="truncate text-[10px] text-slate-500">{week.focus}</span>
                      </div>
                      <div className="mt-2.5 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="w-20 shrink-0 text-[10px] text-slate-500">
                            {isId ? 'Intensitas' : 'Intensity'}
                          </span>
                          <ProgressBar value={week.intensityPct} height="h-1.5" barClassName="bg-brand-400" />
                          <span className="num w-9 shrink-0 text-right text-[10px] text-slate-400">{week.intensityPct}%</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-20 shrink-0 text-[10px] text-slate-500">Volume</span>
                          <ProgressBar value={week.volumePct} height="h-1.5" barClassName="bg-accent-400" />
                          <span className="num w-9 shrink-0 text-right text-[10px] text-slate-400">{week.volumePct}%</span>
                        </div>
                      </div>
                      {week.notes && <p className="mt-2 text-[10px] leading-relaxed text-slate-500">{week.notes}</p>}
                    </div>
                  ))}
                </div>

                {plan.plan.cautions.length > 0 && (
                  <div className="mt-3 rounded-xl border border-amber-400/20 bg-amber-500/[0.08] px-3 py-2.5">
                    <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-400">
                      <AppIcon name="warning" size={12} className="h-3 w-3" />
                      {t('return.cautions')}
                    </p>
                    <ul className="space-y-1">
                      {plan.plan.cautions.map((c, i) => (
                        <li key={i} className="flex gap-1.5 text-[11px] text-slate-300">
                          <span className="text-amber-400">•</span>
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Card>

              {!decisionMade && (
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={async () => {
                      await decide.mutateAsync({ id: plan.planId, decision: 'rejected' });
                      setDecisionMade('rejected');
                    }}
                    loading={decide.isPending}
                  >
                    {t('return.reject')}
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={async () => {
                      await decide.mutateAsync({ id: plan.planId, decision: 'accepted' });
                      setDecisionMade('accepted');
                    }}
                    loading={decide.isPending}
                  >
                    {t('return.accept')}
                  </Button>
                </div>
              )}

              {decisionMade === 'rejected' && (
                <Card className="flex items-center gap-3">
                  <AppIcon name="info" size={18} className="shrink-0 text-slate-500" />
                  <p className="text-xs text-slate-400">
                    {isId ? 'Rencana ditolak. Kamu bisa membuat ulang kapan saja.' : 'Plan rejected. You can rebuild it anytime.'}
                  </p>
                </Card>
              )}

              {decisionMade === 'accepted' && (
                <Card className="border-brand-400/25 bg-brand-500/[0.07]">
                  <div className="flex items-start gap-2.5">
                    <AppIcon name="check" size={18} className="mt-0.5 shrink-0 text-brand-300" />
                    <p className="text-sm text-brand-200">{t('return.accepted')}</p>
                  </div>
                  <Button className="mt-3 w-full" onClick={() => navigate('/workout')}>
                    {t('return.goToWorkout')}
                  </Button>
                </Card>
              )}
            </>
          )}

          {status.pendingPlan && !plan && (
            <Card className="flex items-start gap-2.5">
              <AppIcon name="clock" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <p className="text-xs leading-relaxed text-slate-400">{t('return.pendingPlan')}</p>
            </Card>
          )}
        </>
      )}

      <Modal
        open={checkinOpen}
        onClose={() => setCheckinOpen(false)}
        title={t('return.checkinTitle')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setCheckinOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button className="flex-1" onClick={handlePropose} loading={propose.isPending}>
              {t('return.buildPlan')}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-slate-400">{t('return.checkinDesc')}</p>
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
        {propose.isError && (
          <p className="mt-3 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">{(propose.error as Error).message}</p>
        )}
      </Modal>
    </div>
  );
}
