import clsx from 'clsx'
import { fieldLevel, formatPercent, isLowConfidence } from '../lib/confidence'

/** Small pill showing a score. Green ≥ 85%, amber below, blue once a person has checked it. */
export function ConfidenceBadge({
  confidence,
  corrected = false,
  className,
}: {
  confidence: number
  corrected?: boolean
  className?: string
}) {
  const level = fieldLevel({ confidence, corrected })
  return (
    <span
      title={corrected ? `Checked by a reviewer (model score ${formatPercent(confidence)})` : 'Model confidence'}
      className={clsx(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[11px] leading-none font-semibold tabular-nums',
        level === 'ok' && 'bg-emerald-50 text-emerald-700',
        level === 'low' && 'bg-amber-100 text-amber-800',
        level === 'verified' && 'bg-blue-50 text-blue-700',
        className,
      )}
    >
      {formatPercent(confidence)}
    </span>
  )
}

/** Horizontal bar used in tables for overall document confidence. */
export function ConfidenceMeter({ value }: { value: number | null }) {
  if (value === null) return <span className="text-slate-400">—</span>
  const low = isLowConfidence(value)
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200" aria-hidden>
        <div
          className={clsx('h-full rounded-full', low ? 'bg-amber-500' : 'bg-emerald-500')}
          style={{ width: `${Math.round(value * 100)}%` }}
        />
      </div>
      <span className={clsx('text-xs font-medium tabular-nums', low ? 'text-amber-700' : 'text-slate-700')}>
        {formatPercent(value)}
      </span>
    </div>
  )
}
