import clsx from 'clsx'
import { Check } from 'lucide-react'
import type { DocumentStatus } from '../api/types'
import { currentStepIndex, PIPELINE_STEPS } from '../lib/status'

/** Compact Uploaded → Split → Classified → Extracted → Scored tracker. */
export function PipelineSteps({ status }: { status: DocumentStatus }) {
  const current = currentStepIndex(status)
  const failed = status === 'failed'

  return (
    <ol className="flex items-center gap-1" aria-label="Processing steps">
      {PIPELINE_STEPS.map((step, i) => {
        const done = !failed && i < current
        const active = !failed && i === current
        return (
          <li key={step.status} className="flex items-center gap-1">
            {i > 0 && <span className={clsx('h-px w-3 sm:w-5', done || active ? 'bg-indigo-400' : 'bg-slate-200')} />}
            <span
              className={clsx(
                'flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap',
                done && 'text-indigo-700',
                active && 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
                !done && !active && 'text-slate-400',
              )}
              aria-current={active ? 'step' : undefined}
            >
              {done ? (
                <Check aria-hidden className="size-3" />
              ) : (
                <span
                  aria-hidden
                  className={clsx('size-1.5 rounded-full', active ? 'animate-pulse bg-indigo-500' : 'bg-slate-300')}
                />
              )}
              <span className={clsx(!active && 'hidden md:inline')}>{step.label}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
