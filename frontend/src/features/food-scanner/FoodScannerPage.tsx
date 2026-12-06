import { useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, ChipIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, Field, Input, Select, Spinner } from '@/components/ui';
import { useAiStatus, useAnalyzeFoodScan, useConfirmFoodScan, useUploadFoodScan } from '@/hooks/queries';
import { useLocale, useT } from '@/store/ui';
import { cn, MEAL_LABELS, mealLabel } from '@/lib/utils';
import type { FoodScanResult } from '@/types';

type Confidence = 'high' | 'medium' | 'low';

const CONFIDENCE_META: Record<Confidence, { icon: 'check' | 'info' | 'warning'; tone: 'brand' | 'warn' | 'danger' }> = {
  high: { icon: 'check', tone: 'brand' },
  medium: { icon: 'info', tone: 'warn' },
  low: { icon: 'warning', tone: 'danger' },
};

/** The nutrition-log API stores confidence as a 0..1 score, not a label. */
const CONFIDENCE_SCORE: Record<Confidence, number> = { high: 0.9, medium: 0.6, low: 0.35 };

/** Confidence shown with icon + text label — never colour alone (§7.2). */
function ConfidenceBadge({ level, withPrefix = true }: { level: Confidence; withPrefix?: boolean }) {
  const t = useT();
  const meta = CONFIDENCE_META[level];
  return (
    <Badge tone={meta.tone}>
      <ChipIcon name={meta.icon} />
      {withPrefix && <span>{t('nutrition.confidence')}:</span>}
      <span>{t(`nutrition.confidence.${level}`)}</span>
    </Badge>
  );
}

/** Corner brackets overlay that frames the food for the camera. */
function GuideFrame({ active }: { active?: boolean }) {
  const corners = [
    'left-4 top-4 rounded-tl-xl border-l-2 border-t-2',
    'right-4 top-4 rounded-tr-xl border-r-2 border-t-2',
    'bottom-4 left-4 rounded-bl-xl border-b-2 border-l-2',
    'bottom-4 right-4 rounded-br-xl border-b-2 border-r-2',
  ];
  return (
    <>
      {corners.map((corner) => (
        <span
          key={corner}
          aria-hidden
          data-corner=""
          className={cn(
            'pointer-events-none absolute h-9 w-9 transition-colors',
            corner,
            active ? 'border-brand-300' : 'border-brand-400/70',
          )}
        />
      ))}
    </>
  );
}

