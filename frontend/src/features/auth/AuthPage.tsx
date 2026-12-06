import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AppIcon } from '@/components/ui/AppIcon';
import { Button, Field, Input } from '@/components/ui';
import { useLogin, useRegister } from '@/hooks/queries';
import { useT, useLocale, useUiStore } from '@/store/ui';
import { api, ApiRequestError } from '@/lib/api';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const t = useT();
  const locale = useLocale();
  const setLocale = useUiStore((s) => s.setLocale);
  const isId = locale === 'id';
  const navigate = useNavigate();
  const login = useLogin();
  const register = useRegister();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const { data: googleStatus } = useQuery({
    queryKey: ['google-status'],
    queryFn: () => api.get<{ enabled: boolean }>('/auth/google/status'),
    retry: false,
  });

  const isLogin = mode === 'login';
  const mutation = isLogin ? login : register;
  const googleDisabled = !googleStatus?.enabled;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (isLogin) {
        await login.mutateAsync({ email, password });
      } else {
        await register.mutateAsync({ email, password, name });
      }
      navigate(isLogin ? '/home' : '/onboarding', { replace: true });
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : t('error.generic'));
    }
  };

  const features: Array<{ icon: 'ai' | 'nutrition' | 'trophy'; label: string }> = [
    { icon: 'ai', label: isId ? 'Program latihan adaptif dengan AI' : 'AI-adaptive training programs' },
    { icon: 'nutrition', label: isId ? 'Pantau nutrisi & progres harian' : 'Track nutrition & daily progress' },
    { icon: 'trophy', label: isId ? 'Level, XP, dan pencapaian ala RPG' : 'RPG-style levels, XP & achievements' },
  ];

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-mesh-dark" />
      <div className="pointer-events-none absolute inset-0 bg-grid-faint bg-[size:48px_48px] opacity-40" />

      {/* Language toggle */}
      <div className="safe-top absolute right-4 top-4 z-10 flex rounded-lg border border-white/[0.09] bg-surface-900/70 p-0.5 backdrop-blur-md">
        {(['id', 'en'] as const).map((l) => (
          <button
            key={l}
            onClick={() => setLocale(l)}
            aria-pressed={locale === l}
            className={
              locale === l
                ? 'rounded-md px-2.5 py-1 text-[11px] font-bold text-brand-300'
                : 'rounded-md px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-300'
            }
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col items-center justify-center gap-10 px-5 py-12 lg:flex-row lg:justify-between lg:gap-16">
        {/* Hero */}
        <div className="w-full max-w-md text-center lg:text-left">
          <div className="mb-5 inline-flex items-center gap-3">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-accent-500 shadow-glow">
              <svg viewBox="0 0 24 24" className="h-7 w-7 text-surface-950" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M6 18 12 5l6 13" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="text-left">
              <p className="font-display text-2xl font-bold tracking-tight text-white">FitQuest</p>
              <p className="text-[11px] font-medium uppercase tracking-widest text-brand-400">Level up your fitness</p>
            </div>
          </div>

          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
            {isLogin ? t('auth.loginTitle') : t('auth.registerTitle')}
          </h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-slate-400 lg:mx-0">
            {isLogin ? t('auth.loginSubtitle') : t('auth.registerSubtitle')}
          </p>

          <ul className="mx-auto mt-6 max-w-sm space-y-3 lg:mx-0">
            {features.map((f) => (
              <li key={f.icon} className="flex items-center gap-3 text-left">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03]">
                  <AppIcon name={f.icon} size={16} className="h-4 w-4 text-brand-300" />
                </span>
                <span className="text-xs text-slate-300">{f.label}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Auth card */}
        <div className="w-full max-w-sm">
          <form onSubmit={onSubmit} className="card space-y-4 p-5 shadow-card-hover sm:p-6">
            {!isLogin && (
              <Field label={t('auth.name')}>
                <Input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" placeholder={t('auth.namePlaceholder')} />
              </Field>
            )}

            <Field label={t('auth.email')}>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
              />
            </Field>

            <Field label={t('auth.password')}>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                placeholder="••••••••"
              />
            </Field>

            {error && (
              <p className="flex items-start gap-2 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">
                <AppIcon name="warning" size={14} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" loading={mutation.isPending}>
              {isLogin ? t('auth.login') : t('auth.register')}
              {!mutation.isPending && <AppIcon name="forward" size={16} className="h-4 w-4" />}
            </Button>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/[0.07]" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-surface-900 px-2 text-[10px] uppercase tracking-widest text-slate-600">{t('common.or')}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={googleDisabled}
              title={googleDisabled ? t('auth.googleUnavailable') : undefined}
              className="btn-secondary w-full disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
                />
                <path fill="currentColor" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z"
                />
              </svg>
              {t('auth.googleSignIn')}
            </button>

            {googleDisabled && (
              <p className="flex items-center gap-1.5 text-center text-[10px] leading-relaxed text-slate-500">
                <AppIcon name="info" size={12} className="h-3 w-3 shrink-0" />
                {t('auth.googleUnavailable')}
              </p>
            )}

            <p className="pt-1 text-center text-xs text-slate-500">
              {isLogin ? t('auth.noAccount') : t('auth.hasAccount')}{' '}
              <Link to={isLogin ? '/register' : '/login'} className="font-semibold text-brand-400 hover:text-brand-300">
                {isLogin ? t('auth.register') : t('auth.login')}
              </Link>
            </p>
          </form>

          <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-600">
            <AppIcon name="ai" size={12} className="h-3 w-3" />
            {t('auth.tagline')}
          </p>
        </div>
      </div>
    </div>
  );
}
