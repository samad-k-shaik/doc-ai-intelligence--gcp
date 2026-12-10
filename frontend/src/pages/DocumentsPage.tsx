import clsx from 'clsx'
import { ChevronRight, FileText, Inbox, Search, Upload } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { isDemoId } from '../api'
import { buttonClass } from '../components/buttonClass'
import { DemoChip } from '../components/DemoChip'
import { ConfidenceMeter } from '../components/ConfidenceBadge'
import { Spinner } from '../components/Spinner'
import { StatusBadge } from '../components/StatusBadge'
import { useDocuments } from '../hooks/queries'
import { formatDateTime, formatRelativeTime } from '../lib/format'
import { matchesFilter, type StatusFilter } from '../lib/status'

const FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'needs_review', label: 'Needs review' },
  { value: 'completed', label: 'Completed' },
  { value: 'processing', label: 'Processing' },
  { value: 'failed', label: 'Failed' },
]

function parseFilter(value: string | null): StatusFilter {
  return FILTERS.some((f) => f.value === value) ? (value as StatusFilter) : 'all'
}

export function DocumentsPage() {
  const { data, isPending, error } = useDocuments()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const filter = parseFilter(params.get('status'))
  const query = params.get('q') ?? ''

  const setParam = (key: string, value: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value && value !== 'all') next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  const documents = data ?? []
  const searched = documents.filter((d) => d.fileName.toLowerCase().includes(query.trim().toLowerCase()))
  const visible = searched.filter((d) => matchesFilter(d.status, filter))

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 motion-safe:animate-enter sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Documents</h1>
          <p className="mt-1 text-sm text-slate-600">Every uploaded PDF and where it is in the pipeline.</p>
        </div>
        <Link to="/upload" className={buttonClass('primary')}>
          <Upload aria-hidden className="size-4" />
          Upload
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1" role="tablist" aria-label="Filter by status">
          {FILTERS.map((f) => {
            const count = searched.filter((d) => matchesFilter(d.status, f.value)).length
            const active = f.value === filter
            return (
              <button
                key={f.value}
                role="tab"
                aria-selected={active}
                onClick={() => setParam('status', f.value)}
                className={clsx(
                  'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                  active ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {f.label}
                <span
                  className={clsx(
                    'rounded-full px-1.5 text-xs tabular-nums',
                    active ? 'bg-slate-100 text-slate-700' : 'bg-slate-200/60 text-slate-500',
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
        <label className="relative block md:w-72">
          <span className="sr-only">Search by file name</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setParam('q', e.target.value)}
            placeholder="Search file name"
            className="h-9 w-full rounded-md border-0 bg-white pr-3 pl-8 text-sm shadow-sm ring-1 ring-slate-300 ring-inset placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-600 focus:outline-none"
          />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {isPending ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Spinner /> Loading documents…
          </div>
        ) : error ? (
          <p className="py-16 text-center text-sm text-red-600">{error.message}</p>
        ) : visible.length === 0 ? (
          <EmptyState hasDocuments={documents.length > 0} />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">File</th>
                <th className="hidden px-4 py-2.5 font-medium lg:table-cell xl:min-w-64">Document types</th>
                <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Pages</th>
                <th className="hidden px-4 py-2.5 font-medium md:table-cell">Confidence</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="hidden px-4 py-2.5 font-medium md:table-cell">Uploaded</th>
                <th className="w-8 px-2" aria-hidden />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((doc) => (
                <tr
                  key={doc.id}
                  onClick={() => navigate(`/documents/${doc.id}`)}
                  className="group cursor-pointer transition-colors hover:bg-slate-50"
                >
                  <td className="w-full max-w-0 px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 ring-1 ring-slate-200/70 ring-inset">
                        <FileText aria-hidden className="size-4.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                        <Link
                          to={`/documents/${doc.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="block truncate font-medium text-slate-900 hover:text-indigo-600"
                          title={doc.fileName}
                        >
                          {doc.fileName}
                        </Link>
                        {isDemoId(doc.id) && <DemoChip />}
                        </div>
                        {doc.lowConfidenceCount > 0 && (
                          <p className="truncate text-xs text-amber-700">
                            {doc.lowConfidenceCount} value{doc.lowConfidenceCount === 1 ? '' : 's'} below 85%
                          </p>
                        )}
                        {doc.error && <p className="truncate text-xs text-red-600">{doc.error}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 lg:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {doc.documentTypes.length === 0 && <span className="text-slate-400">—</span>}
                      {doc.documentTypes.map((type, i) => (
                        <span
                          key={`${type}-${i}`}
                          className="rounded-md bg-slate-50 px-1.5 py-0.5 text-xs whitespace-nowrap text-slate-700 ring-1 ring-slate-200 ring-inset"
                        >
                          {type}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-700 tabular-nums sm:table-cell">{doc.pageCount ?? '—'}</td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <ConfidenceMeter value={doc.overallConfidence} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={doc.status} approved={Boolean(doc.approvedAt)} />
                  </td>
                  <td className="hidden px-4 py-3 whitespace-nowrap text-slate-600 md:table-cell" title={formatDateTime(doc.uploadedAt)}>
                    {formatRelativeTime(doc.uploadedAt)}
                  </td>
                  <td className="px-2 text-slate-300 transition-colors group-hover:text-indigo-500">
                    <ChevronRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function EmptyState({ hasDocuments }: { hasDocuments: boolean }) {
  return (
    <div className="flex flex-col items-center px-4 py-16 text-center">
      <Inbox aria-hidden className="size-10 text-slate-300" />
      <p className="mt-3 text-sm font-medium text-slate-900">
        {hasDocuments ? 'No documents match these filters' : 'No documents yet'}
      </p>
      <p className="mt-1 text-sm text-slate-500">
        {hasDocuments ? 'Try another status or clear the search.' : 'Upload a PDF to start processing.'}
      </p>
      {!hasDocuments && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link to="/upload" className={buttonClass('primary')}>
            <Upload aria-hidden className="size-4" />
            Upload PDFs
          </Link>
          <Link to="/demo" className={buttonClass('secondary')}>
            Try the demo
          </Link>
        </div>
      )}
    </div>
  )
}
