import { useNavigate, useLocation } from 'react-router-dom';
import { Avatar3D } from '@/features/avatar/Avatar3D';
import { useGamification } from '@/hooks/queries';
import { useT, useUiStore } from '@/store/ui';
import { cn } from '@/lib/utils';

/**
 * Floating AI Coach entry point (Design Context §5.2).
 *
 * A glowing ring around a live mini-portrait of the user's own 3D character
 * (head framing) — never a generic robot glyph — so the AI Coach always reads
 * as "that character". Tapping opens the full-screen AI Coach.
 */
export function AiFloatingButton() {
  const t = useT();
  const setAiPanelOpen = useUiStore((s) => s.setAiPanelOpen);
  const aiPanelOpen = useUiStore((s) => s.aiPanelOpen);
  const navigate = useNavigate();
  const location = useLocation();
  const { data: gamification } = useGamification();

  if (aiPanelOpen) return null;
  if (location.pathname.startsWith('/workout/session/')) return null;
  if (location.pathname.startsWith('/ai-coach')) return null;

  return (
    <button
      onClick={() => {
        setAiPanelOpen(true);
        navigate('/ai-coach');
      }}
      className={cn(
        'group fixed right-4 z-40 grid h-14 w-14 place-items-center overflow-hidden rounded-full',
        'bottom-[calc(env(safe-area-inset-bottom,0px)+84px)] sm:bottom-7 sm:right-7',
        'bg-surface-900/70 backdrop-blur-md',
        'ring-2 ring-brand-400/60 shadow-glow',
        'transition-all duration-200 ease-out-expo hover:scale-105 hover:ring-brand-300 active:scale-95',
      )}
      aria-label={t('ai.openCoach')}
    >
      <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-brand-400 to-accent-500 opacity-20 blur-md transition-opacity group-hover:opacity-35" />
      <span className="pointer-events-none absolute inset-0.5 overflow-hidden rounded-full">
        <Avatar3D level={gamification?.currentLevel ?? 1} size={52} framing="head" mood="idle" autoRotate={false} interactive={false} />
      </span>
      <span className="absolute bottom-1 right-1 h-3 w-3 rounded-full border-2 border-surface-950 bg-brand-400" />
    </button>
  );
}