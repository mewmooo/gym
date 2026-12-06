import {
  cloneElement,
  forwardRef,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/store/ui';

// ── Button ──

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const variantClass: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  accent: 'btn-accent',
};

const sizeClass: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: '',
  lg: 'px-6 py-3 text-base',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, icon, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(variantClass[variant], sizeClass[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Spinner className="h-4 w-4" /> : icon}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

// ── Spinner ──

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('animate-spin', className ?? 'h-5 w-5')} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// ── Inputs ──

interface FieldProps {
  label?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function Field({ label, hint, error, children }: FieldProps) {
  const autoId = useId();
  // Associate the <label> with the control it describes. Without this, screen
  // readers (and Playwright's getByLabel) see an unlabelled input.
  // useId() contains colons (" :r1: ") which are awkward in CSS selectors —
  // strip them so `label[for=...]` lookups keep working.
  const controlId = `field-${autoId.replace(/:/g, '')}`;

  // Only labelable controls can own the <label>. A Field whose child is a group
  // (e.g. a grid of inputs) keeps rendering untouched.
  const labelable =
    isValidElement(children) &&
    (children.type === Input ||
      children.type === Select ||
      children.type === Textarea ||
      children.type === 'input' ||
      children.type === 'select' ||
      children.type === 'textarea');

  const childId = isValidElement(children) ? (children as ReactElement<{ id?: string }>).props.id ?? controlId : controlId;
  const child = labelable
    ? cloneElement(children as ReactElement<{ id?: string }>, { id: childId })
    : children;
  const htmlFor = labelable ? childId : undefined;

  return (
    <div>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {child}
      {error ? (
        <p className="mt-1 text-xs text-danger-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn('input', className)} {...props} />,
);
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn('input resize-none', className)} {...props} />,
);
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn('input cursor-pointer', className)} {...props}>
      {children}
    </select>
  ),
);
Select.displayName = 'Select';

// ── Card ──

export function Card({
  children,
  className,
  hover,
  onClick,
  glow,
  accent,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
  glow?: 'brand' | 'accent' | 'amber' | 'sky';
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        'card p-4',
        hover && 'card-hover cursor-pointer',
        accent && 'card-accent',
        glow === 'brand' && 'border-brand-400/25 bg-gradient-to-br from-brand-500/[0.09] via-surface-900/90 to-surface-900/90',
        glow === 'accent' && 'border-accent-400/25 bg-gradient-to-br from-accent-500/[0.09] via-surface-900/90 to-surface-900/90',
        glow === 'amber' && 'border-amber-400/25 bg-gradient-to-br from-amber-500/[0.08] via-surface-900/90 to-surface-900/90',
        glow === 'sky' && 'border-sky-400/25 bg-gradient-to-br from-sky-500/[0.08] via-surface-900/90 to-surface-900/90',
        className,
      )}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    >
      {children}
    </div>
  );
}

// ── Progress bar ──

export function ProgressBar({
  value,
  max = 100,
  className,
  barClassName,
  height = 'h-2',
}: {
  value: number;
  max?: number;
  className?: string;
  barClassName?: string;
  height?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-white/[0.07]', height, className)}>
      <div
        className={cn('h-full rounded-full bg-brand-500 transition-all duration-700 ease-out', barClassName)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

// ── Level Ring (circular XP indicator) ──

export function LevelRing({
  level,
  progressPct,
  size = 68,
  stroke = 5,
}: {
  level: number;
  progressPct: number;
  size?: number;
  stroke?: number;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, progressPct)) / 100) * circumference;

  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="levelRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3fd189" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#levelRingGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-display text-xl font-bold leading-none tracking-tight text-white">{level}</span>
      </div>
    </div>
  );
}

// ── Badge ──

