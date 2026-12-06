import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, type IconName } from '@/components/ui/AppIcon';
import { Badge, Button, Card, EmptyState, Modal, ProgressBar, SectionHeader } from '@/components/ui';
import { ProgressRing } from '@/components/ui/ProgressRing';
import {
  useAvatar,
  useCurrentFocus,
  useFocuses,
  useGamification,
  useGoals,
  useMe,
  useSwitchFocus,
  useUpdateAvatar,
  useUpdatePreferences,
} from '@/hooks/queries';
import { useLocale, useT } from '@/store/ui';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import {
  getMascotTier,
  normalizeLevel,
  TIER_RANGES,
  MASCOT_OUTFITS,
  MASCOT_TIER_COLORS,
  muscleScaleForLevel,
  MAX_MUSCLE_SCALE,
} from '@/features/mascot/useMascotTier';
import { Avatar3D } from '@/features/avatar/Avatar3D';
import type {
  AvatarBodyType,
  AvatarHairColor,
  AvatarHairStyle,
  AvatarOutfit,
  AvatarSkinTone,
  AvatarCustomization,
} from '@/types';

type LocalizedLabel = { id: string; en: string };

// ── Tabs (segmented control) ──────────────────────────────────────────────────
//
// Screen §6.5: Physique Tier Progress · Outfit Wardrobe · Fitness Focus · Goals
// · Privacy. Labels are kept local (id/en) like the rest of the wardrobe copy so
// no new i18n keys are required.

type TabId = 'physique' | 'outfits' | 'focus' | 'goals' | 'privacy';

const TABS: ReadonlyArray<{ id: TabId; label: LocalizedLabel; icon: IconName }> = [
  { id: 'physique', label: { id: 'Progres Fisik', en: 'Physique Tier Progress' }, icon: 'crown' },
  { id: 'outfits', label: { id: 'Lemari Outfit', en: 'Outfit Wardrobe' }, icon: 'body' },
  { id: 'focus', label: { id: 'Fokus Latihan', en: 'Fitness Focus' }, icon: 'bolt' },
  { id: 'goals', label: { id: 'Tujuan', en: 'Goals' }, icon: 'target' },
  { id: 'privacy', label: { id: 'Privasi', en: 'Privacy' }, icon: 'shield' },
];

// ── Physique tier ladder ──────────────────────────────────────────────────────
//
// Boundaries come straight from the shared tier model so the ladder always
// matches the mascot's progression. Tier 5 is open-ended.

interface TierStep {
  tier: number;
  min: number;
  max: number;
  label: LocalizedLabel;
  auraColor: string;
}

const TIER_STEPS: TierStep[] = TIER_RANGES.map((range) => {
  const info = getMascotTier(range.min);
  return { tier: info.tier, min: info.min, max: info.max, label: info.label, auraColor: info.auraColor };
});

// ── Outfit catalogue (mirrors the 5 mascot outfits) ───────────────────────────

interface OutfitDef {
  slug: AvatarOutfit;
  name: LocalizedLabel;
  color: string;
  /** Minimum level required to equip; tracks the matching tier. */
  unlockLevel: number;
}

// Names come from the canonical mascot catalogue so the wardrobe and the 3D
// character can never drift apart (Design Context §2.3).
const OUTFIT_SLUGS: ReadonlyArray<AvatarOutfit> = ['casual', 'gym', 'techwear', 'pro', 'cyber'];

const OUTFIT_DEFS: ReadonlyArray<Omit<OutfitDef, 'unlockLevel'>> = MASCOT_OUTFITS.map((outfit, i) => ({
  slug: OUTFIT_SLUGS[i],
  name: outfit,
  color: MASCOT_TIER_COLORS[i],
}));

const OUTFITS: ReadonlyArray<OutfitDef> = OUTFIT_DEFS.map((outfit, index) => ({
  ...outfit,
  unlockLevel: TIER_STEPS[index]?.min ?? index + 1,
}));

// ── Base avatar customization options ─────────────────────────────────────────

