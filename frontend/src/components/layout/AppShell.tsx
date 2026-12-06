import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { SideNav, BottomNav } from './Navigation';
import { AiFloatingButton } from './AiFloatingButton';
import { useMe } from '@/hooks/queries';
import { Spinner } from '@/components/ui';
import { AchievementCelebration } from '@/components/feedback/AchievementCelebration';
import { OfflineBanner } from '@/components/feedback/OfflineBanner';
import { useUiStore } from '@/store/ui';

export function AppShell() {
  const { data: me, isLoading, isError } = useMe();
  const navigate = useNavigate();
  const location = useLocation();
  const aiPanelOpen = useUiStore((s) => s.aiPanelOpen);
  const setAiPanelOpen = useUiStore((s) => s.setAiPanelOpen);

  useEffect(() => {
    if (isError) navigate('/login', { replace: true });
  }, [isError, navigate]);

  useEffect(() => {
    if (me && !me.onboardingComplete) navigate('/onboarding', { replace: true });
  }, [me, navigate]);

  // The AI panel hides <main> while it is open. Opening it navigates to /ai-coach,
  // so leaving that route by any means (in-page back button, browser back, deep
  // link) must release the flag — otherwise <main> stays `hidden` and every page
  // renders blank.
  useEffect(() => {
    if (aiPanelOpen && !location.pathname.startsWith('/ai-coach')) setAiPanelOpen(false);
  }, [aiPanelOpen, location.pathname, setAiPanelOpen]);

  if (isLoading) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  }

  if (!me) return null;

  return (
    <div className="flex min-h-dvh">
      <OfflineBanner />
      <SideNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className={aiPanelOpen ? 'hidden' : 'mx-auto w-full max-w-3xl flex-1 px-4 pb-36 pt-4 sm:px-6 lg:max-w-5xl lg:pb-12 lg:pt-6'}>
          <Outlet />
        </main>
        <BottomNav />
        <AiFloatingButton />
        <AchievementCelebration />
      </div>
    </div>
  );
}

/** Shell used by AI Coach: full-screen, no bottom nav. */
export function FullscreenShell() {
  const { data: me, isLoading, isError } = useMe();
  const navigate = useNavigate();

  useEffect(() => {
    if (isError) navigate('/login', { replace: true });
  }, [isError, navigate]);

  if (isLoading) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  }

  if (!me) return null;

  return (
    <div className="min-h-dvh">
      <OfflineBanner />
      <Outlet />
      <AchievementCelebration />
    </div>
  );
}
