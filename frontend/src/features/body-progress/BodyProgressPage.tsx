import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppIcon, type IconName } from '@/components/ui/AppIcon';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, SectionHeader, SkeletonCard, Textarea } from '@/components/ui';
import { useLocale, useT } from '@/store/ui';
import { cn, formatDate } from '@/lib/utils';
import { api } from '@/lib/api';

// ── Types ──

export interface BodyMeasurement {
  id: string;
  measuredAt: string;
  weightKg: number | null;
  bodyFatPct: number | null;
  muscleMassKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  hipCm: number | null;
  photoUrl: string | null;
  notes: string | null;
}

export interface BodyMeasurementInput {
  measuredAt?: string;
  weightKg?: number | null;
  bodyFatPct?: number | null;
  muscleMassKg?: number | null;
  waistCm?: number | null;
  chestCm?: number | null;
  armCm?: number | null;
  thighCm?: number | null;
  hipCm?: number | null;
  notes?: string | null;
}

interface BodyProgressResponse {
  measurements: BodyMeasurement[];
  latest: BodyMeasurement | null;
  hasEnoughDataForTrend: boolean;
  trends: {
    weightKg: number | null;
    bodyFatPct: number | null;
    muscleMassKg: number | null;
    waistCm: number | null;
  };
}

// ── Query hooks (kept local to this feature) ──

const useBodyProgress = (days: number) =>
  useQuery({
    queryKey: ['body-progress', days],
    queryFn: () => api.get<BodyProgressResponse>(`/body-progress?days=${days}`),
  });

const useCreateMeasurement = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: BodyMeasurementInput) => api.post<BodyMeasurement>('/body-progress', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['body-progress'] });
      qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
};

const useUpdateMeasurement = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: BodyMeasurementInput }) =>
      api.patch<BodyMeasurement>(`/body-progress/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['body-progress'] });
      qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
};

const useDeleteMeasurement = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/body-progress/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['body-progress'] }),
  });
};

// ── Metric field config ──

const METRIC_FIELDS = [
  { key: 'weightKg', labelKey: 'body.weight', unit: 'kg', step: '0.1', min: '20', max: '400', placeholder: '72.5' },
  { key: 'bodyFatPct', labelKey: 'body.bodyFat', unit: '%', step: '0.1', min: '1', max: '70', placeholder: '18.5' },
  { key: 'muscleMassKg', labelKey: 'body.muscleMass', unit: 'kg', step: '0.1', min: '5', max: '200', placeholder: '32.0' },
  { key: 'waistCm', labelKey: 'body.waist', unit: 'cm', step: '0.1', min: '30', max: '250', placeholder: '80' },
  { key: 'chestCm', labelKey: 'body.chest', unit: 'cm', step: '0.1', min: '30', max: '250', placeholder: '100' },
  { key: 'armCm', labelKey: 'body.arm', unit: 'cm', step: '0.1', min: '10', max: '100', placeholder: '35' },
  { key: 'thighCm', labelKey: 'body.thigh', unit: 'cm', step: '0.1', min: '20', max: '150', placeholder: '55' },
  { key: 'hipCm', labelKey: 'body.hip', unit: 'cm', step: '0.1', min: '30', max: '250', placeholder: '95' },
] as const;

const PERIODS = [30, 90, 180, 365] as const;
type Period = (typeof PERIODS)[number];

// ── Formatting helpers ──

function formatMetric(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('id-ID', { maximumFractionDigits: 1 });
}

function formatDelta(delta: number): string {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toLocaleString('id-ID', { maximumFractionDigits: 1 })}`;
}

function localTodayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function toNumberOrUndefined(value: string): number | undefined {
  const trimmed = value.trim().replace(',', '.');
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// ── Page ──

export function BodyProgressPage() {
  const t = useT();
  const locale = useLocale();
  const isId = locale === 'id';
  const dateLocale = locale === 'id' ? 'id-ID' : 'en-US';

  const [days, setDays] = useState<Period>(90);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<BodyMeasurement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BodyMeasurement | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data, isLoading } = useBodyProgress(days);
  const createMeasurement = useCreateMeasurement();
  const updateMeasurement = useUpdateMeasurement();
  const deleteMeasurement = useDeleteMeasurement();

  const measurements = data?.measurements ?? [];
  const latest = data?.latest ?? null;
  const trends = data?.trends ?? { weightKg: null, bodyFatPct: null, muscleMassKg: null, waistCm: null };

  const weightPoints = measurements.flatMap((m) =>
    m.weightKg === null ? [] : [{ date: m.measuredAt, weightKg: m.weightKg }],
  );
  const bodyFatPoints = measurements.flatMap((m) =>
    m.bodyFatPct === null ? [] : [{ date: m.measuredAt, bodyFatPct: m.bodyFatPct }],
  );

  const submitMeasurement = async (payload: BodyMeasurementInput) => {
    if (editing) {
      await updateMeasurement.mutateAsync({ id: editing.id, body: payload });
    } else {
      await createMeasurement.mutateAsync(payload);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in pb-6">
      {/* Header */}
      <header className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-sky-400">
            <AppIcon name="ruler" size={12} className="h-3 w-3" />
            {isId ? 'Data Tubuh' : 'Body Data'}
          </div>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-white">
            {isId ? 'Progres Tubuh' : 'Body Progress'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">{t('body.description')}</p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setAddOpen(true);
          }}
          icon={<AppIcon name="addPlain" size={16} className="h-4 w-4" />}
        >
          {t('body.logMeasurement')}
        </Button>
      </header>

      {/* Period filter */}
      <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-surface-900/60 p-1">
        {PERIODS.map((p) => (
          <button
            key={p}
            onClick={() => setDays(p)}
            aria-pressed={days === p}
            className={cn(
              'flex-1 rounded-lg px-2 py-2 text-xs font-semibold transition-colors',
              days === p ? 'bg-brand-500/15 text-brand-300' : 'text-slate-500 hover:text-slate-300',
            )}
          >
            <span className="num">{p}</span> {t('common.days')}
          </button>
        ))}
      </div>

      {isLoading && <SkeletonCard lines={5} />}

      {!isLoading && data && !data.hasEnoughDataForTrend && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-400/[0.07] px-3 py-2.5">
          <AppIcon name="info" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="text-[11px] leading-relaxed text-amber-200/90">{t('body.trendHint')}</p>
        </div>
      )}

      {!isLoading && data && measurements.length === 0 && (
        <EmptyState
          icon={<AppIcon name="scale" size={32} className="h-8 w-8" />}
          title={t('progress.noData')}
          description={t('body.description')}
          action={
            <Button size="sm" onClick={() => setAddOpen(true)} icon={<AppIcon name="addPlain" size={16} className="h-4 w-4" />}>
              {t('body.logMeasurement')}
            </Button>
          }
        />
      )}

      {!isLoading && measurements.length > 0 && (
        <>
          {/* Trend cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <TrendCard
              label={t('body.weight')}
              unit="kg"
              value={latest?.weightKg ?? null}
              delta={trends.weightKg}
              icon={<AppIcon name="scale" size={14} className="h-3.5 w-3.5" />}
              tone="brand"
            />
            <TrendCard
              label={t('body.bodyFat')}
              unit="%"
              value={latest?.bodyFatPct ?? null}
              delta={trends.bodyFatPct}
              icon={<AppIcon name="percent" size={14} className="h-3.5 w-3.5" />}
              tone="accent"
            />
            <TrendCard
              label={t('body.muscleMass')}
              unit="kg"
              value={latest?.muscleMassKg ?? null}
              delta={trends.muscleMassKg}
              icon={<AppIcon name="workout" size={14} className="h-3.5 w-3.5" />}
              tone="brand"
            />
            <TrendCard
              label={t('body.waist')}
              unit="cm"
              value={latest?.waistCm ?? null}
              delta={trends.waistCm}
              icon={<AppIcon name="ruler" size={14} className="h-3.5 w-3.5" />}
              tone="warn"
            />
          </div>

          {/* Weight chart */}
          {weightPoints.length >= 2 && (
            <Card>
              <SectionHeader title={t('body.weightChart')} icon={<AppIcon name="graphUp" size={16} className="h-4 w-4 text-brand-400" />} />
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={weightPoints} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} tickFormatter={(v) => v.slice(5, 10)} axisLine={false} tickLine={false} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip
                    contentStyle={{ background: '#12141f', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontSize: 11 }}
                    labelStyle={{ color: '#94a3b8' }}
                    labelFormatter={(value) => formatDate(String(value), dateLocale)}
                  />
                  <Line type="monotone" dataKey="weightKg" stroke="#00e5ff" strokeWidth={2} dot={{ r: 2 }} name={t('body.weightLine')} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Body fat chart */}
          {bodyFatPoints.length >= 2 && (
            <Card>
              <SectionHeader title={t('body.bodyFatChart')} icon={<AppIcon name="graphDown" size={16} className="h-4 w-4 text-accent-400" />} />
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={bodyFatPoints} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 9 }} tickFormatter={(v) => v.slice(5, 10)} axisLine={false} tickLine={false} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} width={44} />
                  <Tooltip
                    contentStyle={{ background: '#12141f', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, fontSize: 11 }}
                    labelStyle={{ color: '#94a3b8' }}
                    labelFormatter={(value) => formatDate(String(value), dateLocale)}
                  />
                  <Line type="monotone" dataKey="bodyFatPct" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 2 }} name={t('body.bodyFatChart')} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* History */}
          <div className="space-y-2.5">
            <SectionHeader title={t('body.history')} icon={<AppIcon name="history" size={16} className="h-4 w-4 text-slate-400" />} />
            {[...measurements].reverse().map((m) => (
              <Card key={m.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-white">{formatDate(m.measuredAt, dateLocale)}</p>
                      {m.id === latest?.id && <Badge tone="brand">{t('body.latest')}</Badge>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400">
                      {METRIC_FIELDS.map((field) =>
                        m[field.key] === null ? null : (
                          <span key={field.key}>
                            <span className="text-slate-500">{t(field.labelKey)}: </span>
                            <span className="num">{formatMetric(m[field.key])}</span> {field.unit}
                          </span>
                        ),
                      )}
                    </div>
                    {m.notes && <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">{m.notes}</p>}
                    {m.photoUrl && (
                      <a
                        href={m.photoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 inline-block text-[11px] font-medium text-brand-300 underline decoration-brand-400/30 underline-offset-2"
                      >
                        {t('body.viewPhoto')}
                      </a>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      onClick={() => setEditing(m)}
                      className="btn-ghost min-h-[40px] p-2"
                      aria-label={t('common.edit')}
                      title={t('common.edit')}
                    >
                      <AppIcon name="edit" size={14} className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(m)}
                      className="btn-ghost min-h-[40px] p-2 text-danger-400 hover:text-danger-400"
                      aria-label={t('common.delete')}
                      title={t('common.delete')}
                    >
                      <AppIcon name="delete" size={14} className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Create / edit modal */}
      <MeasurementModal
        key={editing?.id ?? 'new'}
        open={addOpen || editing !== null}
        initial={editing}
        onClose={() => {
          setAddOpen(false);
          setEditing(null);
        }}
        onSubmit={submitMeasurement}
        saving={createMeasurement.isPending || updateMeasurement.isPending}
      />

      {/* Delete confirmation */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        title={t('body.deleteTitle')}
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              loading={deleteMeasurement.isPending}
              onClick={async () => {
                if (!deleteTarget) return;
                setDeleteError(null);
                try {
                  await deleteMeasurement.mutateAsync(deleteTarget.id);
                  setDeleteTarget(null);
                } catch (err) {
                  setDeleteError(err instanceof Error ? err.message : t('body.deleteError'));
                }
              }}
            >
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-400">
          {isId ? 'Hapus pengukuran tanggal' : 'Delete the measurement from'}{' '}
          <span className="font-semibold text-slate-200">{deleteTarget ? formatDate(deleteTarget.measuredAt, dateLocale) : ''}</span>
          {isId ? '? Tindakan ini tidak bisa dibatalkan.' : '? This action cannot be undone.'}
        </p>
        {deleteError && <p className="mt-2 text-xs text-danger-400">{deleteError}</p>}
      </Modal>
    </div>
  );
}

// ── Trend card ──

function TrendCard({
  label,
  unit,
  value,
  delta,
  icon,
  tone,
}: {
  label: string;
  unit: string;
  value: number | null;
  delta: number | null;
  icon: ReactNode;
  tone: 'default' | 'brand' | 'accent' | 'warn';
}) {
  const t = useT();
  const arrowIcon: IconName = delta === null || delta === 0 ? 'minus' : delta > 0 ? 'graphUp' : 'graphDown';
  const toneClass = {
    default: 'text-white',
    brand: 'text-brand-300',
    accent: 'text-accent-400',
    warn: 'text-amber-300',
  }[tone];
  const deltaClass = delta === null || delta === 0 ? 'text-slate-500' : delta > 0 ? 'text-success-400' : 'text-sky-400';

  return (
    <Card>
      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
        <span className="text-slate-400">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className={cn('num font-display text-2xl font-bold leading-none', toneClass)}>{formatMetric(value)}</span>
        <span className="text-[10px] text-slate-500">{unit}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-1 text-[11px]">
        <AppIcon name={arrowIcon} size={14} className={cn('h-3.5 w-3.5 shrink-0', deltaClass)} />
        {delta === null ? (
          <span className="text-slate-600">{t('body.noTrend')}</span>
        ) : (
          <span className={cn('num', deltaClass)}>
            {formatDelta(delta)} {unit}
          </span>
        )}
      </div>
    </Card>
  );
}

// ── Form modal ──

interface MeasurementFormState {
  measuredAt: string;
  notes: string;
  weightKg: string;
  bodyFatPct: string;
  muscleMassKg: string;
  waistCm: string;
  chestCm: string;
  armCm: string;
  thighCm: string;
  hipCm: string;
}

function emptyForm(): MeasurementFormState {
  return {
    measuredAt: localTodayISO(),
    notes: '',
    weightKg: '',
    bodyFatPct: '',
    muscleMassKg: '',
    waistCm: '',
    chestCm: '',
    armCm: '',
    thighCm: '',
    hipCm: '',
  };
}

function formFromMeasurement(m: BodyMeasurement): MeasurementFormState {
  const asText = (value: number | null) => (value === null ? '' : String(value));
  return {
    measuredAt: m.measuredAt.slice(0, 10),
    notes: m.notes ?? '',
    weightKg: asText(m.weightKg),
    bodyFatPct: asText(m.bodyFatPct),
    muscleMassKg: asText(m.muscleMassKg),
    waistCm: asText(m.waistCm),
    chestCm: asText(m.chestCm),
    armCm: asText(m.armCm),
    thighCm: asText(m.thighCm),
    hipCm: asText(m.hipCm),
  };
}

function buildPayload(form: MeasurementFormState, allowNull: boolean): BodyMeasurementInput {
  const payload: BodyMeasurementInput = {};
  for (const field of METRIC_FIELDS) {
    const parsed = toNumberOrUndefined(form[field.key]);
    if (parsed !== undefined) payload[field.key] = parsed;
    else if (allowNull) payload[field.key] = null;
  }
  const notes = form.notes.trim();
  if (notes) payload.notes = notes;
  else if (allowNull) payload.notes = null;
  if (form.measuredAt) payload.measuredAt = form.measuredAt;
  return payload;
}

function MeasurementModal({
  open,
  initial,
  onClose,
  onSubmit,
  saving,
}: {
  open: boolean;
  initial: BodyMeasurement | null;
  onClose: () => void;
  onSubmit: (payload: BodyMeasurementInput) => Promise<void>;
  saving: boolean;
}) {
  const t = useT();
  const [form, setForm] = useState<MeasurementFormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(initial ? formFromMeasurement(initial) : emptyForm());
    setError(null);
  }, [open, initial]);

  const hasMetric = METRIC_FIELDS.some((field) => toNumberOrUndefined(form[field.key]) !== undefined);

  const submit = async () => {
    setError(null);
    try {
      await onSubmit(buildPayload(form, initial !== null));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('body.saveError'));
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? t('body.editMeasurement') : t('body.logMeasurement')}
      footer={
        <>
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button className="flex-1" onClick={submit} loading={saving} disabled={!hasMetric}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-[11px] leading-relaxed text-slate-500">{t('body.fillOneOptional')}</p>

        <Field label={t('common.date')}>
          <Input type="date" value={form.measuredAt} onChange={(e) => setForm({ ...form, measuredAt: e.target.value })} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          {METRIC_FIELDS.map((field) => (
            <Field key={field.key} label={`${t(field.labelKey)} (${field.unit})`}>
              <Input
                type="number"
                inputMode="decimal"
                step={field.step}
                min={field.min}
                max={field.max}
                placeholder={field.placeholder}
                value={form[field.key]}
                onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
              />
            </Field>
          ))}
        </div>

        <Field label={t('common.notes')} hint={t('common.optional')}>
          <Textarea
            rows={3}
            maxLength={500}
            placeholder={t('body.notesPlaceholder')}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </Field>

        {!hasMetric && <p className="text-xs text-amber-300">{t('body.minMetric')}</p>}
        {error && <p className="text-xs text-danger-400">{error}</p>}
      </div>
    </Modal>
  );
}