const BODY_TYPES: ReadonlyArray<{ value: AvatarBodyType; label: LocalizedLabel; icon: IconName }> = [
  { value: 'neutral', label: { id: 'Netral', en: 'Neutral' }, icon: 'userCircle' },
  { value: 'feminine', label: { id: 'Feminin', en: 'Feminine' }, icon: 'heart' },
  { value: 'masculine', label: { id: 'Maskulin', en: 'Masculine' }, icon: 'bolt' },
];

const SKIN_TONES: ReadonlyArray<{ value: AvatarSkinTone; color: string; label: LocalizedLabel }> = [
  { value: 'light', color: '#f1c9a5', label: { id: 'Terang', en: 'Light' } },
  { value: 'medium', color: '#d0966d', label: { id: 'Sedang', en: 'Medium' } },
  { value: 'tan', color: '#b67b4e', label: { id: 'Sawo Matang', en: 'Tan' } },
  { value: 'deep', color: '#7a4a2b', label: { id: 'Gelap', en: 'Deep' } },
];

const HAIR_STYLES: ReadonlyArray<{ value: AvatarHairStyle; label: LocalizedLabel }> = [
  { value: 'short', label: { id: 'Pendek', en: 'Short' } },
  { value: 'medium', label: { id: 'Sedang', en: 'Medium' } },
  { value: 'long', label: { id: 'Panjang', en: 'Long' } },
  { value: 'bun', label: { id: 'Sanggul', en: 'Bun' } },
  { value: 'buzz', label: { id: 'Cepak', en: 'Buzz' } },
];

const HAIR_COLORS: ReadonlyArray<{ value: AvatarHairColor; color: string; label: LocalizedLabel }> = [
  { value: 'black', color: '#1b1b1f', label: { id: 'Hitam', en: 'Black' } },
  { value: 'brown', color: '#5b3a26', label: { id: 'Cokelat', en: 'Brown' } },
  { value: 'blonde', color: '#d9b56b', label: { id: 'Pirang', en: 'Blonde' } },
  { value: 'auburn', color: '#8a3b2a', label: { id: 'Merah Tua', en: 'Auburn' } },
  { value: 'silver', color: '#c7ccd6', label: { id: 'Perak', en: 'Silver' } },
];

const DEFAULT_AVATAR: AvatarCustomization = {
  bodyType: 'neutral',
  skinTone: 'medium',
  hairStyle: 'short',
  hairColor: 'black',
  equippedOutfit: 'casual',
};

// ── Segmented control ─────────────────────────────────────────────────────────

