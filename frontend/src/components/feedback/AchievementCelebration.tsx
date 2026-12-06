import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AppIcon } from '@/components/ui/AppIcon';
import { useUiStore } from '@/store/ui';
import { Button } from '@/components/ui';
import { LevelUpOverlay } from '@/features/mascot/LevelUpOverlay';
import { cn, DIFFICULTY_STYLES } from '@/lib/utils';
import type { TranslationKey } from '@/lib/i18n';

/**
 * Global reward popup. Any mutation that returns `unlockedAchievements` and/or
 * a `levelUp` can call `celebrate()`; this component renders it once, app-wide.
 *
 * When a level-up is included we show the cinematic 3D ascension
 * (`LevelUpOverlay`, Design Context §5.1) first — a user-driven Continue — then
 * fall through to the achievement cards. XP/achievement-only rewards keep the
 * original auto-dismissing popup.
 */
export function AchievementCelebration() {
  const celebration = useUiStore((s) => s.celebration);
  const clear = useUiStore((s) => s.clearCelebration);
  const t = useUiStore((s) => s.t);
  const qc = useQueryClient();
  // Tracks whether the level-up sequence for the current payload was dismissed.
  const [levelSeen, setLevelSeen] = useState(false);

  // A fresh payload restarts the sequence from the level-up step.
  useEffect(() => {
    if (celebration) setLevelSeen(false);
  }, [celebration]);

  const hasLevelUp = Boolean(celebration?.levelUp);
  const showingLevelUp = hasLevelUp && !levelSeen;

  useEffect(() => {
    if (!celebration) return;
    // While the level-up is on screen we wait for the user's Continue.
    if (showingLevelUp) return;
    const timer = setTimeout(() => {
      clear();
      qc.invalidateQueries({ queryKey: ['gamification'] });
      qc.invalidateQueries({ queryKey: ['achievements'] });
    }, 6000);
    return () => clearTimeout(timer);
  }, [celebration, clear, qc, showingLevelUp]);

  if (!celebration) return null;

  const { achievements, levelUp } = celebration;

  if (showingLevelUp && levelUp) {
    return (
      <LevelUpOverlay
        open
        level={levelUp.to}
        previousLevel={levelUp.from}
        onClose={() => {
          setLevelSeen(true);
          qc.invalidateQueries({ queryKey: ['gamification'] });
          qc.invalidateQueries({ queryKey: ['achievements'] });
          // Nothing else to show — dismiss the whole celebration.
          if (achievements.length === 0) clear();
        }}
      />
    );
  }

  // Level-up shown already with no achievements to follow.
  if (achievements.length === 0) return null;

  const totalXp = achievements.reduce((sum, a) => sum + a.xpReward, 0);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-6">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={clear} />
      <div className="relative w-full max-w-sm animate-pop-in text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-400/40 bg-brand-500/15 px-4 py-1.5 text-sm font-semibold text-brand-300">
          <AppIcon name="trophy" size={16} className="h-4 w-4" />
          ACHIEVEMENT
        </div>

        <div className="space-y-3">
          {achievements.map((a) => (
            <div key={a.name} className="card border-brand-400/25 bg-surface-900/95 p-5">
              <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-400/25 to-accent-500/25">
                <AppIcon name="trophy" size={32} className="h-8 w-8 text-brand-300" />
              </div>
              <p className="font-display text-lg font-bold text-white">{a.name}</p>
              <p className="mt-1 text-sm text-slate-400">{a.description}</p>
              <div className="mt-3 flex items-center justify-center gap-2">
                <span className="chip border-brand-400/30 bg-brand-400/10 text-brand-300">+{a.xpReward} XP</span>
                <span className={cn('chip capitalize', DIFFICULTY_STYLES[a.difficulty ?? 'easy'])}>
                  {t(`achievements.difficulty.${a.difficulty ?? 'easy'}` as TranslationKey)}
                </span>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-4 text-sm font-medium text-brand-300">
          +{totalXp} XP {achievements.length > 1 ? 'total' : ''}
        </p>

        <Button onClick={clear} className="mt-5 w-full" variant="secondary">
          {t('common.next')}
        </Button>
      </div>
    </div>
  );
}
