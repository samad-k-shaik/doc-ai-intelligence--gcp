import clsx from 'clsx'
import { Play, RotateCcw, Sparkles, Trash } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api, DEMO_ID } from '../api'
import { Button } from '../components/Button'
import { buttonClass } from '../components/buttonClass'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PipelineSteps } from '../components/PipelineSteps'
import { Spinner } from '../components/Spinner'
import { StatusBadge } from '../components/StatusBadge'
import { useDeleteDemo, useDocuments, useRunDemo } from '../hooks/queries'
import { Document, Page } from '../lib/pdf'
import { isProcessing, STATUS_LABEL } from '../lib/status'

export function DemoPage() {
  const info = api.demo.info()
  const { data: documents } = useDocuments()
  const runDemo = useRunDemo()
  const deleteDemo = useDeleteDemo()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const demoDoc = documents?.find((d) => d.id === DEMO_ID)
  const processing = Boolean(demoDoc && isProcessing(demoDoc.status))
  const error = runDemo.error ?? deleteDemo.error

  if (!info) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center text-sm text-slate-600">
        This build has no demo data. Run <code className="rounded bg-slate-100 px-1">scripts/demo/build_demo_pdf.sh</code> to
        create it.
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 motion-safe:animate-enter sm:px-6">
      <h1 className="flex items-center gap-2 text-xl font-semibold">
        <Sparkles aria-hidden className="size-5 text-indigo-500" />
        Demo
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-slate-600">
        Watch a document go through the pipeline in real time, then review it with bounding boxes. Demo data stays in
        this browser. It is never sent to the backend, and you can delete it at any time.
      </p>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid gap-6 md:grid-cols-[auto_1fr]">
          <Thumbnails url={info.pdfUrl} labels={info.documentTypes} />

          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold">{info.fileName}</h2>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">Synthetic · fictional companies</span>
              {demoDoc && <StatusBadge status={demoDoc.status} approved={Boolean(demoDoc.approvedAt)} />}
            </div>
            <p className="mt-1 text-sm text-slate-500">{info.documentTypes.join(' · ')}</p>

            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact label="Pages" value={info.pageCount} />
              <Fact label="Documents" value={info.documentTypes.length} />
              <Fact label="Values with boxes" value={info.valueCount} />
              <Fact label="Below 85% on purpose" value={info.lowCount} amber />
            </dl>

            <div className="mt-auto pt-6">
              {!demoDoc && (
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" onClick={() => runDemo.mutate()} disabled={runDemo.isPending}>
                    {runDemo.isPending ? <Spinner className="size-4" /> : <Play aria-hidden className="size-4" />}
                    Run demo
                  </Button>
                  <span className="text-xs text-slate-500">Runs through every pipeline step in about 7 seconds.</span>
                </div>
              )}

              {demoDoc && processing && (
                <div className="space-y-2">
                  <p className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    <Spinner className="size-4 text-indigo-500" />
                    {STATUS_LABEL[demoDoc.status]}…
                  </p>
                  <PipelineSteps status={demoDoc.status} />
                </div>
              )}

              {demoDoc && !processing && (
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/documents/${DEMO_ID}`} className={buttonClass('primary')}>
                    Open demo document
                  </Link>
                  <Button onClick={() => runDemo.mutate()} disabled={runDemo.isPending} title="Start over. Your changes to the demo are discarded.">
                    <RotateCcw aria-hidden className="size-4" />
                    Run again
                  </Button>
                  <Button variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirmDelete(true)}>
                    <Trash aria-hidden className="size-4" />
                    Delete demo data
                  </Button>
                </div>
              )}

              {error && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {error.message}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">What to try</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600 marker:text-slate-400">
            <li>Hover over any box on the PDF to see the field name and its confidence.</li>
            <li>Click a value on the right and the PDF jumps to its box. Click a box and its value is highlighted.</li>
            <li>
              Click <b className="font-medium text-slate-800">2 to check → Next</b> at the top to jump straight to each value that
              still needs checking.
            </li>
            <li>
              <b className="font-medium text-slate-800">Tax Invoice → Line items</b>: the IGST amount in row 3 is amber (68%). Click it, then
              correct or confirm it.
            </li>
            <li>
              <b className="font-medium text-slate-800">House Air Waybill</b>: MAWB No. is at 74%. Click ✓ to confirm it.
            </li>
            <li>Zoom in and out. The boxes stay on the text.</li>
            <li>
              Switch the right panel to <b className="font-medium text-slate-800">JSON</b> to see the data extracted from each document. Copy it,
              or download one document or the whole file.
            </li>
            <li>
              <b className="font-medium text-slate-800">Approve</b> to lock the document, or <b className="font-medium text-slate-800">Re-extract</b> to watch the
              pipeline run again.
            </li>
          </ol>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">About demo data</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-600 marker:text-slate-400">
            <li>It's saved in this browser until you delete it, so it survives a page reload.</li>
            <li>It's never sent to the backend, and it works whether the app uses mock data or the real API.</li>
            <li>
              <b className="font-medium text-slate-800">Delete demo data</b> removes only the demo document and your changes to it. Your own
              documents aren't touched.
            </li>
            <li>The PDF is a recreation of the synthetic reference bundle TRN-CAP-0001 (fictional companies).</li>
          </ul>
        </section>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete demo data?"
        confirmLabel="Delete"
        danger
        busy={deleteDemo.isPending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => deleteDemo.mutate(undefined, { onSettled: () => setConfirmDelete(false) })}
      >
        <p>
          This removes the demo document and every change you made to it from this browser. Your own documents aren't
          affected. You can run the demo again at any time.
        </p>
      </ConfirmDialog>
    </div>
  )
}

function Fact({ label, value, amber = false }: { label: string; value: number; amber?: boolean }) {
  return (
    // Value pinned to the bottom so the numbers line up when a label wraps.
    <div className="flex flex-col justify-between gap-1 rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-100 ring-inset">
      <dt className="text-xs leading-snug text-slate-500">{label}</dt>
      <dd className={clsx('text-lg font-semibold tabular-nums', amber ? 'text-amber-700' : 'text-slate-900')}>{value}</dd>
    </div>
  )
}

function Thumbnails({ url, labels }: { url: string; labels: string[] }) {
  return (
    <Document file={url} suspense={false} loading={<div className="h-36 w-80 animate-pulse rounded bg-slate-100" />} error={null}>
      <div className="flex gap-3">
        {labels.map((label, i) => (
          <figure key={label} className="w-24">
            <Page
              pageNumber={i + 1}
              width={96}
              suspense={false}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              loading={<div className="aspect-[210/297] w-24 animate-pulse bg-slate-100" />}
              className="overflow-hidden rounded-sm shadow-sm ring-1 ring-slate-200"
            />
            <figcaption className="mt-1 text-[11px] leading-tight text-slate-500">
              {i + 1} · {label}
            </figcaption>
          </figure>
        ))}
      </div>
    </Document>
  )
}
