import { useMemo } from 'react';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Card, ProgressBar } from '@/components/ui';
import { useLocale, useT } from '@/store/ui';
import { cn } from '@/lib/utils';
import { Mascot3D, type MascotMood } from './Mascot3D';
import { DEFAULT_FOCUS_COLOR, getMascotTier, nextTierUnlockLevel, normalizeLevel } from './useMascotTier';

export interface MascotCardProps {
  level: number;
  progressPct?: number;
  xpToNextLevel?: number;
  compact?: boolean;
  /** Mood passed straight through to `Mascot3D`. Default 'idle'. */
  mood?: MascotMood;
  /** Tier-5 trim colour (active fitness focus colour). */
  focusColor?: string;
}

const MOOD_COPY: Record<MascotMood, { id: string; en: string }> = {
  idle: { id: 'Ketuk untuk menyapa · seret untuk memutar', en: 'Tap to say hi · drag to rotate' },
  speaking: { id: 'Sedang bicara', en: 'Talking' },
  thinking: { id: 'Sedang berpikir', en: 'Thinking' },
  hype: { id: 'Semangat!', en: 'Hyped up!' },
  recovery: { id: 'Waktunya pemulihan', en: 'Time to recover' },
  alert: { id: 'Fokus & waspada', en: 'Focused & alert' },
  happy: { id: 'Merasa senang!', en: 'Feeling good!' },
  flex: { id: 'Pose juara!', en: 'Flex pose!' },
  tired: { id: 'Butuh istirahat', en: 'Needs a rest' },
};

const TIER_TONE: Record<number, 'neutral' | 'brand' | 'accent' | 'warn'> = {
  1: 'neutral',
  2: 'brand',
  3: 'accent',
  4: 'warn',
  5: 'brand',
};

const TIER_GLOW: Record<number, 'brand' | 'accent' | 'amber'> = {
  1: 'brand',
  2: 'brand',
  3: 'accent',
  4: 'amber',
  5: 'brand',
};

export function MascotCard({
  level,
  progressPct = 0,
  xpToNextLevel,
  compact = false,
  mood = 'idle',
  focusColor = DEFAULT_FOCUS_COLOR,
}: MascotCardProps): JSX.Element {
  const t = useT();
  const locale = useLocale();

  const safeLevel = normalizeLevel(level);
  const tierInfo = useMemo(() => getMascotTier(safeLevel), [safeLevel]);
  const nextUnlock = useMemo(() => nextTierUnlockLevel(safeLevel), [safeLevel]);

  const tierLabel = tierInfo.label[locale];
  const outfitName = tierInfo.outfitName[locale];
  const clampedPct = Math.max(0, Math.min(100, Number.isFinite(progressPct) ? progressPct : 0));
  const mascotSize = compact ? 132 : 208;
  const hint = MOOD_COPY[mood];

  return (
    <Card glow={TIER_GLOW[tierInfo.tier] ?? 'brand'} accent className="overflow-hidden">
      <div className={cn('flex gap-3', compact ? 'flex-row items-center' : 'flex-col items-stretch sm:flex-row sm:items-center')}>
        {/* Mascot stage — orbit + tap-interact is owned by Mascot3D itself. */}
        <div className={cn('relative shrink-0 select-none self-center rounded-2xl', compact ? '' : 'sm:self-auto')}>
          <div
            className="pointer-events-none absolute inset-0 rounded-2xl opacity-70 blur-2xl"
            style={{ background: `radial-gradient(circle at 50% 62%, ${tierInfo.auraColor}33, transparent 68%)` }}
          />
          <div className="relative">
            <Mascot3D level={safeLevel} size={mascotSize} mood={mood} autoRotate focusColor={focusColor} />
          </div>
        </div>

        {/* Tier info */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={TIER_TONE[tierInfo.tier] ?? 'neutral'}>
              <AppIcon name="ai" size={12} className="h-3 w-3" />
              Tier {tierInfo.tier}
            </Badge>
            <Badge tone="neutral">{outfitName}</Badge>
          </div>

          <h3
            className={cn(
              'font-display font-bold uppercase leading-none tracking-wide text-white',
              compact ? 'mt-1.5 text-lg' : 'mt-2 text-2xl',
            )}
          >
            {tierLabel}
          </h3>

          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            {locale === 'id' ? 'Maskot tumbuh seiring levelmu.' : 'Your mascot grows with your level.'}
          </p>

          <div className="mt-2.5 flex items-end justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] uppercase tracking-wider text-slate-500">{t('common.level')}</span>
              <span className={cn('num leading-none text-white', compact ? 'text-lg' : 'text-2xl')}>{safeLevel}</span>
            </div>
            {typeof xpToNextLevel === 'number' && (
              <span className="num text-[11px] text-slate-500">
                {Math.max(0, Math.round(xpToNextLevel)).toLocaleString(locale === 'id' ? 'id-ID' : 'en-US')} XP
              </span>
            )}
          </div>

          <div className="mt-1.5">
            <ProgressBar
              value={clampedPct}
              height={compact ? 'h-1.5' : 'h-2'}
              barClassName={tierInfo.tier >= 3 ? 'bg-gradient-to-r from-brand-400 to-accent-400' : undefined}
            />
            <div className="mt-1 flex items-center justify-between text-[10px] text-slate-600">
              <span>{Math.round(clampedPct)}%</span>
              <span>
                {nextUnlock === null
                  ? locale === 'id'
                    ? 'Tier maksimal'
                    : 'Max tier'
                  : locale === 'id'
                    ? `Tier ${tierInfo.tier + 1} di Lv ${nextUnlock}`
                    : `Tier ${tierInfo.tier + 1} at Lv ${nextUnlock}`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {!compact && (
        <p className="mt-2.5 flex items-center gap-1.5 text-[10px] text-slate-600">
          <span className="glow-dot" aria-hidden="true" />
          {hint[locale]}
        </p>
      )}
    </Card>
  );
}
