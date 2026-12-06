import { NavLink, useLocation } from 'react-router-dom';
import { AppIcon, type IconName } from '@/components/ui/AppIcon';
import { cn } from '@/lib/utils';
import { useT } from '@/store/ui';

const items: Array<{ to: string; icon: IconName; key: 'nav.home' | 'nav.workout' | 'nav.nutrition' | 'nav.progress' | 'nav.profile' }> = [
  { to: '/home', icon: 'home', key: 'nav.home' },
  { to: '/workout', icon: 'workout', key: 'nav.workout' },
  { to: '/nutrition', icon: 'nutrition', key: 'nav.nutrition' },
  { to: '/progress', icon: 'progress', key: 'nav.progress' },
  { to: '/profile', icon: 'profile', key: 'nav.profile' },
];

export function BottomNav() {
  const t = useT();
  const location = useLocation();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.06] bg-surface-950/95 backdrop-blur-2xl safe-bottom lg:hidden">
      <div className="pointer-events-none absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-1.5">
        {items.map((item) => {
          const active = location.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'relative flex flex-1 flex-col items-center gap-0.5 px-1 pb-2 pt-2.5 text-[9.5px] font-medium tracking-tight transition-colors duration-150',
                active ? 'text-brand-400' : 'text-slate-500 hover:text-slate-300',
              )}
            >
              <span
                className={cn(
                  'absolute top-0 h-[2px] w-7 rounded-full bg-brand-400 transition-all duration-300',
                  active ? 'opacity-100' : 'scale-x-0 opacity-0',
                )}
              />
              <span
                className={cn(
                  'relative grid h-8 w-8 place-items-center rounded-xl transition-all duration-200',
                  active && 'bg-brand-400/10',
                )}
              >
                <AppIcon
                  name={item.icon}
                  size={19}
                  className={cn('h-[19px] w-[19px]', active && 'drop-shadow-[0_0_10px_rgba(0,229,255,0.6)]')}
                />
              </span>
              <span className="leading-none">{t(item.key)}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

export function SideNav() {
  const t = useT();
  const location = useLocation();

  return (
    <aside className="hidden w-[232px] shrink-0 flex-col border-r border-white/[0.06] bg-surface-950/50 lg:flex">
      <div className="flex items-center gap-2.5 px-5 py-6">
        <div className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-accent-500 shadow-glow">
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-surface-950" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M6 18 12 5l6 13" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div>
          <span className="block font-display text-[17px] font-bold leading-none tracking-tight text-white">FitQuest</span>
          <span className="text-[9px] uppercase tracking-widest text-slate-600">AI Fitness</span>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 px-2.5">
        {items.map((item) => {
          const active = location.pathname.startsWith(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
                active
                  ? 'bg-brand-400/[0.09] text-brand-300'
                  : 'text-slate-500 hover:bg-white/[0.03] hover:text-slate-200',
              )}
            >
              {active && <span className="absolute left-0 h-5 w-[2.5px] rounded-r-full bg-brand-400" />}
              <AppIcon name={item.icon} size={17} className="h-[17px] w-[17px]" />
              {t(item.key)}
            </NavLink>
          );
        })}

        <div className="mt-3 border-t border-white/[0.06] pt-3">
          <NavLink
            to="/profile/wardrobe"
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
                isActive ? 'bg-brand-400/[0.09] text-brand-300' : 'text-slate-500 hover:bg-white/[0.03] hover:text-slate-200',
              )
            }
          >
            <AppIcon name="crown" size={17} className="h-[17px] w-[17px]" />
            {t('profile.wardrobe')}
          </NavLink>
          <NavLink
            to="/ai-coach"
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
                isActive ? 'bg-brand-400/[0.09] text-brand-300' : 'text-slate-500 hover:bg-white/[0.03] hover:text-slate-200',
              )
            }
          >
            <AppIcon name="ai" size={17} className="h-[17px] w-[17px]" />
            {t('ai.title')}
          </NavLink>
        </div>
      </nav>

      <div className="border-t border-white/[0.06] px-5 py-4">
        <p className="text-[9.5px] leading-relaxed text-slate-600">
          Your fitness journey evolves with you.
          <br />
          Your progress stays with you.
        </p>
      </div>
    </aside>
  );
}
