import clsx from 'clsx'
import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react'
import type { DocumentStatus } from '../api/types'
import { isProcessing, STATUS_LABEL } from '../lib/status'
import { Spinner } from './Spinner'

const STYLES: Record<'processing' | 'completed' | 'needs_review' | 'failed', string> = {
  processing: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  needs_review: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  failed: 'bg-red-50 text-red-700 ring-red-600/20',
}

export function StatusBadge({ status, approved = false }: { status: DocumentStatus; approved?: boolean }) {
  const kind = isProcessing(status) ? 'processing' : (status as keyof typeof STYLES)
  const Icon = kind === 'completed' ? CircleCheck : kind === 'needs_review' ? TriangleAlert : kind === 'failed' ? CircleX : null

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        STYLES[kind],
      )}
    >
      {kind === 'processing' ? <Spinner className="size-3" /> : Icon && <Icon aria-hidden className="size-3.5" />}
      {approved ? 'Approved' : STATUS_LABEL[status]}
    </span>
  )
}
