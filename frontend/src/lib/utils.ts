import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const formatDate = (value: string | Date, locale = 'id-ID') =>
  new Date(value).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateShort = (value: string | Date, locale = 'id-ID') =>
  new Date(value).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

export const formatTime = (value: string | Date, locale = 'id-ID') =>
  new Date(value).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

export const formatNumber = (value: number, locale = 'id-ID') =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);

export const relativeDay = (value: string | Date, locale = 'id-ID') => {
  const date = new Date(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);

  if (diffDays === 0) return locale === 'id-ID' ? 'Hari ini' : 'Today';
  if (diffDays === 1) return locale === 'id-ID' ? 'Kemarin' : 'Yesterday';
  if (diffDays < 7) return `${diffDays} ${locale === 'id-ID' ? 'hari lalu' : 'days ago'}`;
  return formatDateShort(date, locale);
};

/**
 * Today's date as `YYYY-MM-DD` in the user's **local** timezone.
 * `toISOString()` is not safe here: it converts to UTC first, so a user in
 * UTC+7 (Jakarta) at 01:00 would get yesterday's date and the nutrition journal
 * would silently open on the wrong day.
 */
export const todayISO = () => {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
};

export const durationLabel = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export const MEAL_LABELS: Record<string, { id: string; en: string; icon: string }> = {
  breakfast: { id: 'Sarapan', en: 'Breakfast', icon: '🌅' },
  lunch: { id: 'Makan Siang', en: 'Lunch', icon: '☀️' },
  dinner: { id: 'Makan Malam', en: 'Dinner', icon: '🌙' },
  snack: { id: 'Camilan', en: 'Snack', icon: '🍎' },
};

/** Locale-aware meal label (the `en` names used to be defined but never rendered). */
export const mealLabel = (meal: string, locale: 'id' | 'en'): string => {
  const entry = MEAL_LABELS[meal];
  if (!entry) return meal;
  return locale === 'en' ? entry.en : entry.id;
};

export const WEEKDAYS = {
  id: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

export const DIFFICULTY_STYLES: Record<string, string> = {
  easy: 'text-emerald-300 border-emerald-400/30 bg-emerald-400/10',
  medium: 'text-sky-300 border-sky-400/30 bg-sky-400/10',
  hard: 'text-amber-300 border-amber-400/30 bg-amber-400/10',
  rare: 'text-fuchsia-300 border-fuchsia-400/30 bg-fuchsia-400/10',
};

export const READINESS_STYLES: Record<string, { label: { id: string; en: string }; className: string }> = {
  high: { label: { id: 'Siap', en: 'Ready' }, className: 'text-emerald-300' },
  moderate: { label: { id: 'Sedang', en: 'Moderate' }, className: 'text-amber-300' },
  low: { label: { id: 'Rendah', en: 'Low' }, className: 'text-danger-400' },
  insufficient_data: { label: { id: 'Data kurang', en: 'Insufficient' }, className: 'text-slate-400' },
};
