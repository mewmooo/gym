import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, Field, Input, Modal, Select, Stat } from '@/components/ui';
import {
  useCurrentFocus,
  useFocuses,
  useGamification,
  useLogout,
  useMe,
  useSwitchFocus,
  useUpdatePreferences,
  useUpdateProfile,
  useAchievements,
} from '@/hooks/queries';
import { useT, useUiStore } from '@/store/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { getMascotTier, normalizeLevel } from '@/features/mascot/useMascotTier';

export function ProfilePage() {
  const t = useT();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);
  const { data: me } = useMe();
  const { data: gamification } = useGamification();
  const { data: focus } = useCurrentFocus();
  const { data: focuses } = useFocuses();
  const { data: achievements } = useAchievements();
  const updateProfile = useUpdateProfile();
  const updatePrefs = useUpdatePreferences();
  const switchFocus = useSwitchFocus();
  const logout = useLogout();

  const [editOpen, setEditOpen] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [form, setForm] = useState({
    name: me?.profile?.name ?? '',
    heightCm: me?.profile?.heightCm ?? '',
    weightKg: me?.profile?.weightKg ?? '',
    experience: me?.profile?.experience ?? 'beginner',
  });

  const unlockedCount = achievements?.filter((a) => a.unlocked).length ?? 0;
  const level = normalizeLevel(gamification?.currentLevel ?? 1);
  const tier = getMascotTier(level);

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="pt-1">
        <h1 className="font-display text-2xl font-bold tracking-tight text-white">{t('profile.title')}</h1>
      </div>

      {/* Profile card */}
      <Card className="relative overflow-hidden">
        <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-brand-400/10 blur-2xl" />
        <div className="relative flex items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-accent-500 font-display text-2xl font-bold text-surface-950">
            {me?.profile?.name?.[0]?.toUpperCase() ?? 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-bold text-white">{me?.profile?.name}</p>
            <p className="truncate text-xs text-slate-500">{me?.email}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <Badge tone="accent">Lv {gamification?.currentLevel ?? 1}</Badge>
              <Badge tone="brand">{unlockedCount} achievement</Badge>
            </div>
          </div>
          <button
            onClick={() => setEditOpen(true)}
            className="btn-ghost shrink-0 p-2"
            aria-label={t('profile.editProfile')}
            title={t('profile.editProfile')}
          >
            <AppIcon name="userCircle" size={16} className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3">
          <Stat label={t('onboarding.height')} value={me?.profile?.heightCm ?? '—'} unit="cm" />
          <Stat label={t('onboarding.weight')} value={me?.profile?.weightKg ?? '—'} unit="kg" />
          <Stat label="XP" value={gamification?.totalXp ?? 0} tone="brand" />
        </div>
      </Card>

      {/* Focus */}
      <Card hover onClick={() => setFocusOpen(true)} className="flex items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-500/15">
          <AppIcon name="bolt" size={20} className="h-5 w-5 text-accent-400" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-500">{t('profile.focus')}</p>
          <p className="truncate text-sm font-semibold text-white">{focus?.current?.name ?? '—'}</p>
        </div>
        <AppIcon name="forward" size={16} className="h-4 w-4 shrink-0 text-slate-600" />
      </Card>

      {/* Wardrobe / Avatar (Screen §6.5) */}
      <Card hover onClick={() => navigate('/profile/wardrobe')} className="relative overflow-hidden">
        <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full bg-gold-400/10 blur-2xl" />
        <div className="relative flex items-center gap-4">
          <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-gold-400/20 via-accent-500/10 to-brand-500/20">
            <span className="absolute inset-0 rounded-2xl" style={{ boxShadow: `0 0 24px -6px ${tier.auraColor}88` }} />
            <AppIcon name="crown" size={26} className="relative h-6 w-6 text-gold-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t('profile.wardrobe')}</p>
            <p className="truncate font-display text-base font-bold text-white">{tier.label[locale]}</p>
            <p className="truncate text-[11px] text-slate-500">
              {tier.outfitName[locale]} · Lv <span className="num">{level}</span>
            </p>
          </div>
          <AppIcon name="forward" size={16} className="h-4 w-4 shrink-0 text-slate-600" />
        </div>
      </Card>

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-3">
        <Card hover onClick={() => navigate('/progress?tab=goals')} className="text-center">
          <AppIcon name="target" size={20} className="mx-auto mb-1.5 h-5 w-5 text-brand-400" />
          <p className="text-xs font-medium text-slate-300">{t('profile.goals')}</p>
        </Card>
        <Card hover onClick={() => navigate('/progress?tab=achievements')} className="text-center">
          <AppIcon name="trophy" size={20} className="mx-auto mb-1.5 h-5 w-5 text-amber-400" />
          <p className="text-xs font-medium text-slate-300">{t('progress.achievements')}</p>
        </Card>
        <Card hover onClick={() => navigate('/progress/body')} className="text-center">
          <AppIcon name="ruler" size={20} className="mx-auto mb-1.5 h-5 w-5 text-sky-400" />
          <p className="text-xs font-medium text-slate-300">Body Progress</p>
        </Card>
        <Card hover onClick={() => navigate('/notifications')} className="text-center">
          <AppIcon name="bell" size={20} className="mx-auto mb-1.5 h-5 w-5 text-brand-400" />
          <p className="text-xs font-medium text-slate-300">{t('notifications.title')}</p>
        </Card>
        <Card hover onClick={() => navigate('/profile/ai-memory')} className="text-center">
          <AppIcon name="brain" size={20} className="mx-auto mb-1.5 h-5 w-5 text-accent-400" />
          <p className="text-xs font-medium text-slate-300">{t('profile.memories')}</p>
        </Card>
      </div>

      {/* Settings */}
      <Card>
        <h3 className="mb-3 text-sm font-semibold text-white">{t('profile.settings')}</h3>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AppIcon name="global" size={16} className="h-4 w-4 text-slate-500" />
              <span className="text-sm text-slate-300">{t('profile.language')}</span>
            </div>
            <div className="flex gap-1 rounded-lg border border-white/10 p-0.5">
              {(['id', 'en'] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => {
                    setLocale(l);
                    updatePrefs.mutate({ locale: l });
                  }}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase transition-colors',
                    locale === l ? 'bg-brand-400/20 text-brand-300' : 'text-slate-500',
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.05] pt-3">
            <div className="flex items-center gap-2">
              <AppIcon name="ai" size={16} className="h-4 w-4 text-slate-500" />
              <div>
                <p className="text-sm text-slate-300">{t('profile.nutritionDetail')}</p>
              </div>
            </div>
            <Select
              value={me?.preferences?.nutritionDetail ?? 'full'}
              onChange={(e) => updatePrefs.mutate({ nutritionDetail: e.target.value })}
              className="w-auto py-1 text-xs"
              aria-label={t('profile.nutritionDetail')}
            >
              <option value="calories">{t('profile.nutritionCaloriesOnly')}</option>
              <option value="macros">{t('profile.nutritionMacros')}</option>
              <option value="full">{t('profile.nutritionFull')}</option>
            </Select>
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.05] pt-3">
            <div className="flex items-center gap-2">
              <AppIcon name="shield" size={16} className="h-4 w-4 text-slate-500" />
              <div>
                <p className="text-sm text-slate-300">{t('profile.aiUsage')}</p>
                <p className="text-[10px] text-slate-600">{t('profile.aiUsageDesc')}</p>
              </div>
            </div>
            <button
              onClick={() => updatePrefs.mutate({ aiDataUsage: !me?.preferences?.aiDataUsage })}
              className={cn(
                'relative h-6 w-11 shrink-0 rounded-full transition-colors',
                me?.preferences?.aiDataUsage ? 'bg-brand-500' : 'bg-white/10',
              )}
              role="switch"
              aria-checked={me?.preferences?.aiDataUsage}
              aria-label={t('profile.aiUsage')}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform',
                  me?.preferences?.aiDataUsage ? 'translate-x-[22px]' : 'translate-x-0.5',
                )}
              />
            </button>
          </div>
        </div>
      </Card>

      {/* Privacy */}
      <Card>
        <h3 className="mb-3 text-sm font-semibold text-white">{t('profile.privacy')}</h3>
        <div className="space-y-2">
          <button
            onClick={() => setDeleteOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-danger-400 transition-colors hover:bg-danger-500/10"
          >
            <AppIcon name="delete" size={16} className="h-4 w-4" />
            {t('profile.deleteData')}
          </button>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-slate-600">
          {t('profile.privacyNote')}
        </p>
      </Card>

      <Button
        variant="secondary"
        className="w-full"
        onClick={async () => {
          await logout.mutateAsync();
          navigate('/login', { replace: true });
        }}
        loading={logout.isPending}
        icon={<AppIcon name="logout" size={16} className="h-4 w-4" />}
      >
        {t('auth.logout')}
      </Button>

      {/* Edit modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t('profile.editProfile')}
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setEditOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={async () => {
                await updateProfile.mutateAsync({
                  name: form.name,
                  heightCm: form.heightCm ? Number(form.heightCm) : null,
                  weightKg: form.weightKg ? Number(form.weightKg) : null,
                  experience: form.experience,
                });
                setEditOpen(false);
              }}
              loading={updateProfile.isPending}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label={t('auth.name')}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('onboarding.height')}>
              <Input
                type="number"
                value={form.heightCm}
                onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
              />
            </Field>
            <Field label={t('onboarding.weight')}>
              <Input
                type="number"
                value={form.weightKg}
                onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
              />
            </Field>
          </div>
          <Field label={t('onboarding.experience')}>
            <Select value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })}>
              <option value="beginner">{t('onboarding.beginner')}</option>
              <option value="intermediate">{t('onboarding.intermediate')}</option>
              <option value="advanced">{t('onboarding.advanced')}</option>
            </Select>
          </Field>
        </div>
      </Modal>

      {/* Focus modal */}
      <Modal
        open={focusOpen}
        onClose={() => setFocusOpen(false)}
        title={t('profile.changeFocus')}
        footer={
          <Button variant="secondary" className="w-full" onClick={() => setFocusOpen(false)}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2">
          <AppIcon name="warning" size={14} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <p className="text-[11px] leading-relaxed text-amber-200/90">{t('workout.archiveWarning')}</p>
        </div>
        <div className="space-y-1.5">
          {(focuses ?? []).map((f) => (
            <button
              key={f.slug}
              onClick={async () => {
                await switchFocus.mutateAsync(f.slug);
                setFocusOpen(false);
              }}
              disabled={switchFocus.isPending || focus?.current?.slug === f.slug}
              className={cn(
                'flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-colors',
                focus?.current?.slug === f.slug
                  ? 'border-brand-400/40 bg-brand-400/10'
                  : 'border-white/[0.07] hover:border-white/20',
              )}
            >
              <div>
                <p className={cn('text-sm font-medium', focus?.current?.slug === f.slug ? 'text-brand-300' : 'text-slate-200')}>
                  {f.name}
                </p>
                <p className="text-[10px] text-slate-500">{f.description}</p>
              </div>
              {focus?.current?.slug === f.slug && <Badge tone="brand">{t('goals.active')}</Badge>}
            </button>
          ))}
        </div>
      </Modal>

      {/* Delete data modal */}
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
              onClick={async () => {
                await api.delete('/profile/data');
                setDeleteOpen(false);
                await qc.invalidateQueries();
                navigate('/onboarding', { replace: true });
              }}
            >
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-400">
          {t('profile.deleteDataDesc')}
        </p>
        <p className="mt-2 text-xs font-medium text-danger-400">{t('profile.deleteAccountWarning')}</p>
      </Modal>
    </div>
  );
}
