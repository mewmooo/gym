import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppIcon } from '@/components/ui/AppIcon';
import { Button, Card, EmptyState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/store/ui';
import { formatNumber } from '@/lib/utils';
import type { FoodItem } from '@/types';

interface FavoriteRow {
  id: string;
  createdAt: string;
  foodItem: FoodItem;
}

export interface FavoritesPanelProps {
  /** Called when the user wants to log a favorite into the journal. */
  onLog?: (food: FoodItem) => void;
}

/** Compact macro readout used on each favourite row. */
function MacroPills({ food }: { food: FoodItem }) {
  const t = useT();
  const macros = [
    { label: 'P', value: food.protein, className: 'text-brand-300' },
    { label: 'K', value: food.carbs, className: 'text-accent-400' },
    { label: 'L', value: food.fat, className: 'text-gold-400' },
  ];
  return (
    <div className="flex items-center gap-2 text-[10px] text-slate-500" aria-label={t('nutrition.favorites')}>
      {macros.map((m) => (
        <span key={m.label} className="inline-flex items-baseline gap-0.5">
          <span className={m.className}>{m.label}</span>
          <span className="num text-slate-400">{Math.round(m.value)}</span>
        </span>
      ))}
    </div>
  );
}

/**
 * Food favourites & food memory (PRD 9.5 / FR-15).
 * Favourites speed up repeat logging and feed the AI's food preferences.
 */
export function FavoritesPanel({ onLog }: FavoritesPanelProps) {
  const t = useT();
  const qc = useQueryClient();
  const [removing, setRemoving] = useState<string | null>(null);

  const { data: favorites, isLoading } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => api.get<FavoriteRow[]>('/nutrition/favorites'),
  });

  const removeFavorite = useMutation({
    mutationFn: (id: string) => api.delete(`/nutrition/favorites/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['favorites'] });
      setRemoving(null);
    },
  });

  if (isLoading) {
    return (
      <div className="grid place-items-center py-10">
        <Spinner className="h-6 w-6 text-brand-400" />
      </div>
    );
  }

  if (!favorites || favorites.length === 0) {
    return (
      <EmptyState
        icon={<AppIcon name="star" size={26} />}
        title={t('favorites.emptyTitle')}
        description={t('favorites.emptyDesc')}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2.5">
        <AppIcon name="star" size={16} className="h-4 w-4 shrink-0 text-amber-300" />
        <p className="text-[11px] leading-relaxed text-slate-400">{t('favorites.helper')}</p>
      </div>

      <div className="space-y-2">
        {favorites.map((fav) => (
          <Card key={fav.id} className="flex items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-amber-400/20 bg-amber-400/10">
              <AppIcon name="star" size={18} className="text-amber-300" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-100">{fav.foodItem.name}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span className="text-[10px] text-slate-500">{fav.foodItem.servingLabel}</span>
                <span className="text-[10px] font-medium text-slate-400">
                  <span className="num">{formatNumber(fav.foodItem.calories)}</span> {t('common.kcal')}
                </span>
                <MacroPills food={fav.foodItem} />
              </div>
            </div>
            {onLog && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onLog(fav.foodItem)}
                aria-label={`${t('favorites.logFood')} ${fav.foodItem.name}`}
                icon={<AppIcon name="addPlain" size={14} />}
              >
                {t('favorites.logFood')}
              </Button>
            )}
            <button
              onClick={() => {
                setRemoving(fav.id);
                removeFavorite.mutate(fav.id);
              }}
              disabled={removing === fav.id && removeFavorite.isPending}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-white/[0.05] hover:text-danger-400 disabled:opacity-50"
              aria-label={`${t('common.delete')} ${fav.foodItem.name}`}
            >
              <AppIcon name="delete" size={15} />
            </button>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Compact row used inside the food search results to toggle a favourite. */
export function FavoriteToggle({ foodItemId }: { foodItemId: string }) {
  const t = useT();
  const qc = useQueryClient();
  const { data: favorites } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => api.get<FavoriteRow[]>('/nutrition/favorites'),
  });

  const isFavorite = Boolean(favorites?.some((f) => f.foodItem.id === foodItemId));

  const add = useMutation({
    mutationFn: () => api.post('/nutrition/favorites', { foodItemId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/nutrition/favorites/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['favorites'] }),
  });

  const row = favorites?.find((f) => f.foodItem.id === foodItemId);

  // Rendered as a <button> we would nest inside the food-row <button>, which is
  // invalid HTML (React logs a validateDOMNesting error and browsers reflow the
  // tree). A span with button semantics keeps it interactive without nesting.
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        if (isFavorite && row) remove.mutate(row.id);
        else add.mutate();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        if (isFavorite && row) remove.mutate(row.id);
        else add.mutate();
      }}
      className={isFavorite ? 'inline-flex text-amber-300' : 'inline-flex text-slate-600 hover:text-amber-300'}
      aria-label={isFavorite ? t('favorites.removeLabel') : t('favorites.addLabel')}
      aria-pressed={isFavorite}
    >
      <AppIcon name="star" size={16} />
    </span>
  );
}
