import { CircleX, FileText } from 'lucide-react'
import { Link } from 'react-router'
import type { DocumentSummary } from '../api/types'
import { Button } from '../components/Button'
import { buttonClass } from '../components/buttonClass'
import { PipelineSteps } from '../components/PipelineSteps'
import { Spinner } from '../components/Spinner'
import { StatusBadge } from '../components/StatusBadge'
import { Dropzone } from '../features/upload/Dropzone'
import { useUploads, type UploadItem } from '../features/upload/uploads-context'
import { useDocuments } from '../hooks/queries'
import { formatBytes } from '../lib/format'
import { isProcessing } from '../lib/status'

export function UploadPage() {
  const { items, addFiles, clear } = useUploads()
  const { data: documents } = useDocuments()
  const byId = new Map(documents?.map((d) => [d.id, d]))

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-xl font-semibold">Upload documents</h1>
      <p className="mt-1 text-sm text-slate-600">
        Each PDF is split into pages, classified and extracted with Document AI. Anything scoring below 85% is sent
        for review.
      </p>

      <div className="mt-6">
        <Dropzone onFiles={addFiles} />
      </div>

      {items.length > 0 && (
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">This session</h2>
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear list
            </Button>
          </div>
          <ul className="mt-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {items.map((item) => (
              <UploadRow key={item.localId} item={item} doc={item.documentId ? byId.get(item.documentId) : undefined} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function UploadRow({ item, doc }: { item: UploadItem; doc?: DocumentSummary }) {
  const pages = doc?.pageCount
  const failed = item.error ?? (doc?.status === 'failed' ? doc.error ?? 'Processing failed.' : undefined)

  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <FileText aria-hidden className="size-8 shrink-0 text-slate-400" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-900" title={item.fileName}>
            {item.fileName}
          </p>
          <p className="text-xs text-slate-500">
            {formatBytes(item.sizeBytes)}
            {pages ? ` · ${pages} page${pages === 1 ? '' : 's'}` : ''}
          </p>
          {failed && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-red-600">
              <CircleX aria-hidden className="size-3.5" />
              {failed}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 sm:justify-end">
        {item.sending && (
          <span className="flex items-center gap-1.5 text-xs text-slate-500">
            <Spinner className="size-3.5" /> Uploading…
          </span>
        )}
        {doc && isProcessing(doc.status) && <PipelineSteps status={doc.status} />}
        {doc && !isProcessing(doc.status) && <StatusBadge status={doc.status} />}
        {doc && !isProcessing(doc.status) && doc.status !== 'failed' && (
          <Link to={`/documents/${doc.id}`} className={buttonClass('secondary', 'sm')}>
            Open
          </Link>
        )}
      </div>
    </li>
  )
}
