import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { translations, type Locale, type TranslationKey } from '@/lib/i18n';

interface UiState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey) => string;

  aiPanelOpen: boolean;
  setAiPanelOpen: (open: boolean) => void;
  toggleAiPanel: () => void;

  celebration: {
    achievements: Array<{ name: string; description: string; icon: string; xpReward: number; difficulty?: string }>;
    levelUp?: { from: number; to: number };
  } | null;
  celebrate: (payload: NonNullable<UiState['celebration']>) => void;
  clearCelebration: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      locale: 'id',
      setLocale: (locale) => set({ locale }),
      toggleLocale: () => set({ locale: get().locale === 'id' ? 'en' : 'id' }),
      t: (key) => {
        const locale = get().locale;
        return translations[locale][key] ?? translations.id[key] ?? key;
      },

      aiPanelOpen: false,
      setAiPanelOpen: (open) => set({ aiPanelOpen: open }),
      toggleAiPanel: () => set({ aiPanelOpen: !get().aiPanelOpen }),

      celebration: null,
      celebrate: (payload) => set({ celebration: payload }),
      clearCelebration: () => set({ celebration: null }),
    }),
    { name: 'fitquest-ui', partialize: (state) => ({ locale: state.locale }) },
  ),
);

/** Hook shorthand so components can call `const t = useT()`. */
export function useT() {
  return useUiStore((s) => s.t);
}

export function useLocale() {
  return useUiStore((s) => s.locale);
}
