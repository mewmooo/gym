import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppIcon, type IconName } from '@/components/ui/AppIcon';
import { Badge, Button, Card, EmptyState, SectionHeader, SkeletonCard } from '@/components/ui';
import { api } from '@/lib/api';
import { useLocale, useT } from '@/store/ui';
import { cn, relativeDay } from '@/lib/utils';
import type { Locale } from '@/lib/i18n';

// ── Types ──

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  content: string;
  readAt: string | null;
  createdAt: string;
  status: string;
}

export interface NotificationPreference {
  id: string;
  category: string;
  enabled: boolean;
  timeOfDay: string | null;
}

type Category = 'workout' | 'nutrition' | 'habit' | 'recovery' | 'insight' | 'achievement' | 'goal';

interface NotificationsResponse {
  items: AppNotification[];
  unread: number;
}

// ── Hooks (local to this page — see /src/hooks/queries.ts for shared ones) ──

function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<NotificationsResponse>('/notifications'),
  });
}

function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<{ read: boolean }>(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ readAll: boolean }>('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

function useNotificationPreferences() {
  return useQuery({
    queryKey: ['notification-prefs'],
    queryFn: () => api.get<NotificationPreference[]>('/notifications/preferences'),
  });
}

function useUpdateNotificationPreference() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      category,
      enabled,
      timeOfDay,
    }: {
      category: string;
      enabled?: boolean;
      timeOfDay?: string | null;
    }) =>
      api.put<NotificationPreference>(`/notifications/preferences/${category}`, { enabled, timeOfDay }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notification-prefs'] }),
  });
}

// ── Category meta ──

const CATEGORY_META: Record<Category, { label: { id: string; en: string }; icon: IconName; className: string }> = {
  workout: { label: { id: 'Latihan', en: 'Workout' }, icon: 'workout', className: 'bg-brand-400/15 text-brand-300' },
  nutrition: { label: { id: 'Nutrisi', en: 'Nutrition' }, icon: 'nutrition', className: 'bg-amber-400/15 text-amber-300' },
  habit: { label: { id: 'Kebiasaan', en: 'Habits' }, icon: 'check', className: 'bg-sky-400/15 text-sky-300' },
  recovery: { label: { id: 'Recovery', en: 'Recovery' }, icon: 'heartPulse', className: 'bg-rose-400/15 text-rose-300' },
  insight: { label: { id: 'AI Insight', en: 'AI Insight' }, icon: 'ai', className: 'bg-accent-500/15 text-accent-400' },
  achievement: { label: { id: 'Pencapaian', en: 'Achievements' }, icon: 'trophy', className: 'bg-amber-500/15 text-amber-300' },
  goal: { label: { id: 'Tujuan', en: 'Goals' }, icon: 'target', className: 'bg-brand-500/15 text-brand-300' },
};

const CATEGORY_ORDER: Category[] = ['workout', 'nutrition', 'habit', 'recovery', 'insight', 'achievement', 'goal'];

const FALLBACK_META: { label: { id: string; en: string }; icon: IconName; className: string } = {
  label: { id: 'Notifikasi', en: 'Notifications' },
  icon: 'bell',
  className: 'bg-white/[0.06] text-slate-400',
};

function metaFor(type: string) {
  return CATEGORY_META[type as Category] ?? FALLBACK_META;
}

// ── Helpers ──

function dayBucket(value: string): 'today' | 'yesterday' | 'older' {
  const target = new Date(value);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);
  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  return 'older';
}

