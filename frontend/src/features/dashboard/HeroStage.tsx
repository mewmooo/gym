import { Link, useNavigate } from 'react-router-dom';
import { AppIcon } from '@/components/ui/AppIcon';
import { ProgressBar } from '@/components/ui';
import { Avatar3D } from '@/features/avatar/Avatar3D';
import { getMascotTier } from '@/features/mascot/useMascotTier';
import { useLocale, useT, useUiStore } from '@/store/ui';
import { formatNumber } from '@/lib/utils';

export interface HeroStageProps {
  name: string;
  level: number;
  totalXp: number;
  progressPct: number;
  xpToNextLevel: number;
}

/**
 * Home hero stage (Design Context §6.1).
 *
 * A ~38vh full-bleed 3D avatar stage with a clean HUD overlay: greeting, global
 * level + XP, quick Wardrobe / AI Coach actions, and tier progress. The
 * character stands on a glowing pedestal and is drag-orbitable.
 */
export function HeroStage({ name, level, totalXp, progressPct, xpToNextLevel }: HeroStageProps) {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const setAiPanelOpen = useUiStore((s) => s.setAiPanelOpen);

  const tierInfo = getMascotTier(level);
  const pct = Math.max(0, Math.min(100, progressPct));
  const hour = new Date().getHours();
  const greeting =
    locale === 'en'
      ? hour < 12
        ? 'Good morning'
        : hour < 18
          ? 'Good afternoon'
          : 'Good evening'
      : hour < 12
        ? 'Selamat pagi'
        : hour < 18
          ? 'Selamat siang'
          : 'Selamat malam';

  const openAi = () => {
    setAiPanelOpen(true);
    navigate('/ai-coach');
  };

  return (
    <section
      className="relative -mx-4 overflow-hidden sm:mx-0 sm:rounded-3xl"
      style={{ height: 'clamp(300px, 40dvh, 380px)' }}
    >
      {/* Stage backdrop */}
      <div className="pointer-events-none absolute inset-0 bg-mesh-dark" />
      <div
        className="pointer-events-none absolute inset-0 bg-grid-faint opacity-50"
        style={{ maskImage: 'radial-gradient(ellipse at 50% 45%, #000 30%, transparent 78%)', WebkitMaskImage: 'radial-gradient(ellipse at 50% 45%, #000 30%, transparent 78%)' }}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-surface-950 via-surface-950/60 to-transparent" />
      <div
        className="pointer-events-none absolute left-1/2 top-[54%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60 blur-3xl"
        style={{ background: `radial-gradient(circle, ${tierInfo.auraColor}26, transparent 68%)` }}
      />

      {/* 3D avatar */}
      <div className="absolute inset-0 pb-6 pt-14">
        <Avatar3D fill level={level} framing="full" mood="idle" autoRotate interactive />
      </div>

      {/* HUD overlay */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-400">{greeting},</p>
            <h1 className="truncate font-display text-[24px] font-bold leading-tight tracking-tight text-white">{name}</h1>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <Link
              to="/profile/wardrobe"
              className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-surface-950/55 text-slate-200 backdrop-blur-md transition-colors hover:border-brand-400/50 hover:text-brand-200"
              aria-label={locale === 'id' ? 'Buka Wardrobe' : 'Open Wardrobe'}
            >
              <AppIcon name="crown" size={17} />
            </Link>
            <button
              onClick={openAi}
              className="grid h-9 w-9 place-items-center rounded-xl border border-brand-400/30 bg-brand-400/10 text-brand-200 backdrop-blur-md transition-colors hover:border-brand-400/60"
              aria-label={locale === 'id' ? 'Buka AI Coach' : 'Open AI Coach'}
            >
              <AppIcon name="ai" size={17} />
            </button>
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-surface-950/55 px-2.5 py-1.5 backdrop-blur-md">
              <span className="text-[9px] font-semibold uppercase tracking-widest text-slate-500">Lv</span>
              <span className="num font-display text-base font-bold leading-none text-white">{level}</span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-surface-950/50 px-2 py-0.5 text-[10px] font-medium text-slate-300 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: tierInfo.auraColor }} />
              Tier {tierInfo.tier} · {tierInfo.outfitName[locale]}
            </span>
            <span className="num text-[10px] font-medium text-slate-400">
              {formatNumber(totalXp)} XP
            </span>
          </div>
          <ProgressBar
            value={pct}
            height="h-1.5"
            barClassName={tierInfo.tier >= 3 ? 'bg-gradient-to-r from-brand-400 to-accent-400' : 'bg-gradient-to-r from-brand-400 to-brand-500'}
          />
          <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
            <span>{Math.round(pct)}%</span>
            <span>
              {xpToNextLevel > 0
                ? `${formatNumber(Math.max(0, Math.round(xpToNextLevel)))} XP → Lv ${level + 1}`
                : t('common.level')}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}