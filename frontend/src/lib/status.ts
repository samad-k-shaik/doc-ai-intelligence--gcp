import type { DocumentStatus } from '../api/types'

export const PIPELINE_STEPS = [
  { status: 'uploaded', label: 'Uploaded' },
  { status: 'splitting', label: 'Split' },
  { status: 'classifying', label: 'Classified' },
  { status: 'extracting', label: 'Extracted' },
  { status: 'scoring', label: 'Scored' },
] as const satisfies ReadonlyArray<{ status: DocumentStatus; label: string }>

const PROCESSING: ReadonlySet<DocumentStatus> = new Set(PIPELINE_STEPS.map((s) => s.status))

export function isProcessing(status: DocumentStatus): boolean {
  return PROCESSING.has(status)
}

/** Ready to open in the review screen with extracted data. */
export function isReviewable(status: DocumentStatus): boolean {
  return status === 'completed' || status === 'needs_review'
}

export const STATUS_LABEL: Record<DocumentStatus, string> = {
  uploaded: 'Uploaded',
  splitting: 'Splitting pages',
  classifying: 'Classifying',
  extracting: 'Extracting',
  scoring: 'Scoring',
  completed: 'Completed',
  needs_review: 'Needs review',
  failed: 'Failed',
}

/**
 * Index of the step currently running.
 * Every step counts as done once the document has reached a final state.
 */
export function currentStepIndex(status: DocumentStatus): number {
  const index = PIPELINE_STEPS.findIndex((s) => s.status === status)
  return index === -1 ? PIPELINE_STEPS.length : index
}

export type StatusFilter = 'all' | 'needs_review' | 'completed' | 'processing' | 'failed'

export function matchesFilter(status: DocumentStatus, filter: StatusFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'processing':
      return isProcessing(status)
    default:
      return status === filter
  }
}
