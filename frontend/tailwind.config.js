/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // ── Surfaces: Deep Slate / Midnight Navy (Design Context §4.1) ──
        surface: {
          950: '#0b0f17', // Background Primary
          900: '#0f141d',
          850: '#111823',
          800: '#141b26', // Surface / Card
          750: '#1a2230',
          700: '#212b3b',
        },
        // ── Primary accent: Electric Cyan (Energy & Action) ──
        brand: {
          50: '#e6feff',
          100: '#c7fbff',
          200: '#90f5fc',
          300: '#4de9f7',
          400: '#1fd6e8',
          500: '#00e5ff',
          600: '#00b8cf',
          700: '#0693a5',
          800: '#0c7484',
          900: '#105f6d',
        },
        // ── Secondary: Vibrant Violet (RPG / Level / Achievement) ──
        accent: {
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
        },
        // ── Gold / Amber (Badge & Personal Record) ──
        gold: {
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
        },
        // ── Semantic ──
        success: {
          400: '#34d399',
          500: '#10b981', // Good recovery
        },
        warn: {
          400: '#fbbf24',
          500: '#f59e0b', // Moderate fatigue
        },
        danger: {
          400: '#f87171',
          500: '#ef4444', // Safety Guard alert
        },
      },
      fontFamily: {
        // Design Context §4.2: geometric display + highly readable body
        sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Space Grotesk"', 'Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      boxShadow: {
        glow: '0 0 24px -4px rgba(0, 229, 255, 0.45)',
        'glow-accent': '0 0 28px -6px rgba(139, 92, 246, 0.55)',
        'glow-gold': '0 0 24px -6px rgba(245, 158, 11, 0.5)',
        card: '0 2px 16px -6px rgba(0, 0, 0, 0.7)',
        'card-hover': '0 8px 28px -8px rgba(0, 0, 0, 0.8)',
      },
      backgroundImage: {
        'mesh-dark':
          'radial-gradient(at 12% 8%, rgba(0,229,255,0.11) 0px, transparent 52%), radial-gradient(at 88% 4%, rgba(139,92,246,0.11) 0px, transparent 48%), radial-gradient(at 50% 98%, rgba(245,158,11,0.05) 0px, transparent 52%)',
        'grid-faint':
          'linear-gradient(rgba(255,255,255,0.022) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.022) 1px, transparent 1px)',
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease-out',
        'slide-up': 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'pop-in': 'popIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)',
        shimmer: 'shimmer 1.8s linear infinite',
        'aura-sweep': 'auraSweep 1.2s ease-out',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.9)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: { '0%': { backgroundPosition: '-500px 0' }, '100%': { backgroundPosition: '500px 0' } },
        auraSweep: {
          '0%': { opacity: '0', transform: 'scale(0.6)' },
          '50%': { opacity: '1', transform: 'scale(1.08)' },
          '100%': { opacity: '0', transform: 'scale(1.4)' },
        },
      },
    },
  },
  plugins: [],
};