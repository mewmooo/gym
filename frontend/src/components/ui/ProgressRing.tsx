import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'brand' | 'accent' | 'gold' | 'success' | 'warn' | 'danger';

const TONE_STROKE: Record<Tone, string> = {
  brand: '#00e5ff',
  accent: '#8b5cf6',
  gold: '#f59e0b',
  success: '#10b981',
  warn: '#f59e0b',
  danger: '#ef4444',
};

export interface ProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  tone?: Tone;
  /** Big centre value (defaults to the rounded percentage). */
  center?: ReactNode;
  /** Small caption under the value. */
  caption?: ReactNode;
  /** Muted track colour override. */
  trackClassName?: string;
  className?: string;
  ariaLabel?: string;
}

/**
 * Circular progress indicator (Design Context §6.1 — Recovery & Nutrition
 * summaries use progress rings). Always shows a numeric label, never colour
 * alone (§7.2).
 */
export function ProgressRing({
  value,
  max = 100,
  size = 64,
  stroke = 6,
  tone = 'brand',
  center,
  caption,
  trackClassName,
  className,
  ariaLabel,
}: ProgressRingProps) {
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  const color = TONE_STROKE[tone];

  return (
    <div
      className={cn('relative inline-grid place-items-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel ?? `${Math.round(pct)}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className={cn('stroke-white/[0.08]', trackClassName)}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          stroke={color}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          style={{ transition: 'stroke-dasharray 0.6s cubic-bezier(0.16,1,0.3,1)', filter: `drop-shadow(0 0 4px ${color}66)` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-none">
        <div>
          <div className="num font-display font-bold text-white" style={{ fontSize: size * 0.28 }}>
            {center ?? Math.round(pct)}
          </div>
          {caption ? (
            <div className="mt-0.5 text-[8px] font-medium uppercase tracking-wide text-slate-500">{caption}</div>
          ) : null}
        </div>
      </div>
    </div>
  );
}