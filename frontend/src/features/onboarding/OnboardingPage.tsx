import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AppIcon, type IconName } from '@/components/ui/AppIcon';
import { Button, Card, Field, Input, ProgressBar, Select } from '@/components/ui';
import { useFocuses, useMe, useSwitchFocus, useUpdateAvatar, useUpdateProfile } from '@/hooks/queries';
import { useLocale, useT } from '@/store/ui';
import { Avatar3D } from '@/features/avatar/Avatar3D';
import { cn } from '@/lib/utils';
import type {
  AvatarBodyType,
  AvatarHairColor,
  AvatarHairStyle,
  AvatarSkinTone,
  AvatarCustomization,
} from '@/types';

const FOCUS_ICONS: Record<string, IconName> = {
  dumbbell: 'workout',
  barbell: 'workout',
  body: 'running',
  flame: 'fire',
  heart: 'heart',
  zap: 'bolt',
  activity: 'running',
  target: 'target',
};

const EQUIPMENT_OPTIONS = [
  { value: 'bodyweight', id: 'Berat tubuh', en: 'Bodyweight' },
  { value: 'barbell', id: 'Barbell', en: 'Barbell' },
  { value: 'dumbbell', id: 'Dumbbell', en: 'Dumbbell' },
  { value: 'machine', id: 'Mesin gym', en: 'Gym machine' },
  { value: 'cable', id: 'Cable', en: 'Cable' },
  { value: 'resistance-band', id: 'Resistance band', en: 'Resistance band' },
  { value: 'kettlebell', id: 'Kettlebell', en: 'Kettlebell' },
  { value: 'pull-up-bar', id: 'Pull-up bar', en: 'Pull-up bar' },
];

const GOAL_PRESETS = [
  { value: 'build-muscle', id: 'Membangun otot', en: 'Build muscle', focus: 'hypertrophy' },
  { value: 'get-stronger', id: 'Menjadi lebih kuat', en: 'Get stronger', focus: 'strength' },
  { value: 'lose-fat', id: 'Menurunkan lemak', en: 'Lose fat', focus: 'fat-loss' },
  { value: 'endurance', id: 'Meningkatkan stamina', en: 'Improve endurance', focus: 'endurance' },
  { value: 'general-health', id: 'Kebugaran umum', en: 'General fitness', focus: 'general-fitness' },
];

// ── Base avatar (Screen §2.2) ─────────────────────────────────────────────────
//
// A short, optional step: pick body type, skin tone, hair style and hair colour.
// Saved through the existing avatar API (PUT /api/v1/avatar) via useUpdateAvatar.
// Labels are kept local (id/en) so no new i18n keys are required.

type LocalizedLabel = { id: string; en: string };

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

/** Sensible defaults so the step can be skipped entirely. */
const DEFAULT_AVATAR: AvatarCustomization = {
  bodyType: 'neutral',
  skinTone: 'medium',
  hairStyle: 'short',
  hairColor: 'black',
  equippedOutfit: 'casual',
};

