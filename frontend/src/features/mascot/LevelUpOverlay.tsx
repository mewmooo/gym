import { useEffect, useMemo, useRef, useState } from 'react';
import { AppIcon } from '@/components/ui/AppIcon';
import { Button } from '@/components/ui';
import { useLocale } from '@/store/ui';
import { cn } from '@/lib/utils';
import { Avatar3D } from '@/features/avatar/Avatar3D';
import { DEFAULT_FOCUS_COLOR, getMascotTier, normalizeLevel, tierForLevel } from './useMascotTier';

export interface LevelUpOverlayProps {
  /** Whether the celebration is visible. */
  open: boolean;
  /** The new level the user just reached. */
  level: number;
  /** The level the user had before the XP gain. */
  previousLevel: number;
  /** Close handler (also fired by Escape / backdrop / Continue). */
  onClose: () => void;
  /** XP earned for this level-up, if known — shown as "+N XP". */
  xpGained?: number;
  /** Tier-5 trim colour (active fitness focus colour). Defaults to brand cyan. */
  focusColor?: string;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Full-screen level-up / upgrade celebration.
 *
 * Sequence:
 *  1. Aura glow sweep over the mascot (skipped under reduced motion).
 *  2. After ~900ms, if the tier changed, reveal "Tier baru: <name>" and the
 *     newly unlocked outfit with a highlight.
 *
 * Accessible: `role="dialog"`, `aria-modal`, focus moves to Continue on open,
 * and Escape closes.
 */
export function LevelUpOverlay({
  open,
  level,
  previousLevel,
  onClose,
  xpGained,
  focusColor = DEFAULT_FOCUS_COLOR,
}: LevelUpOverlayProps): JSX.Element | null {
  const locale = useLocale();
  const reducedMotion = usePrefersReducedMotion();
  const continueRef = useRef<HTMLButtonElement | null>(null);
  const [showTier, setShowTier] = useState(false);

  const safeLevel = normalizeLevel(level);
  const tierInfo = useMemo(() => getMascotTier(safeLevel), [safeLevel]);
  const tierChanged = useMemo(
    () => tierForLevel(safeLevel) !== tierForLevel(normalizeLevel(previousLevel)),
    [safeLevel, previousLevel],
  );

  // Escape closes; focus the primary action on open.
  useEffect(() => {
    if (!open) return;
    continueRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Step 2 — the tier reveal waits for the aura sweep to land.
  useEffect(() => {
    if (!open) {
      setShowTier(false);
      return;
    }
    if (!tierChanged || reducedMotion) {
      setShowTier(true);
      return;
    }
    setShowTier(false);
    const timer = window.setTimeout(() => setShowTier(true), 900);
    return () => window.clearTimeout(timer);
  }, [open, tierChanged, reducedMotion]);

  if (!open) return null;

  const fromLabel = locale === 'id' ? `dari level ${normalizeLevel(previousLevel)}` : `from level ${normalizeLevel(previousLevel)}`;
  const xp = typeof xpGained === 'number' && xpGained > 0 ? Math.round(xpGained) : null;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center p-6">
      <div className="absolute inset-0 bg-black/85 backdrop-blur-sm animate-fade-in" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="levelup-title"
        className={cn(
          'relative w-full max-w-sm text-center',
          reducedMotion ? 'animate-fade-in' : 'animate-pop-in',
        )}
      >
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand-400/40 bg-brand-500/15 px-4 py-1.5 text-sm font-semibold text-brand-300">
          <AppIcon name="ai" size={16} className="h-4 w-4" />
          {locale === 'id' ? 'NAIK LEVEL!' : 'LEVEL UP!'}
        </div>

        {/* Mascot + aura sweep */}
        <div className="relative mx-auto grid h-[230px] w-[230px] place-items-center">
          <div
            className="pointer-events-none absolute inset-0 rounded-full opacity-80 blur-2xl"
            style={{ background: `radial-gradient(circle at 50% 58%, ${tierInfo.auraColor}55, transparent 70%)` }}
          />
          {!reducedMotion && (
            <div
              className="pointer-events-none absolute inset-2 rounded-full border-2 animate-aura-sweep"
              style={{ borderColor: tierInfo.auraColor, boxShadow: `0 0 40px 4px ${tierInfo.auraColor}66` }}
              aria-hidden="true"
            />
          )}
          <Avatar3D level={safeLevel} size={230} framing="half" mood="hype" autoRotate interactive={false} focusColor={focusColor} />
        </div>

        {/* New level */}
        <div className="mt-4 rounded-2xl border border-accent-400/30 bg-gradient-to-br from-accent-500/20 to-brand-500/10 p-5">
          <p id="levelup-title" className="text-xs uppercase tracking-widest text-accent-400">
            {locale === 'id' ? 'Level baru' : 'New level'}
          </p>
          <p className="mt-1 font-display text-4xl font-bold text-white">{safeLevel}</p>
          <p className="mt-1 text-xs text-slate-400">{fromLabel}</p>
          {xp !== null && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300">
              <AppIcon name="bolt" size={14} className="h-3.5 w-3.5" />+{xp.toLocaleString(locale === 'id' ? 'id-ID' : 'en-US')} XP
            </p>
          )}
        </div>

        {/* Step 2 — tier / outfit upgrade */}
        {tierChanged && (
          <div
            className={cn(
              'mt-3 overflow-hidden rounded-2xl border border-brand-400/30 bg-surface-900/90 p-4 transition-all duration-500 ease-out-expo',
              showTier ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
            )}
            aria-live="polite"
          >
            <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-400">
              {locale === 'id' ? 'Tier baru' : 'New tier'}
            </p>
            <p className="mt-1 font-display text-xl font-bold text-white">
              {tierInfo.tier}. {tierInfo.label[locale]}
            </p>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
              <AppIcon name="star" size={12} className="h-3 w-3 text-brand-300" />
              {tierInfo.outfitName[locale]}
            </div>
          </div>
        )}

        <Button ref={continueRef} onClick={onClose} className="mt-5 w-full" variant="primary">
          {locale === 'id' ? 'Lanjut' : 'Continue'}
        </Button>
      </div>
    </div>
  );
}