export function Badge({
  children,
  className,
  tone = 'neutral',
}: {
  children: ReactNode;
  className?: string;
  tone?: 'neutral' | 'brand' | 'accent' | 'warn' | 'danger';
}) {
  const tones = {
    neutral: 'border-white/10 bg-white/[0.05] text-slate-300',
    brand: 'border-brand-400/30 bg-brand-400/10 text-brand-300',
    accent: 'border-accent-400/30 bg-accent-400/10 text-accent-400',
    warn: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
    danger: 'border-danger-400/30 bg-danger-400/10 text-danger-400',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

// ── Modal / Sheet ──

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeLabel = useUiStore((s) => s.t)('common.close');

  // Escape closes; Tab is trapped inside the dialog while it is open.
  useEffect(() => {
    if (!open) return;
    const focusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

    const previous = document.activeElement as HTMLElement | null;
    focusable()[0]?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const list = focusable();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  const sizes = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div
        ref={dialogRef}
        className={cn(
          'relative z-10 w-full animate-slide-up rounded-t-3xl border border-white/10 bg-surface-900 p-5 shadow-2xl sm:rounded-2xl',
          sizes[size],
        )}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
        {title && (
          <div className="mb-4 flex items-center justify-between">
            <h2 className="section-title">{title}</h2>
            <button onClick={onClose} className="btn-ghost -mr-2 p-2" aria-label={closeLabel}>
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )}
        <div className="max-h-[70vh] overflow-y-auto">{children}</div>
        {footer && <div className="mt-5 flex gap-2">{footer}</div>}
      </div>
    </div>
  );
}

// ── Empty state ──

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.09] bg-white/[0.012] text-center',
        compact ? 'px-4 py-5' : 'px-6 py-10',
      )}
    >
      {icon && (
        <div className={cn('relative mb-3', compact && 'mb-2')}>
          <div className="absolute inset-0 rounded-2xl bg-brand-400/10 blur-xl" />
          <div className="relative grid h-12 w-12 place-items-center rounded-2xl border border-white/[0.08] bg-surface-850 text-slate-500">
            {icon}
          </div>
        </div>
      )}
      <p className={cn('font-medium text-slate-300', compact ? 'text-xs' : 'text-sm')}>{title}</p>
      {description && <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ── Skeleton ──

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div className="card space-y-3 p-4">
      <div className="skeleton h-4 w-1/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton h-3" style={{ width: `${70 - i * 10}%` }} />
      ))}
    </div>
  );
}

// ── Stat ──

export function Stat({
  label,
  value,
  unit,
  icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  unit?: string;
  icon?: ReactNode;
  tone?: 'default' | 'brand' | 'accent' | 'warn';
}) {
  const tones = {
    default: 'text-white',
    brand: 'text-brand-300',
    accent: 'text-accent-400',
    warn: 'text-amber-300',
  };
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <span className={cn('num text-[22px] leading-none', tones[tone])}>{value}</span>
        {unit && <span className="text-[10px] text-slate-500">{unit}</span>}
      </div>
    </div>
  );
}

// ── Section header ──

export function SectionHeader({
  title,
  action,
  icon,
}: {
  title: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-2.5 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="font-display text-[15px] font-bold uppercase tracking-wider text-white">{title}</h3>
      </div>
      {action}
    </div>
  );
}

// ── Toast ──

export function Toast({
  message,
  tone = 'info',
  onClose,
}: {
  message: string;
  tone?: 'info' | 'success' | 'error';
  onClose?: () => void;
}) {
  const closeLabel = useUiStore((s) => s.t)('common.close');
  const tones = {
    info: 'border-white/10 bg-surface-800 text-slate-200',
    success: 'border-brand-400/30 bg-brand-500/15 text-brand-200',
    error: 'border-danger-400/30 bg-danger-500/15 text-danger-400',
  };
  return (
    <div
      className={cn(
        'pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg animate-slide-up',
        tones[tone],
      )}
    >
      <span className="flex-1">{message}</span>
      {onClose && (
        <button onClick={onClose} className="text-current opacity-60 hover:opacity-100" aria-label={closeLabel}>
          ×
        </button>
      )}
    </div>
  );
}