function SegmentedTabs({
  value,
  onChange,
  locale,
}: {
  value: TabId;
  onChange: (id: TabId) => void;
  locale: 'id' | 'en';
}) {
  return (
    <div
      role="tablist"
      aria-label={locale === 'id' ? 'Bagian wardrobe' : 'Wardrobe sections'}
      className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {TABS.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-all duration-200',
              active
                ? 'border-brand-400/45 bg-brand-400/12 text-brand-200 shadow-glow'
                : 'border-white/[0.08] bg-white/[0.025] text-slate-400 hover:border-white/20 hover:text-slate-200',
            )}
          >
            <AppIcon name={tab.icon} size={15} className="h-[15px] w-[15px]" />
            <span className="whitespace-nowrap">{tab.label[locale]}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── Physique tab ──────────────────────────────────────────────────────────────

function TierLadder({ level, locale, t }: { level: number; locale: 'id' | 'en'; t: ReturnType<typeof useT> }) {
  return (
    <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
      {TIER_STEPS.map((step) => {
        const done = level > step.max;
        const isCurrent = level >= step.min && level <= step.max;
        const locked = level < step.min;
        return (
          <div key={step.tier} className="flex min-w-[58px] flex-1 flex-col items-center gap-1.5">
            <div
              className={cn(
                'grid h-9 w-9 place-items-center rounded-full border text-xs font-bold transition-colors',
                done && 'border-brand-400/50 bg-brand-400/15 text-brand-300',
                isCurrent && 'border-accent-400/60 bg-accent-500/20 text-accent-300 shadow-glow-accent',
                locked && 'border-white/[0.08] bg-white/[0.03] text-slate-600',
              )}
            >
              {done ? (
                <AppIcon name="check" size={16} className="h-4 w-4" />
              ) : locked ? (
                <AppIcon name="lock" size={15} className="h-3.5 w-3.5" />
              ) : (
                <span className="num">{step.tier}</span>
              )}
            </div>
            <p
              className={cn(
                'w-full truncate text-center text-[11px] font-semibold',
                isCurrent ? 'text-white' : done ? 'text-slate-300' : 'text-slate-600',
              )}
            >
              {step.label[locale]}
            </p>
            <p className="text-center text-[10px] leading-none text-slate-600">
              {Number.isFinite(step.max) ? `${step.min}–${step.max}` : `${step.min}+`}
            </p>
            {isCurrent ? (
              <span className="rounded-full bg-accent-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-accent-300">
                {t('wardrobe.current')}
              </span>
            ) : locked ? (
              <span className="num text-[9px] text-slate-600">Lv {step.min}</span>
            ) : (
              <span className="h-[15px]" aria-hidden="true" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function PhysiqueTab({ level, locale, t }: { level: number; locale: 'id' | 'en'; t: ReturnType<typeof useT> }) {
  const tier = useMemo(() => getMascotTier(level), [level]);

  const currentStep = useMemo(
    () => TIER_STEPS.find((step) => level >= step.min && level <= step.max) ?? TIER_STEPS[TIER_STEPS.length - 1],
    [level],
  );
  const nextStep = useMemo(() => TIER_STEPS.find((step) => step.min > level) ?? null, [level]);

  const growthPct = ((muscleScaleForLevel(level) - 1) / (MAX_MUSCLE_SCALE - 1)) * 100;

  const nextOutfit = useMemo(() => OUTFITS.find((o) => o.unlockLevel > level) ?? null, [level]);

  return (
    <div className="space-y-4">
      <Card>
        <SectionHeader
          title={t('wardrobe.physique')}
          icon={<AppIcon name="crown" size={16} className="h-4 w-4 text-gold-400" />}
        />
        <TierLadder level={level} locale={locale} t={t} />
      </Card>

      {/* How close to the next muscle upgrade + outfit unlock */}
      <Card>
        <div className="flex items-center gap-4">
          <ProgressRing
            value={growthPct}
            tone="accent"
            size={82}
            stroke={7}
            center={`${Math.round(growthPct)}%`}
            caption={locale === 'id' ? 'Otot' : 'Muscle'}
            ariaLabel={
              locale === 'id'
                ? `Pertumbuhan otot ${Math.round(growthPct)} persen`
                : `Muscle growth ${Math.round(growthPct)} percent`
            }
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {locale === 'id' ? 'Peningkatan Otot' : 'Muscle Progression'}
            </p>
            <p className="mt-0.5 text-sm text-slate-300">
              {locale === 'id' ? 'Kekuatan fisik saat ini' : 'Current physique strength'}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {locale === 'id'
                ? 'Tumbuh mulus setiap level, hingga maksimal +45%.'
                : 'Grows smoothly every level, up to +45% max.'}
            </p>
          </div>
        </div>

        <div className="mt-4 border-t border-white/[0.06] pt-3">
          {nextStep ? (
            <>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <p className="text-xs text-slate-400">
                  <span className="num font-semibold text-white">{nextStep.min - level}</span>{' '}
                  {t('wardrobe.levelsToNext')}{' '}
                  <span className="font-semibold text-accent-300">{nextStep.label[locale]}</span>
                </p>
                <span className="num text-[11px] text-slate-500">
                  Lv {level} / {nextStep.min}
                </span>
              </div>
              <ProgressBar
                value={level - currentStep.min}
                max={Math.max(1, nextStep.min - currentStep.min)}
                barClassName="bg-gradient-to-r from-brand-400 to-accent-400"
              />
            </>
          ) : (
            <>
              <div className="mb-2 flex items-center gap-1.5">
                <AppIcon name="crown" size={14} className="h-3.5 w-3.5 text-gold-400" />
                <p className="text-xs font-semibold text-gold-300">{t('wardrobe.maxTier')}</p>
              </div>
              <ProgressBar value={1} max={1} barClassName="bg-gradient-to-r from-brand-400 via-accent-400 to-gold-400" />
            </>
          )}
        </div>
      </Card>

      {/* Outfit unlock level */}
      <Card>
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-500/12">
            <AppIcon name={nextOutfit ? 'lock' : 'star'} size={18} className="h-[18px] w-[18px] text-gold-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {locale === 'id' ? 'Outfit Berikutnya' : 'Next Outfit'}
            </p>
            {nextOutfit ? (
              <p className="mt-0.5 truncate text-sm font-semibold text-white">
                {nextOutfit.name[locale]}
                <span className="ml-2 text-[11px] font-medium text-slate-500">
                  {t('wardrobe.unlockAt')} <span className="num">{nextOutfit.unlockLevel}</span>
                </span>
              </p>
            ) : (
              <p className="mt-0.5 truncate text-sm font-semibold text-gold-300">
                {locale === 'id' ? 'Semua outfit terbuka' : 'All outfits unlocked'}
              </p>
            )}
          </div>
          <Badge tone="warn">
            <span className="num">{tier.outfitUnlock}</span>
          </Badge>
        </div>
        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {OUTFITS.map((outfit) => {
            const unlocked = level >= outfit.unlockLevel;
            return (
              <div
                key={outfit.slug}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl border p-1.5 text-center transition-colors',
                  unlocked ? 'border-white/[0.09] bg-white/[0.025]' : 'border-white/[0.05] bg-white/[0.012] opacity-60',
                )}
                title={outfit.name[locale]}
              >
                <span
                  className={cn('h-6 w-full rounded-md', !unlocked && 'grayscale')}
                  style={{ background: `linear-gradient(145deg, ${outfit.color}, ${outfit.color}55)` }}
                />
                <span className={cn('num text-[10px]', unlocked ? 'text-slate-300' : 'text-slate-600')}>
                  {outfit.unlockLevel}
                </span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

// ── Outfit tab (+ base avatar customization) ──────────────────────────────────

function OutfitTab({
  level,
  locale,
  t,
  current,
  equip,
  pending,
}: {
  level: number;
  locale: 'id' | 'en';
  t: ReturnType<typeof useT>;
  current: AvatarCustomization;
  equip: (patch: Partial<AvatarCustomization>) => void;
  pending: boolean;
}) {
  return (
    <div className="space-y-4">
      <Card>
        <SectionHeader
          title={t('wardrobe.outfits')}
          icon={<AppIcon name="body" size={16} className="h-4 w-4 text-brand-400" />}
        />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {OUTFITS.map((outfit) => {
            const locked = level < outfit.unlockLevel;
            const equipped = current.equippedOutfit === outfit.slug;
            return (
              <button
                key={outfit.slug}
                type="button"
                disabled={locked || pending}
                aria-pressed={equipped}
                aria-label={`${outfit.name[locale]} — ${locked ? t('wardrobe.locked') : equipped ? t('wardrobe.equipped') : t('wardrobe.equip')}`}
                onClick={() => equip({ equippedOutfit: outfit.slug })}
                className={cn(
                  'group relative flex min-h-[44px] flex-col gap-2 rounded-2xl border p-2.5 text-left transition-all duration-200',
                  locked
                    ? 'cursor-not-allowed border-white/[0.06] bg-white/[0.015]'
                    : equipped
                      ? 'border-brand-400/50 bg-brand-400/10'
                      : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20 active:scale-[0.98]',
                )}
              >
                <div
                  className={cn('relative h-14 w-full overflow-hidden rounded-xl', locked && 'grayscale')}
                  style={{ background: `linear-gradient(145deg, ${outfit.color}, ${outfit.color}55)` }}
                >
                  <span className="absolute -right-3 -top-3 h-10 w-10 rounded-full bg-white/20 blur-md" />
                  {locked && (
                    <span className="absolute inset-0 grid place-items-center bg-surface-950/55">
                      <AppIcon name="lock" size={20} className="h-5 w-5 text-slate-300" />
                    </span>
                  )}
                  {equipped && !locked && (
                    <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-brand-400 text-surface-950">
                      <AppIcon name="check" size={13} className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <p className={cn('truncate text-xs font-semibold', locked ? 'text-slate-500' : 'text-slate-200')}>
                    {outfit.name[locale]}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-slate-500">
                    {locked ? `${t('wardrobe.unlockAt')} ${outfit.unlockLevel}` : `Lv ${outfit.unlockLevel}+`}
                  </p>
                </div>

                {!locked && (
                  <span
                    className={cn(
                      'text-[10px] font-semibold',
                      equipped ? 'text-brand-300' : 'text-slate-500 group-hover:text-slate-300',
                    )}
                  >
                    {equipped ? t('wardrobe.equipped') : t('wardrobe.equip')}
                  </span>
                )}
                {locked && (
                  <Badge tone="neutral" className="w-fit px-1.5 py-0 text-[9px]">
                    {t('wardrobe.locked')}
                  </Badge>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionHeader
          title={t('wardrobe.customize')}
          icon={<AppIcon name="userCircle" size={16} className="h-4 w-4 text-accent-400" />}
        />

        <div className="space-y-4">
          {/* Body type */}
          <div>
            <p className="label">{t('wardrobe.bodyType')}</p>
            <div className="grid grid-cols-3 gap-2">
              {BODY_TYPES.map((option) => {
                const active = current.bodyType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    disabled={pending}
                    onClick={() => equip({ bodyType: option.value })}
                    className={cn(
                      'flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition-colors',
                      active
                        ? 'border-brand-400/50 bg-brand-400/10 text-brand-200'
                        : 'border-white/[0.08] text-slate-400 hover:border-white/20',
                    )}
                  >
                    <AppIcon name={option.icon} size={14} className="h-3.5 w-3.5" />
                    {option.label[locale]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Skin tone */}
          <div>
            <p className="label">{t('wardrobe.skinTone')}</p>
            <div className="flex flex-wrap gap-2.5">
              {SKIN_TONES.map((option) => {
                const active = current.skinTone === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.label[locale]}
                    aria-pressed={active}
                    disabled={pending}
                    onClick={() => equip({ skinTone: option.value })}
                    className={cn(
                      'grid h-11 w-11 place-items-center rounded-full border-2 transition-transform active:scale-95',
                      active ? 'border-brand-400 ring-2 ring-brand-400/30' : 'border-white/15 hover:border-white/40',
                    )}
                    style={{ background: option.color }}
                  >
                    {active && <AppIcon name="check" size={15} className="h-3.5 w-3.5 text-surface-950/70" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hair style */}
          <div>
            <p className="label">{t('wardrobe.hairStyle')}</p>
            <div className="flex flex-wrap gap-2">
              {HAIR_STYLES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={current.hairStyle === option.value}
                  disabled={pending}
                  onClick={() => equip({ hairStyle: option.value })}
                  className={cn(
                    'min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors',
                    current.hairStyle === option.value
                      ? 'border-brand-400/50 bg-brand-400/10 text-brand-200'
                      : 'border-white/[0.08] text-slate-400 hover:border-white/20',
                  )}
                >
                  {option.label[locale]}
                </button>
              ))}
            </div>
          </div>

          {/* Hair color */}
          <div>
            <p className="label">{t('wardrobe.hairColor')}</p>
            <div className="flex flex-wrap gap-2.5">
              {HAIR_COLORS.map((option) => {
                const active = current.hairColor === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.label[locale]}
                    aria-pressed={active}
                    disabled={pending}
                    onClick={() => equip({ hairColor: option.value })}
                    className={cn(
                      'grid h-11 w-11 place-items-center rounded-full border-2 transition-transform active:scale-95',
                      active ? 'border-brand-400 ring-2 ring-brand-400/30' : 'border-white/15 hover:border-white/40',
                    )}
                    style={{ background: option.color }}
                  >
                    {active && <AppIcon name="check" size={15} className="h-3.5 w-3.5 text-white/80" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ── Fitness focus tab ─────────────────────────────────────────────────────────

function FocusTab({ locale, t }: { locale: 'id' | 'en'; t: ReturnType<typeof useT> }) {
  const { data: focus } = useCurrentFocus();
  const { data: focuses } = useFocuses();
  const switchFocus = useSwitchFocus();

  return (
    <Card>
      <SectionHeader
        title={t('profile.focus')}
        icon={<AppIcon name="bolt" size={16} className="h-4 w-4 text-accent-400" />}
      />
      <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2">
        <AppIcon name="warning" size={14} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
        <p className="text-[11px] leading-relaxed text-amber-200/90">{t('workout.archiveWarning')}</p>
      </div>
      <div className="space-y-1.5">
        {(focuses ?? []).map((f) => {
          const active = focus?.current?.slug === f.slug;
          return (
            <button
              key={f.slug}
              type="button"
              onClick={() => switchFocus.mutate(f.slug)}
              disabled={switchFocus.isPending || active}
              aria-pressed={active}
              className={cn(
                'flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors',
                active ? 'border-brand-400/40 bg-brand-400/10' : 'border-white/[0.07] hover:border-white/20',
              )}
            >
              <div className="min-w-0">
                <p className={cn('truncate text-sm font-medium', active ? 'text-brand-300' : 'text-slate-200')}>
                  {f.name}
                </p>
                <p className="truncate text-[10px] text-slate-500">{f.description}</p>
              </div>
              {active ? (
                <Badge tone="brand">
                  <AppIcon name="check" size={12} className="h-3 w-3" />
                  {t('goals.active')}
                </Badge>
              ) : switchFocus.isPending && switchFocus.variables === f.slug ? (
                <Badge tone="neutral">{t('common.loading')}</Badge>
              ) : (
                <AppIcon name="forward" size={16} className="h-4 w-4 shrink-0 text-slate-600" />
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[10px] leading-relaxed text-slate-600">
        {locale === 'id'
          ? 'Mengganti fokus akan mengarsipkan program lama, tetapi riwayat dan pencapaian Anda tetap tersimpan.'
          : 'Switching focus archives the old program, but your history and achievements are preserved.'}
      </p>
    </Card>
  );
}

// ── Goals tab ─────────────────────────────────────────────────────────────────

function GoalsTab({ locale, t }: { locale: 'id' | 'en'; t: ReturnType<typeof useT> }) {
  const navigate = useNavigate();
  const { data: goals, isLoading } = useGoals();

  return (
    <Card>
      <SectionHeader
        title={t('goals.title')}
        icon={<AppIcon name="target" size={16} className="h-4 w-4 text-brand-400" />}
        action={
          <button
            type="button"
            onClick={() => navigate('/progress')}
            className="btn-ghost min-h-0 px-2 py-1 text-[11px] font-semibold text-brand-300"
          >
            {locale === 'id' ? 'Lihat semua' : 'View all'}
            <AppIcon name="forward" size={13} className="h-3.5 w-3.5" />
          </button>
        }
      />

      {isLoading ? (
        <div className="space-y-2">
          <div className="skeleton h-12" />
          <div className="skeleton h-12" />
        </div>
      ) : goals && goals.length > 0 ? (
        <div className="space-y-2">
          {goals.slice(0, 4).map((goal) => {
            const pct =
              goal.targetValue && goal.targetValue > 0
                ? Math.min(100, Math.max(0, (goal.currentValue / goal.targetValue) * 100))
                : goal.status === 'achieved'
                  ? 100
                  : 0;
            return (
              <div key={goal.id} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-slate-200">{goal.title}</p>
                  <Badge tone={goal.status === 'achieved' ? 'brand' : 'neutral'}>
                    {goal.status === 'achieved' ? t('goals.achieved') : t('goals.active')}
                  </Badge>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <ProgressBar
                    value={pct}
                    barClassName="bg-gradient-to-r from-brand-400 to-accent-400"
                    className="flex-1"
                  />
                  <span className="num shrink-0 text-[11px] text-slate-400">
                    {goal.currentValue}
                    {goal.targetValue ? ` / ${goal.targetValue}` : ''}
                    {goal.unit ? ` ${goal.unit}` : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          compact
          icon={<AppIcon name="target" size={20} className="h-5 w-5" />}
          title={t('goals.noGoals')}
          description={locale === 'id' ? 'Tetapkan tujuan untuk melacak kemajuan Anda.' : 'Set goals to track your progress.'}
          action={
            <Button size="sm" onClick={() => navigate('/progress')}>
              {locale === 'id' ? 'Buat Tujuan' : 'Set a Goal'}
            </Button>
          }
        />
      )}
    </Card>
  );
}

// ── Privacy tab ───────────────────────────────────────────────────────────────

function PrivacyTab({ locale, t }: { locale: 'id' | 'en'; t: ReturnType<typeof useT> }) {
  const navigate = useNavigate();
  const { data: me } = useMe();
  const updatePrefs = useUpdatePreferences();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const aiUsage = me?.preferences?.aiDataUsage ?? false;

  return (
    <>
      <Card>
        <SectionHeader
          title={t('profile.privacy')}
          icon={<AppIcon name="shield" size={16} className="h-4 w-4 text-brand-400" />}
        />

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <AppIcon name="ai" size={16} className="h-4 w-4 shrink-0 text-slate-500" />
              <div className="min-w-0">
                <p className="text-sm text-slate-300">{t('profile.aiUsage')}</p>
                <p className="text-[10px] text-slate-600">{t('profile.aiUsageDesc')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => updatePrefs.mutate({ aiDataUsage: !aiUsage })}
              disabled={updatePrefs.isPending}
              className={cn(
                'relative h-6 w-11 shrink-0 rounded-full transition-colors',
                aiUsage ? 'bg-brand-500' : 'bg-white/10',
              )}
              role="switch"
              aria-checked={aiUsage}
              aria-label={t('profile.aiUsage')}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform',
                  aiUsage ? 'translate-x-[22px]' : 'translate-x-0.5',
                )}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate('/profile/ai-memory')}
            className="flex min-h-[44px] w-full items-center gap-2.5 border-t border-white/[0.05] pt-3 text-left"
          >
            <AppIcon name="brain" size={16} className="h-4 w-4 shrink-0 text-accent-400" />
            <span className="flex-1 text-sm text-slate-300">{t('profile.memories')}</span>
            <AppIcon name="forward" size={16} className="h-4 w-4 shrink-0 text-slate-600" />
          </button>

          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="flex min-h-[44px] w-full items-center gap-2.5 border-t border-white/[0.05] pt-3 text-left text-sm text-danger-400 transition-colors hover:text-danger-300"
          >
            <AppIcon name="delete" size={16} className="h-4 w-4 shrink-0" />
            {t('profile.deleteData')}
          </button>
        </div>

        <p className="mt-3 text-[10px] leading-relaxed text-slate-600">{t('profile.privacyNote')}</p>
      </Card>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={t('profile.deleteData')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setDeleteOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              loading={deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  await api.delete('/profile/data');
                  setDeleteOpen(false);
                } finally {
                  setDeleting(false);
                }
              }}
            >
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-400">{t('profile.deleteDataDesc')}</p>
        <p className="mt-2 text-xs font-medium text-danger-400">{t('profile.deleteAccountWarning')}</p>
      </Modal>
    </>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function WardrobePage() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const { data: gamification } = useGamification();
  const { data: avatar } = useAvatar();
  const updateAvatar = useUpdateAvatar();

  const [tab, setTab] = useState<TabId>('physique');

  const level = normalizeLevel(gamification?.currentLevel ?? 1);
  const progressPct = gamification?.progressPct ?? 0;

  const tier = useMemo(() => getMascotTier(level), [level]);
  const current = avatar ?? DEFAULT_AVATAR;
  const equippedDef = OUTFITS.find((o) => o.slug === current.equippedOutfit) ?? OUTFITS[0];

  const equip = (patch: Partial<AvatarCustomization>) => {
    updateAvatar.mutate(patch);
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3 pt-1">
        <button
          onClick={() => navigate('/profile')}
          className="btn-ghost -ml-1 shrink-0 p-2"
          aria-label={t('common.back')}
        >
          <AppIcon name="back" size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">{t('wardrobe.title')}</h1>
          <p className="truncate text-xs text-slate-500">
            {tier.label[locale]} · {equippedDef.name[locale]}
          </p>
        </div>
        <Badge tone="accent">
          Lv <span className="num">{level}</span>
        </Badge>
      </div>

      {/* 3D stage — full body, rotatable 360° */}
      <Card accent className="relative overflow-hidden p-0">
        <div className="pointer-events-none absolute inset-0 bg-mesh-dark opacity-60" />

        {/* HUD overlay */}
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2.5 rounded-2xl border border-white/10 bg-surface-950/60 px-2.5 py-2 backdrop-blur-md">
          <ProgressRing value={progressPct} size={44} stroke={4} tone="brand" />
          <div className="min-w-0">
            <p className="text-[9px] uppercase tracking-wider text-slate-500">{t('wardrobe.globalLevel')}</p>
            <p className="font-display text-sm font-bold leading-tight text-white">{tier.label[locale]}</p>
            <p className="truncate text-[10px] text-slate-500">{tier.outfitName[locale]}</p>
          </div>
        </div>

        <div
          className="pointer-events-none absolute right-3 top-3 z-10 rounded-full border border-white/10 bg-surface-950/60 px-2.5 py-1 text-[10px] font-semibold text-slate-300 backdrop-blur-md"
          aria-hidden="true"
        >
          <span className="num">{tier.tier}</span> / 5
        </div>

        {/* Glowing pedestal + character */}
        <div className="relative mx-auto h-[340px] w-full max-w-sm sm:h-[420px]">
          <div
            className="pointer-events-none absolute bottom-10 left-1/2 h-4 w-64 -translate-x-1/2 rounded-[50%] blur-md"
            style={{ background: `linear-gradient(90deg, transparent, ${tier.auraColor}66, transparent)` }}
          />
          <div
            className="pointer-events-none absolute bottom-4 left-1/2 h-12 w-72 -translate-x-1/2 rounded-[50%] opacity-70 blur-2xl"
            style={{ background: `radial-gradient(closest-side, ${tier.auraColor}55, transparent)` }}
          />
          <Avatar3D level={level} framing="full" fill interactive autoRotate className="relative" bodyType={current.bodyType} skinTone={current.skinTone} hairStyle={current.hairStyle} hairColor={current.hairColor} />
        </div>

        <p className="relative flex items-center justify-center gap-1.5 pb-3 text-[10px] text-slate-500">
          <AppIcon name="refresh" size={12} className="h-3 w-3" />
          {t('wardrobe.rotateHint')}
        </p>
      </Card>

      {/* Segmented tabs */}
      <SegmentedTabs value={tab} onChange={setTab} locale={locale} />

      {/* Tab panels */}
      <div className="animate-fade-in" key={tab} role="tabpanel">
        {tab === 'physique' && <PhysiqueTab level={level} locale={locale} t={t} />}
        {tab === 'outfits' && (
          <OutfitTab
            level={level}
            locale={locale}
            t={t}
            current={current}
            equip={equip}
            pending={updateAvatar.isPending}
          />
        )}
        {tab === 'focus' && <FocusTab locale={locale} t={t} />}
        {tab === 'goals' && <GoalsTab locale={locale} t={t} />}
        {tab === 'privacy' && <PrivacyTab locale={locale} t={t} />}
      </div>
    </div>
  );
}