function relativeTime(value: string, locale: Locale): string {
  const mins = Math.floor((Date.now() - new Date(value).getTime()) / 60_000);
  const isId = locale === 'id';
  if (mins < 1) return isId ? 'Baru saja' : 'Just now';
  if (mins < 60) return isId ? `${mins} menit lalu` : `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return isId ? `${hours} jam lalu` : `${hours} h ago`;
  return relativeDay(value, locale);
}

function toTimeInputValue(timeOfDay: string | null | undefined): string {
  if (!timeOfDay) return '';
  const match = /^(\d{2}):(\d{2})/.exec(timeOfDay);
  return match ? `${match[1]}:${match[2]}` : '';
}

// ── Page ──

type Segment = 'list' | 'prefs';

export function NotificationsPage() {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const [segment, setSegment] = useState<Segment>('list');

  const { data, isLoading } = useNotifications();
  const { data: prefs, isLoading: prefsLoading } = useNotificationPreferences();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const updatePref = useUpdateNotificationPreference();

  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;

  const groups = useMemo(() => {
    const buckets: Record<'today' | 'yesterday' | 'older', AppNotification[]> = {
      today: [],
      yesterday: [],
      older: [],
    };
    for (const item of items) buckets[dayBucket(item.createdAt)].push(item);
    const labels: Record<'today' | 'yesterday' | 'older', string> = {
      today: t('common.today'),
      yesterday: t('common.yesterday'),
      older: t('notifications.earlier'),
    };
    return (['today', 'yesterday', 'older'] as const)
      .map((key) => ({ key, label: labels[key], items: buckets[key] }))
      .filter((group) => group.items.length > 0);
  }, [items, t]);

  const prefByCategory = useMemo(() => {
    const map = new Map<string, NotificationPreference>();
    for (const pref of prefs ?? []) map.set(pref.category, pref);
    return map;
  }, [prefs]);

  const segments: Array<{ value: Segment; label: string; icon: IconName; badge?: number }> = [
    { value: 'list', label: t('notifications.title'), icon: 'bell', badge: unread },
    { value: 'prefs', label: t('profile.settings'), icon: 'settings' },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <header className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-brand-400">
            <AppIcon name="bell" size={12} className="h-3 w-3" />
            {t('profile.notifications')}
          </div>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-white">{t('notifications.title')}</h1>
          <p className="mt-0.5 text-xs text-slate-400">{t('notifications.subtitle')}</p>
        </div>
        {unread > 0 && (
          <Badge tone="brand">
            <span className="num">{unread}</span> {t('notifications.new')}
          </Badge>
        )}
      </header>

      {/* Segmented control */}
      <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-surface-900/60 p-1">
        {segments.map(({ value, label, icon, badge }) => (
          <button
            key={value}
            onClick={() => setSegment(value)}
            aria-pressed={segment === value}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
              segment === value ? 'bg-brand-500/15 text-brand-300' : 'text-slate-500 hover:text-slate-300',
            )}
          >
            <AppIcon name={icon} size={14} className="h-3.5 w-3.5" />
            {label}
            {badge ? (
              <span className={cn('num rounded-full px-1.5 text-[10px]', segment === value ? 'bg-brand-400/20' : 'bg-white/[0.05]')}>
                {badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {segment === 'list' ? (
        <>
          {unread > 0 && (
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => markAllRead.mutate()}
              loading={markAllRead.isPending}
              icon={<AppIcon name="checkRead" size={16} className="h-4 w-4" />}
            >
              {t('notifications.markAllRead')}
            </Button>
          )}

          {isLoading ? (
            <SkeletonCard lines={3} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<AppIcon name="bell" size={32} className="h-8 w-8" />}
              title={t('notifications.empty')}
              description={t('notifications.emptyDesc')}
            />
          ) : (
            groups.map((group) => (
              <section key={group.key} className="space-y-2">
                <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{group.label}</p>
                <div className="space-y-2">
                  {group.items.map((item) => {
                    const isUnread = item.readAt === null;
                    const meta = metaFor(item.type);
                    return (
                      <button
                        key={item.id}
                        onClick={() => isUnread && markRead.mutate(item.id)}
                        disabled={!isUnread || markRead.isPending}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-2xl border px-3 py-3 text-left transition-colors disabled:cursor-default',
                          isUnread
                            ? 'border-brand-400/25 bg-brand-400/[0.06] hover:bg-brand-400/[0.1]'
                            : 'border-white/[0.05] bg-white/[0.015]',
                        )}
                      >
                        <div className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', meta.className, !isUnread && 'opacity-60')}>
                          <AppIcon name={meta.icon} size={16} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start gap-2">
                            <p className={cn('min-w-0 flex-1 text-sm', isUnread ? 'font-semibold text-white' : 'font-medium text-slate-300')}>
                              {item.title}
                            </p>
                            {isUnread && (
                              <span className="mt-1.5 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wide text-brand-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
                                {t('notifications.new')}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{item.content}</p>
                          <p className="mt-1 text-[10px] text-slate-600">{relativeTime(item.createdAt, locale)}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </>
      ) : (
        <>
          {/* PRD 18.2 — user stays in control */}
          <Card glow="accent" accent>
            <div className="flex items-start gap-2.5">
              <AppIcon name="ai" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
              <p className="text-[11px] leading-relaxed text-slate-300">{t('notifications.aiNote')}</p>
            </div>
          </Card>

          <Card>
            <SectionHeader
              title={t('notifications.preferences')}
              icon={<AppIcon name="settings" size={16} className="h-4 w-4 text-slate-400" />}
            />

            {prefsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="skeleton h-11" />
                ))}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05]">
                {CATEGORY_ORDER.map((category) => {
                  const meta = CATEGORY_META[category];
                  const pref = prefByCategory.get(category);
                  const enabled = pref?.enabled ?? true;
                  const timeValue = toTimeInputValue(pref?.timeOfDay);

                  return (
                    <div key={category} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', meta.className)}>
                          <AppIcon name={meta.icon} size={16} className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-200">{meta.label[locale]}</p>
                          <p className={cn('text-[10px] font-medium', enabled ? 'text-brand-300' : 'text-slate-500')}>
                            {enabled ? (isId ? 'Aktif' : 'On') : isId ? 'Nonaktif' : 'Off'}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <input
                          type="time"
                          value={timeValue}
                          disabled={!enabled || updatePref.isPending}
                          onChange={(e) =>
                            updatePref.mutate({
                              category,
                              timeOfDay: e.target.value === '' ? null : e.target.value,
                            })
                          }
                          className="input w-[92px] px-2 py-1 text-xs disabled:opacity-40"
                          aria-label={isId ? `Waktu pengingat ${meta.label.id}` : `Reminder time ${meta.label.en}`}
                        />
                        <button
                          onClick={() => updatePref.mutate({ category, enabled: !enabled })}
                          disabled={updatePref.isPending}
                          className={cn(
                            'relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-50',
                            enabled ? 'border-brand-400/40 bg-brand-500' : 'border-white/10 bg-white/10',
                          )}
                          role="switch"
                          aria-checked={enabled}
                          aria-label={isId ? `Aktifkan notifikasi ${meta.label.id}` : `Enable notifications ${meta.label.en}`}
                        >
                          <span
                            className={cn(
                              'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform',
                              enabled ? 'translate-x-[21px]' : 'translate-x-0.5',
                            )}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <p className="px-1 text-[10px] leading-relaxed text-slate-600">{t('notifications.prefsNote')}</p>
        </>
      )}
    </div>
  );
}