export function OnboardingPage() {
  const t = useT();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const { data: focuses } = useFocuses();
  const updateProfile = useUpdateProfile();
  const updateAvatar = useUpdateAvatar();
  const switchFocus = useSwitchFocus();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: me?.profile?.name ?? '',
    birthDate: '',
    heightCm: '',
    weightKg: '',
    biologicalSex: 'male',
    experience: 'beginner',
    goal: 'build-muscle',
    focusSlug: 'hypertrophy',
    weeklyDays: 3,
    sessionMinutes: 60,
    equipment: ['bodyweight', 'dumbbell'] as string[],
  });
  const [avatar, setAvatar] = useState<AvatarCustomization>(DEFAULT_AVATAR);

  const locale = useLocale();
  const isId = locale === 'id';

  const steps = [
    { title: t('onboarding.basics'), desc: t('onboarding.basicsDesc') },
    {
      title: isId ? 'Avatar Dasar' : 'Base Avatar',
      desc: isId ? 'Pilih tampilan karakter Anda — bisa diubah kapan saja.' : 'Choose your character look — you can change it anytime.',
    },
    { title: t('onboarding.goal'), desc: t('onboarding.goalDesc') },
    { title: t('onboarding.focus'), desc: t('onboarding.focusDesc') },
    { title: t('onboarding.schedule'), desc: t('onboarding.scheduleDesc') },
    { title: t('onboarding.finish'), desc: t('onboarding.finishDesc') },
  ];

  const totalSteps = steps.length;
  const progress = ((step + 1) / totalSteps) * 100;

  const toggleEquipment = (value: string) => {
    setForm((prev) => ({
      ...prev,
      equipment: prev.equipment.includes(value)
        ? prev.equipment.filter((e) => e !== value)
        : [...prev.equipment, value],
    }));
  };

  const saveAvatar = () => {
    // Persist in the background; defaults are always valid so a failure here
    // must never block the rest of the onboarding flow.
    updateAvatar.mutate(avatar);
  };

  const submit = async () => {
    try {
      await updateAvatar.mutateAsync(avatar);
    } catch {
      /* avatar has backend defaults — never block onboarding completion */
    }
    await updateProfile.mutateAsync({
      name: form.name,
      birthDate: form.birthDate || null,
      heightCm: form.heightCm ? Number(form.heightCm) : null,
      weightKg: form.weightKg ? Number(form.weightKg) : null,
      biologicalSex: form.biologicalSex,
      experience: form.experience,
      weeklyDays: form.weeklyDays,
      sessionMinutes: form.sessionMinutes,
      equipment: form.equipment,
      onboardingComplete: true,
      onboardingData: { goal: form.goal, focusSlug: form.focusSlug },
    });
    await switchFocus.mutateAsync(form.focusSlug);
    qc.invalidateQueries({ queryKey: ['me'] });
    navigate('/home', { replace: true });
  };

  const canNext = () => {
    if (step === 0) return form.name.trim().length > 0;
    return true;
  };

  const bodyTypeLabel = BODY_TYPES.find((b) => b.value === avatar.bodyType)!.label;
  const skinToneLabel = SKIN_TONES.find((s) => s.value === avatar.skinTone)!.label;
  const hairStyleLabel = HAIR_STYLES.find((h) => h.value === avatar.hairStyle)!.label;
  const hairColorLabel = HAIR_COLORS.find((h) => h.value === avatar.hairColor)!.label;

  return (
    <div className="relative min-h-dvh px-5 py-8">
      <div className="pointer-events-none absolute inset-0 bg-mesh-dark" />

      <div className="relative mx-auto max-w-lg">
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-brand-400">
              {t('onboarding.step')} {step + 1} / {totalSteps}
            </span>
            <span className="num text-slate-500">{Math.round(progress)}%</span>
          </div>
          <ProgressBar value={progress} barClassName="bg-gradient-to-r from-brand-400 to-accent-500" />
        </div>

        <div className="mb-6 animate-fade-in" key={step}>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">{steps[step].title}</h1>
          <p className="mt-1 text-sm text-slate-400">{steps[step].desc}</p>
        </div>

        <div className="space-y-4">
          {step === 0 && (
            <Card className="space-y-4">
              <Field label={t('auth.name')}>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('auth.namePlaceholder')} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('onboarding.birthDate')}>
                  <Input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
                </Field>
                <Field label={t('onboarding.sex')}>
                  <Select value={form.biologicalSex} onChange={(e) => setForm({ ...form, biologicalSex: e.target.value })}>
                    <option value="male">{t('onboarding.male')}</option>
                    <option value="female">{t('onboarding.female')}</option>
                  </Select>
                </Field>
                <Field label={t('onboarding.height')}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={form.heightCm}
                    onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
                    placeholder="170"
                  />
                </Field>
                <Field label={t('onboarding.weight')}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={form.weightKg}
                    onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                    placeholder="65"
                  />
                </Field>
              </div>
              <Field label={t('onboarding.experience')}>
                <div className="grid grid-cols-3 gap-2">
                  {(['beginner', 'intermediate', 'advanced'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setForm({ ...form, experience: level })}
                      className={cn(
                        'min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors',
                        form.experience === level
                          ? 'border-brand-400/50 bg-brand-400/10 text-brand-300'
                          : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20',
                      )}
                    >
                      {t(`onboarding.${level}` as 'onboarding.beginner' | 'onboarding.intermediate' | 'onboarding.advanced')}
                    </button>
                  ))}
                </div>
              </Field>
            </Card>
          )}

          {step === 1 && (
            <div className="space-y-4">
              {/* Live preview */}
              <Card className="flex items-center gap-4">
                <div className="relative shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-surface-800/80 to-surface-900">
                  <div className="pointer-events-none absolute inset-0 bg-mesh-dark opacity-70" />
                  <div className="relative">
                    <Avatar3D level={1} framing="half" size={160} interactive={false} bodyType={avatar.bodyType} skinTone={avatar.skinTone} hairStyle={avatar.hairStyle} hairColor={avatar.hairColor} />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {isId ? 'Pratinjau' : 'Preview'}
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-white">
                    {isId ? 'Karakter Anda' : 'Your character'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="chip">{bodyTypeLabel[locale]}</span>
                    <span className="chip">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: SKIN_TONES.find((s) => s.value === avatar.skinTone)!.color }} />
                      {skinToneLabel[locale]}
                    </span>
                    <span className="chip">{hairStyleLabel[locale]}</span>
                    <span className="chip">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: HAIR_COLORS.find((h) => h.value === avatar.hairColor)!.color }} />
                      {hairColorLabel[locale]}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="space-y-4">
                {/* Body type */}
                <div>
                  <p className="label">{t('wardrobe.bodyType')}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {BODY_TYPES.map((option) => {
                      const active = avatar.bodyType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setAvatar({ ...avatar, bodyType: option.value })}
                          className={cn(
                            'flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition-colors',
                            active
                              ? 'border-brand-400/50 bg-brand-400/10 text-brand-300'
                              : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20',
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
                      const active = avatar.skinTone === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-label={option.label[locale]}
                          aria-pressed={active}
                          onClick={() => setAvatar({ ...avatar, skinTone: option.value })}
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
                        aria-pressed={avatar.hairStyle === option.value}
                        onClick={() => setAvatar({ ...avatar, hairStyle: option.value })}
                        className={cn(
                          'min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors',
                          avatar.hairStyle === option.value
                            ? 'border-brand-400/50 bg-brand-400/10 text-brand-300'
                            : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20',
                        )}
                      >
                        {option.label[locale]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Hair colour */}
                <div>
                  <p className="label">{t('wardrobe.hairColor')}</p>
                  <div className="flex flex-wrap gap-2.5">
                    {HAIR_COLORS.map((option) => {
                      const active = avatar.hairColor === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-label={option.label[locale]}
                          aria-pressed={active}
                          onClick={() => setAvatar({ ...avatar, hairColor: option.value })}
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
              </Card>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-2.5">
              {GOAL_PRESETS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setForm({ ...form, goal: g.value, focusSlug: g.focus })}
                  className={cn(
                    'flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all',
                    form.goal === g.value
                      ? 'border-brand-400/50 bg-brand-400/10'
                      : 'border-white/[0.07] bg-surface-900/60 hover:border-white/20',
                  )}
                >
                  <span className={cn('text-sm font-medium', form.goal === g.value ? 'text-brand-300' : 'text-slate-300')}>
                    {isId ? g.id : g.en}
                  </span>
                  {form.goal === g.value && (
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-400">
                      <AppIcon name="check" size={12} className="h-3 w-3 text-surface-950" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-2 gap-2.5">
              {(focuses ?? []).map((f) => {
                const iconName = FOCUS_ICONS[f.icon] ?? 'workout';
                const active = form.focusSlug === f.slug;
                return (
                  <button
                    key={f.slug}
                    type="button"
                    onClick={() => setForm({ ...form, focusSlug: f.slug })}
                    className={cn(
                      'rounded-2xl border p-3.5 text-left transition-all',
                      active
                        ? 'border-brand-400/50 bg-brand-400/10 shadow-glow'
                        : 'border-white/[0.07] bg-surface-900/60 hover:border-white/20',
                    )}
                  >
                    <AppIcon name={iconName} size={20} className={cn('mb-2 h-5 w-5', active ? 'text-brand-300' : 'text-slate-500')} />
                    <p className={cn('text-xs font-semibold leading-tight', active ? 'text-brand-200' : 'text-slate-300')}>
                      {f.name}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {step === 4 && (
            <Card className="space-y-5">
              <div>
                <label className="label">{t('onboarding.daysPerWeek')}</label>
                <div className="flex gap-1.5">
                  {[2, 3, 4, 5, 6].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setForm({ ...form, weeklyDays: d })}
                      className={cn(
                        'min-h-[44px] flex-1 rounded-xl border text-sm font-semibold transition-colors',
                        form.weeklyDays === d
                          ? 'border-brand-400/50 bg-brand-400/10 text-brand-300'
                          : 'border-white/10 bg-white/[0.03] text-slate-400',
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">{t('onboarding.sessionLength')}</label>
                <div className="flex gap-1.5">
                  {[30, 45, 60, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setForm({ ...form, sessionMinutes: m })}
                      className={cn(
                        'min-h-[44px] flex-1 rounded-xl border py-2.5 text-xs font-semibold transition-colors',
                        form.sessionMinutes === m
                          ? 'border-brand-400/50 bg-brand-400/10 text-brand-300'
                          : 'border-white/10 bg-white/[0.03] text-slate-400',
                      )}
                    >
                      {m}′
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">{t('onboarding.equipment')}</label>
                <div className="flex flex-wrap gap-2">
                  {EQUIPMENT_OPTIONS.map((eq) => {
                    const active = form.equipment.includes(eq.value);
                    return (
                      <button
                        key={eq.value}
                        type="button"
                        onClick={() => toggleEquipment(eq.value)}
                        className={cn(
                          'rounded-full border px-3 py-2 text-xs font-medium transition-colors',
                          active
                            ? 'border-brand-400/50 bg-brand-400/10 text-brand-300'
                            : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20',
                        )}
                      >
                        {isId ? eq.id : eq.en}
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>
          )}

          {step === 5 && (
            <Card className="space-y-3">
              <div className="flex items-center gap-2 rounded-xl border border-accent-400/25 bg-accent-500/10 px-3 py-2.5">
                <AppIcon name="ai" size={16} className="h-4 w-4 shrink-0 text-accent-400" />
                <p className="text-xs text-accent-200">
                  {isId
                    ? 'AI akan menyusun program awal berdasarkan data ini. Anda dapat mengubahnya kapan saja.'
                    : 'AI will build your initial program from this data. You can change it anytime.'}
                </p>
              </div>
              {[
                [t('auth.name'), form.name || '—'],
                [t('onboarding.height'), form.heightCm ? `${form.heightCm} cm` : '—'],
                [t('onboarding.weight'), form.weightKg ? `${form.weightKg} kg` : '—'],
                [t('onboarding.experience'), t(`onboarding.${form.experience}` as 'onboarding.beginner' | 'onboarding.intermediate' | 'onboarding.advanced')],
                [isId ? 'Avatar' : 'Avatar', `${bodyTypeLabel[locale]} · ${skinToneLabel[locale]} · ${hairStyleLabel[locale]} · ${hairColorLabel[locale]}`],
                [t('onboarding.focus'), focuses?.find((f) => f.slug === form.focusSlug)?.name ?? form.focusSlug],
                [t('onboarding.daysPerWeek'), `${form.weeklyDays}× / ${t('common.week')}`],
                [t('onboarding.sessionLength'), `${form.sessionMinutes} ${t('common.minutes')}`],
                [t('onboarding.equipment'), form.equipment.length ? form.equipment.join(', ') : '—'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between border-b border-white/[0.05] pb-2 text-sm last:border-0">
                  <span className="shrink-0 text-slate-500">{label}</span>
                  <span className="ml-3 truncate text-right font-medium text-slate-200">{value}</span>
                </div>
              ))}
            </Card>
          )}
        </div>

        <div className="mt-6 flex gap-3">
          {step > 0 && (
            <Button variant="secondary" onClick={() => setStep(step - 1)} icon={<AppIcon name="back" size={16} className="h-4 w-4" />}>
              {t('common.back')}
            </Button>
          )}
          {step < totalSteps - 1 ? (
            <Button
              className="flex-1"
              disabled={!canNext()}
              onClick={() => {
                if (step === 1) saveAvatar();
                setStep(step + 1);
              }}
              icon={<AppIcon name="forward" size={16} className="h-4 w-4" />}
            >
              {step === 1 ? (isId ? 'Simpan & Lanjut' : 'Save & Continue') : t('common.next')}
            </Button>
          ) : (
            <Button className="flex-1" onClick={submit} loading={updateProfile.isPending || switchFocus.isPending}>
              {t('onboarding.completeSetup')}
            </Button>
          )}
        </div>

        {step === 1 && (
          <button
            type="button"
            onClick={() => setStep(step + 1)}
            className="btn-ghost mt-2 w-full text-xs font-medium text-slate-500"
          >
            {isId ? 'Lewati langkah ini' : 'Skip this step'}
          </button>
        )}
      </div>
    </div>
  );
}
