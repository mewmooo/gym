import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '@/components/ui/AppIcon';
import { useAiInsights, useRecoveryScore, useTodayWorkout, useNutritionJournal } from '@/hooks/queries';
import { useLocale } from '@/store/ui';
import { cn } from '@/lib/utils';

/**
 * Short in-character status line from the AI Coach (Design Context §6.1).
 * Every message is derived from real user data — never a random greeting —
 * so the coach stays trustworthy.
 */
export function AiStatusBubble({ className }: { className?: string }) {
  const navigate = useNavigate();
  const locale = useLocale();
  const isId = locale === 'id';
  const { data: recovery } = useRecoveryScore();
  const { data: today } = useTodayWorkout();
  const { data: journal } = useNutritionJournal();
  const { data: insights } = useAiInsights();

  const message = useMemo(() => {
    // Priority order: safety/recovery first, then session, then nutrition.
    if (recovery && recovery.dataQuality !== 'insufficient' && recovery.score < 50) {
      return {
        text: isId
          ? `Recovery ${recovery.score}% — sebaiknya latihan ringan hari ini.`
          : `Recovery ${recovery.score}% — keep it light today.`,
        tone: 'warn' as const,
      };
    }
    if (today?.inProgress) {
      return {
        text: isId
          ? 'Sesi latihanmu masih berjalan. Lanjutkan?'
          : 'Your session is still open. Continue?',
        tone: 'brand' as const,
      };
    }
    if (today?.today && !today.today.isRestDay) {
      return {
        text: isId
          ? `Hari ini ${today.today.label}. Siap push?`
          : `Today is ${today.today.label}. Ready to push?`,
        tone: 'brand' as const,
      };
    }
    if (today?.today?.isRestDay) {
      return {
        text: isId ? 'Hari istirahat — recovery itu bagian dari latihan.' : 'Rest day — recovery is training.',
        tone: 'neutral' as const,
      };
    }
    const calories = journal?.totals.calories ?? 0;
    const target = journal?.target?.calories ?? 0;
    if (target > 0 && calories > 0 && calories < target * 0.4) {
      return {
        text: isId
          ? `Baru ${Math.round(calories)} kkal — masih jauh dari target.`
          : `Only ${Math.round(calories)} kcal so far — well under target.`,
        tone: 'neutral' as const,
      };
    }
    const first = insights?.insights?.[0];
    if (first) {
      return { text: first.title, tone: 'accent' as const };
    }
    return {
      text: isId ? 'Halo! Ada yang bisa kubantu hari ini?' : 'Hi! Anything I can help with today?',
      tone: 'neutral' as const,
    };
  }, [recovery, today, journal, insights, isId]);

  const toneRing = {
    brand: 'border-brand-400/30 bg-brand-400/[0.09] text-brand-100',
    accent: 'border-accent-400/30 bg-accent-400/[0.09] text-accent-200',
    warn: 'border-gold-400/30 bg-gold-400/[0.09] text-gold-200',
    neutral: 'border-white/[0.08] bg-white/[0.04] text-slate-300',
  };

  return (
    <button
      onClick={() => navigate('/ai-coach')}
      className={cn(
        'flex w-full items-center gap-2 rounded-2xl border px-3 py-2 text-left transition-colors hover:border-white/20',
        toneRing[message.tone],
        className,
      )}
    >
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-surface-950/40">
        <AppIcon name="ai" size={14} className="text-brand-300" />
      </span>
      <p className="min-w-0 flex-1 truncate text-[11.5px] leading-tight">{message.text}</p>
      <AppIcon name="forward" size={12} className="shrink-0 opacity-50" />
    </button>
  );
}