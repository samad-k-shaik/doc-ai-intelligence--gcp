import { ArrowLeft, ArrowRight, CircleCheck, RefreshCw, ScanSearch, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { isDemoId } from '../../api'
import type { DocumentDetail } from '../../api/types'
import { Button } from '../../components/Button'
import { ConfidenceMeter } from '../../components/ConfidenceBadge'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { DemoChip } from '../../components/DemoChip'
import { PipelineSteps } from '../../components/PipelineSteps'
import { StatusBadge } from '../../components/StatusBadge'
import { useDocumentAction } from '../../hooks/queries'
import { formatPercent } from '../../lib/confidence'
import { documentFields, unverifiedLowFields } from '../../lib/fields'
import { formatDateTime, formatRelativeTime } from '../../lib/format'
import { isProcessing } from '../../lib/status'

type PendingAction = 'reclassify' | 'reextract' | 'approve' | null

export function ReviewHeader({
  document: doc,
  onNextToCheck,
}: {
  document: DocumentDetail
  /** Selects the next value below 85% that nobody has checked yet. */
  onNextToCheck: () => void
}) {
  const [pending, setPending] = useState<PendingAction>(null)
  const reclassify = useDocumentAction(doc.id, 'reclassify')
  const reextract = useDocumentAction(doc.id, 'reextract')
  const approve = useDocumentAction(doc.id, 'approve')

  const processing = isProcessing(doc.status)
  const approved = Boolean(doc.approvedAt)
  const busy = processing || reclassify.isPending || reextract.isPending || approve.isPending
  const hasData = doc.subDocuments.length > 0
  const refs = documentFields(doc)
  const lowFields = unverifiedLowFields(refs)
  const corrections = refs.filter((r) => r.field.corrected).length
  const actionError = reclassify.error ?? reextract.error ?? approve.error

  const run = (action: Exclude<PendingAction, null>) => {
    const mutation = { reclassify, reextract, approve }[action]
    mutation.mutate(undefined, { onSettled: () => setPending(null) })
  }

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:flex-1">
          <Link
            to="/documents"
            aria-label="Back to documents"
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold" title={doc.fileName}>
                {doc.fileName}
              </h1>
              <span className="shrink-0">
                <StatusBadge status={doc.status} approved={approved} />
              </span>
              {isDemoId(doc.id) && <DemoChip />}
            </div>
            <p className="truncate text-xs text-slate-500">
              {doc.pageCount ?? '—'} pages
              {doc.documentTypes.length > 0 && ` · ${doc.documentTypes.join(', ')}`} · uploaded{' '}
              <span title={formatDateTime(doc.uploadedAt)}>{formatRelativeTime(doc.uploadedAt)}</span>
              {doc.attempts > 0 && ` · ${doc.attempts} extraction attempt${doc.attempts === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>

        {processing ? (
          <PipelineSteps status={doc.status} />
        ) : (
          hasData && (
            <div className="flex items-center gap-4 text-xs">
              <div>
                <p className="text-slate-500">Overall</p>
                <ConfidenceMeter value={doc.overallConfidence} />
              </div>
              {lowFields.length > 0 ? (
                <button
                  type="button"
                  onClick={onNextToCheck}
                  title="Go to the next value below 85% that hasn't been checked"
                  className="flex h-8 items-center gap-1.5 rounded-md bg-amber-50 px-2.5 font-medium text-amber-800 ring-1 ring-amber-200 transition-colors ring-inset hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                >
                  <TriangleAlert aria-hidden className="size-4" />
                  {lowFields.length} to check
                  <span className="ml-0.5 flex items-center gap-0.5 border-l border-amber-200 pl-2 text-amber-700">
                    Next
                    <ArrowRight aria-hidden className="size-3.5" />
                  </span>
                </button>
              ) : (
                <p className="flex items-center gap-1 font-medium text-emerald-700">
                  <CircleCheck aria-hidden className="size-4" />
                  All values checked
                </p>
              )}
            </div>
          )
        )}

        <div className="flex items-center gap-2">
          {approved ? (
            <p className="text-xs text-slate-500">
              Approved {formatRelativeTime(doc.approvedAt!)} · sent to BigQuery
            </p>
          ) : (
            <>
              <Button size="sm" disabled={busy} onClick={() => setPending('reclassify')} title="Run the revalidation classifier">
                <ScanSearch aria-hidden className="size-4" />
                Re-classify
              </Button>
              <Button size="sm" disabled={busy} onClick={() => setPending('reextract')} title="Run the revalidation extractor">
                <RefreshCw aria-hidden className="size-4" />
                Re-extract
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={busy || !hasData || doc.status === 'failed'}
                onClick={() => setPending('approve')}
              >
                <CircleCheck aria-hidden className="size-4" />
                Approve
              </Button>
            </>
          )}
        </div>
      </div>

      {actionError && (
        <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">
          {actionError.message}
        </p>
      )}

      <ConfirmDialog
        open={pending === 'reclassify' || pending === 'reextract'}
        title={pending === 'reclassify' ? 'Re-classify this file?' : 'Re-extract this file?'}
        confirmLabel={pending === 'reclassify' ? 'Re-classify' : 'Re-extract'}
        busy={reclassify.isPending || reextract.isPending}
        onClose={() => setPending(null)}
        onConfirm={() => pending && run(pending)}
      >
        <p>
          Runs the revalidation {pending === 'reclassify' ? 'classifier and extractor' : 'extractor'} on all{' '}
          {doc.pageCount ?? ''} pages. The current values will be replaced
          {corrections > 0 && (
            <>
              , <strong className="text-slate-900">including {corrections} correction{corrections === 1 ? '' : 's'}</strong>
            </>
          )}
          .
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={pending === 'approve'}
        title="Approve and send to BigQuery?"
        confirmLabel={lowFields.length > 0 ? 'Approve anyway' : 'Approve'}
        busy={approve.isPending}
        onClose={() => setPending(null)}
        onConfirm={() => run('approve')}
      >
        {lowFields.length === 0 ? (
          <p>All values are above 85% or have been checked. After approval the document can no longer be edited.</p>
        ) : (
          <>
            <p>
              {lowFields.length === 1
                ? "This value is below 85% and hasn't been checked yet. Check it first, or approve anyway."
                : `These ${lowFields.length} values are below 85% and haven't been checked yet. Check them first, or approve anyway.`}
            </p>
            <ul className="mt-3 divide-y divide-amber-100 rounded-lg border border-amber-200 bg-amber-50">
              {lowFields.map(({ field, subDocument, table }) => (
                <li key={field.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-xs text-slate-500">
                      {subDocument.label} · {table ? `${table.label} row ${table.rowIndex + 1} · ${table.columnLabel}` : field.label}
                    </span>
                    <span className="block truncate font-medium text-slate-900">{field.value}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-amber-800">{formatPercent(field.confidence)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </ConfirmDialog>
    </header>
  )
}
