import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, Field, Input, Modal, ProgressBar, Select, SkeletonCard } from '@/components/ui';
import { ProgressRing } from '@/components/ui/ProgressRing';
import {
  useAddNutritionLog,
  useAiStatus,
  useDeleteNutritionItem,
  useFoodSearch,
  useNutritionJournal,
  useProposeNutritionTarget,
  useApplyNutritionTarget,
  useSetNutritionTarget,
  useNutritionTargets,
} from '@/hooks/queries';
import { useT, useLocale } from '@/store/ui';
import { cn, formatNumber, MEAL_LABELS, mealLabel, todayISO } from '@/lib/utils';
import type { FoodItem, NutritionLog } from '@/types';
import { FavoritesPanel, FavoriteToggle } from './FavoritesPanel';

const MEAL_ICON_BG: Record<string, string> = {
  breakfast: 'bg-amber-400/15',
  lunch: 'bg-brand-400/15',
  dinner: 'bg-accent-500/15',
  snack: 'bg-emerald-400/15',
};

export function NutritionPage() {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const dateLocale = locale === 'id' ? 'id-ID' : 'en-US';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [date, setDate] = useState(todayISO());
  const { data: journal, isLoading } = useNutritionJournal(date);
  const { data: aiStatus } = useAiStatus();
  const deleteItem = useDeleteNutritionItem();
  const [addOpen, setAddOpen] = useState(() => params.get('add') === '1');
  const [view, setView] = useState<'journal' | 'favorites'>(() => (params.get('view') === 'favorites' ? 'favorites' : 'journal'));
  const [targetOpen, setTargetOpen] = useState(() => params.get('recommend') === '1');

  // Deep-links are one-shot: clear them so closing a modal does not re-open it.
  useEffect(() => {
    if (!params.has('add') && !params.has('recommend') && !params.has('view')) return;
    const next = new URLSearchParams(params);
    next.delete('add');
    next.delete('recommend');
    next.delete('view');
    setParams(next, { replace: true });
  }, [params, setParams]);

  const shiftDate = (delta: number) => {
    const d = new Date(date);
    d.setDate(d.getDate() + delta);
    setDate(d.toISOString().slice(0, 10));
  };

  const totals = journal?.totals ?? { calories: 0, protein: 0, carbs: 0, fat: 0 };
  const target = journal?.target;
  const caloriesLeft = target ? Math.max(0, target.calories - totals.calories) : 0;
  const over = target ? totals.calories > target.calories : false;

  const logsByMeal = (journal?.logs ?? []).reduce<Record<string, NutritionLog[]>>((acc, log) => {
    acc[log.mealType] = acc[log.mealType] ?? [];
    acc[log.mealType].push(log);
    return acc;
  }, {});

  if (isLoading) return <SkeletonCard lines={5} />;

  const macros = [
    { key: 'protein' as const, label: t('nutrition.protein'), bar: 'bg-brand-400', text: 'text-brand-300' },
    { key: 'carbs' as const, label: t('nutrition.carbs'), bar: 'bg-accent-400', text: 'text-accent-400' },
    { key: 'fat' as const, label: t('nutrition.fat'), bar: 'bg-gold-400', text: 'text-gold-400' },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <header className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-brand-400">
            <AppIcon name="nutrition" size={12} className="h-3 w-3" />
            {t('nutrition.journal')}
          </div>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-white">{t('nutrition.title')}</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {isId ? 'Catat makanan dan pantau kalori serta makro harian' : 'Log food and track daily calories and macros'}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setTargetOpen(true)} icon={<AppIcon name="target" size={16} className="h-4 w-4" />}>
          {t('nutrition.targets')}
        </Button>
      </header>

      {/* Date navigator */}
      <div className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-surface-900/60 px-2 py-1.5">
        <button onClick={() => shiftDate(-1)} className="btn-ghost min-h-[40px] p-1.5" aria-label={t('nutrition.prevDay')}>
          <AppIcon name="back" size={16} className="h-4 w-4" />
        </button>
        <span className="text-xs font-medium text-slate-300">
          {date === todayISO() ? t('common.today') : new Date(date).toLocaleDateString(dateLocale, { day: 'numeric', month: 'long' })}
        </span>
        <button onClick={() => shiftDate(1)} className="btn-ghost min-h-[40px] p-1.5" aria-label={t('nutrition.nextDay')} disabled={date >= todayISO()}>
          <AppIcon name="forward" size={16} className="h-4 w-4" />
        </button>
      </div>

      {/* Summary card */}
      <Card glow={over ? 'amber' : 'brand'} accent>
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          <div className="flex shrink-0 flex-col items-center">
            <ProgressRing
              value={totals.calories}
              max={target?.calories ?? Math.max(totals.calories, 2000)}
              size={124}
              stroke={9}
              tone={over ? 'gold' : 'brand'}
              center={
                target
                  ? formatNumber(caloriesLeft)
                  : formatNumber(totals.calories)
              }
              caption={target ? t('dashboard.caloriesLeft') : t('common.kcal')}
              ariaLabel={`${t('nutrition.calories')} ${formatNumber(totals.calories)}/${formatNumber(target?.calories ?? totals.calories)}`}
            />
            <p className="mt-2 text-center text-[11px] text-slate-400">
              {target ? (
                <>
                  <span className="num text-slate-200">{formatNumber(totals.calories)}</span>
                  <span className="text-slate-600">
                    {' '}/ <span className="num">{formatNumber(target.calories)}</span> {t('common.kcal')}
                  </span>
                </>
              ) : (
                <span className="text-slate-500">{t('nutrition.calories')}</span>
              )}
            </p>
            {target && (
              <Badge tone={over ? 'warn' : 'brand'} className="mt-2">
                {over ? `+${formatNumber(totals.calories - target.calories)}` : `−${formatNumber(caloriesLeft)}`} {t('common.kcal')}
              </Badge>
            )}
          </div>

          <div className="w-full flex-1 space-y-3">
            {macros.map(({ key, label, bar, text }) => {
              const value = totals[key];
              const goal = target?.[key];
              return (
                <div key={key}>
                  <div className="mb-1 flex items-baseline justify-between">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</span>
                    <span className="text-[11px] font-medium text-slate-400">
                      <span className={cn('num', text)}>{Math.round(value)}</span>
                      {goal ? <span className="text-slate-600">/{Math.round(goal)}g</span> : 'g'}
                    </span>
                  </div>
                  <ProgressBar value={value} max={goal ?? Math.max(value, 100)} height="h-1.5" barClassName={bar} />
                </div>
              );
            })}
            {!target && (
              <button onClick={() => setTargetOpen(true)} className="text-[11px] font-medium text-brand-400 hover:text-brand-300">
                {t('nutrition.aiProposal')} →
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* Journal / Favorites switch */}
      <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-surface-900/60 p-1">
        {(
          [
            { value: 'journal', label: t('nutrition.journal'), icon: 'forkKnife' as const },
            { value: 'favorites', label: t('nutrition.favorites'), icon: 'star' as const },
          ] as const
        ).map(({ value, label, icon }) => (
          <button
            key={value}
            onClick={() => setView(value)}
            aria-pressed={view === value}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
              view === value ? 'bg-brand-500/15 text-brand-300' : 'text-slate-500 hover:text-slate-300',
            )}
          >
            <AppIcon name={icon} size={14} className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {view === 'favorites' && <FavoritesPanel />}

      {view === 'journal' && (
        <>
          {/* Actions */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              onClick={() => navigate('/nutrition/scanner')}
              disabled={!aiStatus?.configured}
              title={!aiStatus?.configured ? t('nutrition.aiUnavailable') : undefined}
              icon={<AppIcon name="camera" size={16} className="h-4 w-4" />}
            >
              {t('nutrition.scanFood')}
            </Button>
            <Button variant="secondary" onClick={() => setAddOpen(true)} icon={<AppIcon name="search" size={16} className="h-4 w-4" />}>
              {t('nutrition.manualEntry')}
            </Button>
          </div>

          {!aiStatus?.configured && (
            <p className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] text-slate-500">
              <AppIcon name="info" size={14} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {t('nutrition.aiUnavailable')}
            </p>
          )}

          {/* Meals */}
          {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((meal) => {
            const logs = logsByMeal[meal] ?? [];
            const mealCalories = logs.reduce((sum, l) => sum + l.items.reduce((s, i) => s + i.calories, 0), 0);
            return (
              <Card key={meal}>
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className={cn('grid h-9 w-9 place-items-center rounded-xl text-base', MEAL_ICON_BG[meal])}>
                      {MEAL_LABELS[meal].icon}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{mealLabel(meal, locale)}</h3>
                      {mealCalories > 0 && (
                        <p className="text-[11px] text-slate-500">
                          <span className="num">{formatNumber(mealCalories)}</span> {t('common.kcal')}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => setAddOpen(true)}
                    className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 text-slate-400 transition-colors hover:border-brand-400/40 hover:text-brand-400"
                    aria-label={`${t('nutrition.addFood')} ${mealLabel(meal, locale)}`}
                  >
                    <AppIcon name="addPlain" size={16} className="h-4 w-4" />
                  </button>
                </div>

                {logs.length === 0 ? (
                  <button
                    onClick={() => setAddOpen(true)}
                    className="w-full rounded-xl border border-dashed border-white/[0.08] py-3 text-center text-[11px] text-slate-600 transition-colors hover:border-brand-400/30 hover:text-slate-400"
                  >
                    {t('nutrition.noFood')} · {t('nutrition.addFood')}
                  </button>
                ) : (
                  <div className="space-y-1">
                    {logs.flatMap((log) =>
                      log.items.map((item) => (
                        <div key={item.id} className="flex items-center gap-2 rounded-xl bg-white/[0.02] px-2.5 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-slate-200">{item.name}</p>
                            <p className="text-[10px] text-slate-500">
                              {item.quantity}× {item.servingLabel} · P{Math.round(item.protein)} K{Math.round(item.carbs)} L
                              {Math.round(item.fat)}
                            </p>
                          </div>
                          <span className="num shrink-0 text-xs font-medium text-slate-300">{formatNumber(item.calories)}</span>
                          <button
                            onClick={() => deleteItem.mutate(item.id)}
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-white/[0.05] hover:text-danger-400"
                            aria-label={t('common.delete')}
                          >
                            <AppIcon name="delete" size={13} className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )),
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </>
      )}

      <AddFoodModal open={addOpen} onClose={() => setAddOpen(false)} date={date} />
      <TargetModal open={targetOpen} onClose={() => setTargetOpen(false)} />
    </div>
  );
}

function AddFoodModal({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const [search, setSearch] = useState('');
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('lunch');
  const [selected, setSelected] = useState<FoodItem | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [custom, setCustom] = useState({ name: '', calories: '', protein: '', carbs: '', fat: '' });
  const { data: foods } = useFoodSearch(search);
  const addLog = useAddNutritionLog();

  const reset = () => {
    setSelected(null);
    setQuantity('1');
    setCustom({ name: '', calories: '', protein: '', carbs: '', fat: '' });
    setSearch('');
  };

  const handleSave = async () => {
    const items = selected
      ? [
          {
            foodItemId: selected.id,
            name: selected.name,
            quantity: Number(quantity),
            servingLabel: selected.servingLabel,
            calories: selected.calories,
            protein: selected.protein,
            carbs: selected.carbs,
            fat: selected.fat,
          },
        ]
      : [
          {
            name: custom.name,
            quantity: 1,
            servingLabel: t('nutrition.customServing'),
            calories: Number(custom.calories) || 0,
            protein: Number(custom.protein) || 0,
            carbs: Number(custom.carbs) || 0,
            fat: Number(custom.fat) || 0,
          },
        ];

    try {
      await addLog.mutateAsync({ mealType, date, items });
      reset();
      onClose();
    } catch {
      // Modal stays open with the user's input intact; React Query keeps the
      // failure on `addLog.isError`.
    }
  };

  const canSave = selected ? Number(quantity) > 0 : custom.name.trim().length > 0;

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title={t('nutrition.addFood')}
      size="lg"
      footer={
        <>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => {
              reset();
              onClose();
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button className="flex-1" onClick={handleSave} loading={addLog.isPending} disabled={!canSave}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label={t('nutrition.mealType')}>
          <Select value={mealType} onChange={(e) => setMealType(e.target.value as typeof mealType)}>
            {Object.keys(MEAL_LABELS).map((key) => (
              <option key={key} value={key}>
                {mealLabel(key, locale)}
              </option>
            ))}
          </Select>
        </Field>

        {!selected ? (
          <>
            <Field label={t('nutrition.searchFood')}>
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('nutrition.searchPlaceholder')} autoFocus />
            </Field>

            {foods && foods.length > 0 && (
              <div className="max-h-56 space-y-1 overflow-y-auto">
                {foods.map((food) => (
                  <button
                    key={food.id}
                    onClick={() => setSelected(food)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.06] px-3 py-2 text-left transition-colors hover:border-brand-400/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-200">{food.name}</p>
                      <p className="text-[10px] text-slate-500">{food.servingLabel}</p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">
                      <span className="num">{Math.round(food.calories)}</span> {t('common.kcal')}
                    </span>
                    <span className="shrink-0">
                      <FavoriteToggle foodItemId={food.id} />
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/[0.07]" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-surface-900 px-2 text-[10px] uppercase tracking-widest text-slate-600">{t('nutrition.orManual')}</span>
              </div>
            </div>

            <Input value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder={t('nutrition.foodNamePlaceholder')} />
            <div className="grid grid-cols-4 gap-2">
              {[
                ['calories', t('common.kcal')],
                ['protein', 'P (g)'],
                ['carbs', 'K (g)'],
                ['fat', 'L (g)'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block text-[10px] text-slate-500">{label}</label>
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={custom[key as keyof typeof custom]}
                    onChange={(e) => setCustom({ ...custom, [key]: e.target.value })}
                    className="text-center text-xs"
                    placeholder="0"
                  />
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-brand-400/25 bg-brand-400/[0.07] p-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">{selected.name}</p>
                  <p className="text-[11px] text-slate-400">{selected.servingLabel}</p>
                </div>
                <button onClick={() => setSelected(null)} className="text-xs font-medium text-brand-400">
                  {t('common.edit')}
                </button>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                {[
                  [Math.round(selected.calories * Number(quantity || 0)), t('common.kcal')],
                  [Math.round(selected.protein * Number(quantity || 0)), 'P'],
                  [Math.round(selected.carbs * Number(quantity || 0)), 'K'],
                  [Math.round(selected.fat * Number(quantity || 0)), 'L'],
                ].map(([val, label]) => (
                  <div key={label}>
                    <p className="num font-display text-sm font-bold text-white">{val}</p>
                    <p className="text-[9px] text-slate-500">{label}</p>
                  </div>
                ))}
              </div>
            </div>

            <Field label={t('nutrition.quantity')}>
              <Input type="number" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="text-center" />
            </Field>
          </div>
        )}
      </div>
    </Modal>
  );
}

function TargetModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const { data } = useNutritionTargets();
  const setTarget = useSetNutritionTarget();
  const propose = useProposeNutritionTarget();
  const applyTarget = useApplyNutritionTarget();
  const [form, setForm] = useState({
    calories: data?.current?.calories ?? 2200,
    protein: data?.current?.protein ?? 140,
    carbs: data?.current?.carbs ?? 250,
    fat: data?.current?.fat ?? 70,
  });
  const [proposal, setProposal] = useState<{
    id: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    confidence: string;
    reasoning: string[];
  } | null>(null);

  const handlePropose = async () => {
    try {
      const result = await propose.mutateAsync();
      setProposal({ id: result.recommendation.id, ...result.proposal });
    } catch {
      // `propose.isError` renders the message below.
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('nutrition.targets')}
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button
            className="flex-1"
            onClick={async () => {
              try {
                await setTarget.mutateAsync(form);
                onClose();
              } catch {
                // `setTarget.isError` drives the inline message below.
              }
            }}
            loading={setTarget.isPending}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Button variant="secondary" className="w-full" onClick={handlePropose} loading={propose.isPending} icon={<AppIcon name="ai" size={16} className="h-4 w-4" />}>
          {t('nutrition.aiProposal')}
        </Button>

        {propose.isError && (
          <p className="rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">{(propose.error as Error).message}</p>
        )}
        {setTarget.isError && (
          <p className="rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">{(setTarget.error as Error).message}</p>
        )}

        {proposal && (
          <div className="rounded-xl border border-accent-400/25 bg-accent-500/[0.08] p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-accent-200">{t('nutrition.aiRecommendation')}</p>
              <Badge tone="accent">{proposal.confidence}</Badge>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                [proposal.calories, t('common.kcal')],
                [proposal.protein, 'P'],
                [proposal.carbs, 'K'],
                [proposal.fat, 'L'],
              ].map(([val, label]) => (
                <div key={label}>
                  <p className="num font-display text-sm font-bold text-white">{Math.round(Number(val))}</p>
                  <p className="text-[9px] text-slate-500">{label}</p>
                </div>
              ))}
            </div>
            {proposal.reasoning.length > 0 && (
              <ul className="mt-2 space-y-0.5">
                {proposal.reasoning.map((r, i) => (
                  <li key={i} className="text-[10px] leading-relaxed text-slate-400">
                    • {r}
                  </li>
                ))}
              </ul>
            )}
            <Button
              size="sm"
              className="mt-2 w-full"
              onClick={async () => {
                await applyTarget.mutateAsync(proposal.id);
                onClose();
              }}
              loading={applyTarget.isPending}
            >
              {t('nutrition.applyTarget')}
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {[
            ['calories', t('nutrition.calories')],
            ['protein', t('nutrition.protein')],
            ['carbs', t('nutrition.carbs')],
            ['fat', t('nutrition.fat')],
          ].map(([key, label]) => (
            <Field key={key} label={label}>
              <Input
                type="number"
                inputMode="numeric"
                value={form[key as keyof typeof form]}
                onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                className="text-center"
              />
            </Field>
          ))}
        </div>
        <p className="text-[10px] leading-relaxed text-slate-600">
          {isId ? 'Target dapat disesuaikan kapan saja.' : 'Targets can be adjusted anytime.'}
        </p>
      </div>
    </Modal>
  );
}