export function FoodScannerPage() {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const { data: aiStatus } = useAiStatus();

  const upload = useUploadFoodScan();
  const analyze = useAnalyzeFoodScan();
  const confirm = useConfirmFoodScan();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanId, setScanId] = useState<string | null>(null);
  const [result, setResult] = useState<FoodScanResult | null>(null);
  const [clarification, setClarification] = useState<{ questions: string[]; reason: string } | null>(null);
  const [clarificationAnswer, setClarificationAnswer] = useState('');
  const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('lunch');
  const [editedItems, setEditedItems] = useState<FoodScanResult['items']>([]);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setPreviewUrl(URL.createObjectURL(file));
    setResult(null);
    setClarification(null);
    setConfirmError(null);
    setScanId(null);

    try {
      const uploaded = await upload.mutateAsync(file);
      setScanId(uploaded.scanId);

      const analysis = await analyze.mutateAsync({ scanId: uploaded.scanId });
      setResult(analysis.result);
      setEditedItems(analysis.result.items);
      setClarification(analysis.clarification);
    } catch {
      // Errors surface through `upload.isError` / `analyze.isError` below, so the
      // rejection is handled rather than escaping as an unhandled promise.
    }
  };

  const handleReanalyze = async () => {
    if (!scanId || !clarificationAnswer.trim()) return;
    try {
      const analysis = await analyze.mutateAsync({ scanId, clarification: clarificationAnswer });
      setResult(analysis.result);
      setEditedItems(analysis.result.items);
      setClarification(analysis.clarification);
      setClarificationAnswer('');
    } catch {
      // `analyze.isError` renders the message.
    }
  };

  const handleConfirm = async () => {
    if (!scanId) return;
    setConfirmError(null);
    try {
      // Map the scanned items onto the API's nutrition-log contract:
      // `portion` → `servingLabel` and the label confidence → a 0..1 score.
      await confirm.mutateAsync({
        scanId,
        mealType,
        items: editedItems.map((item) => ({
          name: item.name,
          servingLabel: item.portion,
          quantity: Number(item.quantity) || 1,
          calories: Number(item.calories) || 0,
          protein: Number(item.protein) || 0,
          carbs: Number(item.carbs) || 0,
          fat: Number(item.fat) || 0,
          confidence: CONFIDENCE_SCORE[item.confidence],
        })),
      });
      navigate('/nutrition', { replace: true });
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : t('error.generic'));
    }
  };

  const reset = () => {
    setPreviewUrl(null);
    setResult(null);
    setScanId(null);
    setClarification(null);
    setConfirmError(null);
  };

  const isProcessing = upload.isPending || analyze.isPending;
  const scanError = (upload.error ?? analyze.error) as Error | null;
  const offline = aiStatus != null && !aiStatus.configured;
  const isId = locale === 'id';

  const updateItem = (idx: number, patch: Partial<FoodScanResult['items'][number]>) =>
    setEditedItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const totals = editedItems.reduce(
    (acc, item) => {
      const qty = Number(item.quantity) || 0;
      return {
        calories: acc.calories + (Number(item.calories) || 0) * qty,
        protein: acc.protein + (Number(item.protein) || 0) * qty,
        carbs: acc.carbs + (Number(item.carbs) || 0) * qty,
        fat: acc.fat + (Number(item.fat) || 0) * qty,
      };
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );

  // AI status still loading — avoid flashing the offline state.
  if (aiStatus === undefined) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner className="h-8 w-8 text-brand-400" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-lg animate-fade-in pb-8">
      <div className="mb-4 flex items-center gap-3 pt-1">
        <button onClick={() => navigate('/nutrition')} className="btn-ghost -ml-2 p-2" aria-label={t('common.back')}>
          <AppIcon name="back" size={20} className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-bold text-white">{t('nutrition.scanner')}</h1>
          <p className="text-xs text-slate-500">{t('scanner.subtitle')}</p>
        </div>
        {offline && (
          <Badge tone="warn">
            <ChipIcon name="wifiOff" />
            Offline
          </Badge>
        )}
      </div>

      {/* Declared, graceful offline state — the viewfinder stays usable. */}
      {offline && (
        <Card className="mb-3 border-amber-400/25 bg-amber-500/[0.06]">
          <div className="flex items-start gap-2.5">
            <AppIcon name="warning" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-amber-200">{t('ai.unavailable')}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-amber-200/70">{t('nutrition.aiUnavailable')}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Camera viewfinder */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-surface-900 shadow-card">
        <div className="relative aspect-[4/5] max-h-[62vh] w-full">
          {previewUrl ? (
            <img src={previewUrl} alt={t('scanner.preview')} className="h-full w-full object-cover" />
          ) : (
            <>
              <div className="absolute inset-0 bg-mesh-dark" />
              <div
                className="absolute inset-0 opacity-40"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />
              <div className="relative flex h-full flex-col items-center justify-center px-8 text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-400/20 to-accent-500/20">
                  <AppIcon name="scanner" size={30} className="h-[30px] w-[30px] text-brand-300" />
                </div>
                <p className="mt-4 text-sm font-medium text-slate-200">{t('scanner.yourPhoto')}</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">{t('scanner.aiDesc')}</p>
              </div>
            </>
          )}
          <GuideFrame active={Boolean(previewUrl)} />

          {/* Processing overlay */}
          {isProcessing && (
            <div className="absolute inset-0 grid place-items-center bg-surface-950/80 backdrop-blur-sm">
              <div className="text-center">
                <Spinner className="mx-auto h-9 w-9 text-brand-400" />
                <p className="mt-3 text-sm font-medium text-slate-200">{t('nutrition.analyzing')}</p>
              </div>
            </div>
          )}

          {/* Retake affordance while a preview is showing */}
          {previewUrl && !isProcessing && (
            <button
              onClick={reset}
              className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-surface-950/70 px-3 py-1.5 text-[11px] font-medium text-slate-200 backdrop-blur-md transition-colors hover:border-white/30"
            >
              <AppIcon name="refresh" size={13} className="h-3.5 w-3.5" />
              {t('scanner.retake')}
            </button>
          )}
        </div>

        {/* Capture / upload controls */}
        <div className="border-t border-white/[0.07] p-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              onClick={() => cameraInputRef.current?.click()}
              icon={<AppIcon name="camera" size={16} className="h-4 w-4" />}
            >
              {t('nutrition.takePhoto')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              icon={<AppIcon name="upload" size={16} className="h-4 w-4" />}
            >
              {t('nutrition.uploadPhoto')}
            </Button>
          </div>
          <button
            onClick={() => navigate('/nutrition')}
            className="mt-2 w-full rounded-xl py-1.5 text-[11px] font-medium text-slate-500 transition-colors hover:text-slate-300"
          >
            {t('nutrition.manualEntry')}
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />

      {/* Upload / analysis error */}
      {scanError && (
        <Card className="mt-3 border-danger-400/30 bg-danger-500/[0.07]">
          <div className="flex items-start gap-2.5">
            <AppIcon name="warning" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-danger-400" />
            <p className="flex-1 text-sm text-danger-400">{scanError.message || t('error.generic')}</p>
          </div>
          <Button variant="secondary" size="sm" className="mt-2" onClick={reset}>
            {t('common.retry')}
          </Button>
        </Card>
      )}

      {/* Clarification needed */}
      {clarification && (
        <Card className="mt-3 border-amber-400/30 bg-amber-500/[0.07]">
          <div className="mb-2 flex items-center gap-2">
            <AppIcon name="warning" size={16} className="h-4 w-4 text-amber-300" />
            <p className="text-sm font-semibold text-amber-200">{t('nutrition.clarification')}</p>
          </div>
          <p className="mb-2 text-xs text-slate-400">{clarification.reason}</p>
          <ul className="mb-3 space-y-1">
            {clarification.questions.map((q, i) => (
              <li key={i} className="flex gap-1.5 text-xs text-slate-300">
                <span className="num text-amber-400">{i + 1}.</span>
                {q}
              </li>
            ))}
          </ul>
          <Input
            value={clarificationAnswer}
            onChange={(e) => setClarificationAnswer(e.target.value)}
            placeholder={t('scanner.manualPlaceholder')}
          />
          <Button
            size="sm"
            className="mt-2 w-full"
            onClick={handleReanalyze}
            loading={analyze.isPending}
            disabled={!clarificationAnswer.trim()}
          >
            {t('scanner.reanalyze')}
          </Button>
        </Card>
      )}

      {/* Estimated result */}
      {result && (
        <>
          {/* Composition summary */}
          <Card className="mt-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-slate-500">{t('nutrition.scanResult')}</p>
                <p className="num font-display text-3xl font-bold leading-tight text-white">
                  {Math.round(totals.calories)}
                  <span className="ml-1 text-sm font-normal text-slate-500">{t('common.kcal')}</span>
                </p>
              </div>
              <ConfidenceBadge level={result.overallConfidence} />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  ['protein', t('nutrition.protein'), 'text-brand-300', 'bg-brand-400'],
                  ['carbs', t('nutrition.carbs'), 'text-accent-400', 'bg-accent-400'],
                  ['fat', t('nutrition.fat'), 'text-gold-400', 'bg-gold-400'],
                ] as const
              ).map(([key, label, text, bar]) => {
                const grams = Math.round(totals[key]);
                const totalMacro = Math.max(totals.protein + totals.carbs + totals.fat, 1);
                return (
                  <div key={key} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2 text-center">
                    <p className={cn('num font-display text-lg font-bold', text)}>{grams}</p>
                    <p className="text-[9px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div className={cn('h-full rounded-full', bar)} style={{ width: `${(grams / totalMacro) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-2 text-[10px] text-slate-500">
              {editedItems.length} {isId ? 'item' : editedItems.length === 1 ? 'item' : 'items'}
              {editedItems.length > 0 && ` · ${mealLabel(mealType, locale)}`}
            </p>
          </Card>

          {/* Quick correction form */}
          <Card className="mt-3">
            <p className="mb-1 text-sm font-semibold text-white">{t('common.edit')}</p>
            <p className="mb-3 text-[11px] text-slate-500">
              {isId
                ? 'Periksa bagian dan gizi yang terdeteksi sebelum menyimpan.'
                : 'Check the detected portion and nutrition before saving.'}
            </p>

            <div className="space-y-2.5">
              {editedItems.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <Input
                      value={item.name}
                      onChange={(e) => updateItem(idx, { name: e.target.value })}
                      aria-label={t('nutrition.foodNamePlaceholder')}
                      className="border-0 bg-transparent px-0 py-0 text-sm font-medium focus:ring-0"
                    />
                    <ConfidenceBadge level={item.confidence} withPrefix={false} />
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Field label={t('nutrition.serving')}>
                      <Input value={item.portion} onChange={(e) => updateItem(idx, { portion: e.target.value })} />
                    </Field>
                    <Field label={t('nutrition.quantity')}>
                      <Input
                        type="number"
                        inputMode="decimal"
                        value={item.quantity}
                        onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) })}
                        className="text-center"
                      />
                    </Field>
                  </div>

                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {(
                      [
                        ['calories', t('common.kcal')],
                        ['protein', 'P'],
                        ['carbs', 'K'],
                        ['fat', 'L'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="mb-1 block text-center text-[9px] uppercase tracking-wide text-slate-500">
                          {label}
                        </label>
                        <Input
                          type="number"
                          inputMode="decimal"
                          value={item[key]}
                          onChange={(e) => updateItem(idx, { [key]: Number(e.target.value) })}
                          aria-label={label}
                          className="px-1 py-1.5 text-center num text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-3 rounded-lg bg-white/[0.03] px-2.5 py-2 text-[10px] leading-relaxed text-slate-500">
              {result.notes} {t('nutrition.disclaimer')}
            </p>
          </Card>

          <Field label={t('nutrition.mealType')}>
            <Select value={mealType} onChange={(e) => setMealType(e.target.value as typeof mealType)}>
              {Object.keys(MEAL_LABELS).map((key) => (
                <option key={key} value={key}>
                  {mealLabel(key, locale)}
                </option>
              ))}
            </Select>
          </Field>

          {confirmError && (
            <p className="mt-3 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">{confirmError}</p>
          )}

          <div className="mt-3 flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={reset}>
              {t('scanner.retake')}
            </Button>
            <Button className="flex-1" onClick={handleConfirm} loading={confirm.isPending}>
              {t('nutrition.confirmSave')}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
