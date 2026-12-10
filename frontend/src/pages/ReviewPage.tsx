import { CircleX, Info } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { isMockMode } from '../api'
import type { DocumentDetail, ExtractedField } from '../api/types'
import { buttonClass } from '../components/buttonClass'
import { PipelineSteps } from '../components/PipelineSteps'
import { Spinner } from '../components/Spinner'
import { FieldsPanel, type PanelView } from '../features/review/FieldsPanel'
import { PdfViewer, type ViewerBox } from '../features/review/PdfViewer'
import { ReviewHeader } from '../features/review/ReviewHeader'
import { useDocument, usePdfUrl, useUpdateField } from '../hooks/queries'
import { documentFields, unverifiedLowFields } from '../lib/fields'
import { isProcessing, STATUS_LABEL } from '../lib/status'

export function ReviewPage() {
  const { id = '' } = useParams()
  const { data: doc, isPending, error } = useDocument(id)

  if (isPending) {
    return (
      <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500">
        <Spinner /> Loading document…
      </div>
    )
  }
  if (error || !doc) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <CircleX aria-hidden className="mx-auto size-10 text-red-400" />
        <p className="mt-3 font-medium">{error?.message ?? 'Document not found.'}</p>
        <Link to="/documents" className={buttonClass('secondary', 'md', 'mt-6')}>
          Back to documents
        </Link>
      </div>
    )
  }
  // `key` resets selection state when moving to another document.
  return <Review key={doc.id} document={doc} />
}

function Review({ document: doc }: { document: DocumentDetail }) {
  const { data: pdf } = usePdfUrl(doc.id)
  const updateField = useUpdateField(doc.id)

  const [page, setPage] = useState(1)
  const [activeSubDocumentId, setActiveSubDocumentId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [panelView, setPanelView] = useState<PanelView>('fields')
  const [focusRequest, setFocusRequest] = useState<{ id: string; nonce: number } | null>(null)
  const [scrollRequest, setScrollRequest] = useState<{ id: string; nonce: number } | null>(null)

  const refs = useMemo(() => documentFields(doc), [doc])
  const refById = useMemo(() => new Map(refs.map((r) => [r.field.id, r])), [refs])
  const subDocumentByPage = useMemo(() => {
    const map = new Map<number, DocumentDetail['subDocuments'][number]>()
    for (const sub of doc.subDocuments) for (const p of sub.pages) map.set(p, sub)
    return map
  }, [doc.subDocuments])

  const pageLabels = useMemo(
    () => Object.fromEntries([...subDocumentByPage].map(([p, sub]) => [p, sub.label])),
    [subDocumentByPage],
  )

  const boxes: ViewerBox[] = useMemo(
    () =>
      refs
        .filter(({ field }) => field.page === page && field.box)
        .map(({ field, table }) => ({
          id: field.id,
          label: table ? `${table.columnLabel} (row ${table.rowIndex + 1})` : field.label,
          value: field.value,
          confidence: field.confidence,
          corrected: field.corrected,
          box: field.box!,
        })),
    [refs, page],
  )

  const processing = isProcessing(doc.status)
  const readOnly = processing || Boolean(doc.approvedAt)
  const activeId = activeSubDocumentId ?? subDocumentByPage.get(page)?.id ?? doc.subDocuments[0]?.id ?? ''

  // --- Linking the two sides --------------------------------------------------

  const changePage = (next: number) => {
    setPage(next)
    const sub = subDocumentByPage.get(next)
    if (sub) setActiveSubDocumentId(sub.id)
  }

  const changeSubDocument = (subId: string) => {
    setActiveSubDocumentId(subId)
    const first = doc.subDocuments.find((s) => s.id === subId)?.pages[0]
    if (first) setPage(first)
  }

  /** Field clicked in the panel → show its box on the PDF. */
  const selectFromPanel = (field: ExtractedField) => {
    setSelectedId(field.id)
    if (field.page) setPage(field.page)
    if (field.box) setFocusRequest((r) => ({ id: field.id, nonce: (r?.nonce ?? 0) + 1 }))
  }

  /** Box clicked on the PDF → show its value in the panel. */
  const selectFromBox = (fieldId: string) => {
    setSelectedId(fieldId)
    setPanelView('fields') // show the value, even if the JSON view was open
    const ref = refById.get(fieldId)
    if (ref) setActiveSubDocumentId(ref.subDocument.id)
    setScrollRequest((r) => ({ id: fieldId, nonce: (r?.nonce ?? 0) + 1 }))
  }

  /** "Next" in the header: cycle through the values that still need checking, in document order. */
  const goToNextToCheck = () => {
    const pending = unverifiedLowFields(refs)
    if (pending.length === 0) return
    const current = pending.findIndex((r) => r.field.id === selectedId)
    const next = pending[(current + 1) % pending.length]
    setPanelView('fields')
    setActiveSubDocumentId(next.subDocument.id)
    selectFromPanel(next.field)
    setScrollRequest((r) => ({ id: next.field.id, nonce: (r?.nonce ?? 0) + 1 }))
  }

  const saveField = (field: ExtractedField, value: string) =>
    updateField.mutateAsync({ fieldId: field.id, value })

  return (
    <div className="flex flex-col lg:h-full">
      <ReviewHeader document={doc} onNextToCheck={goToNextToCheck} />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="h-[70vh] min-w-0 flex-1 lg:h-auto">
          <PdfViewer
            fileUrl={pdf?.url}
            page={page}
            onPageChange={changePage}
            pageLabels={pageLabels}
            boxes={boxes}
            selectedId={selectedId}
            hoverId={hoverId}
            onBoxClick={selectFromBox}
            onBoxHover={setHoverId}
            focusRequest={focusRequest}
          />
        </div>

        <aside
          aria-label="Extracted data"
          className="relative flex min-h-[60vh] shrink-0 flex-col border-t border-slate-200 bg-white lg:min-h-0 lg:w-[460px] lg:border-t-0 lg:border-l"
        >
          {processing && (
            <div className="flex shrink-0 items-center gap-2 border-b border-sky-100 bg-sky-50 px-4 py-2 text-sm text-sky-800">
              <Spinner className="size-4" />
              {STATUS_LABEL[doc.status]}… values refresh when processing finishes.
            </div>
          )}

          {doc.status === 'failed' ? (
            <PanelMessage tone="error" title="Processing failed">
              {doc.error ?? 'The pipeline could not process this file.'}
            </PanelMessage>
          ) : doc.subDocuments.length === 0 ? (
            processing ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
                <PipelineSteps status={doc.status} />
                <p className="text-sm text-slate-500">Extracted values will appear here.</p>
              </div>
            ) : (
              <PanelMessage tone="info" title="No extracted data">
                {isMockMode
                  ? 'Mock mode only has extraction results for the bundled sample (TRN-CAP-0001.pdf). Connect the backend to extract other files.'
                  : 'The extractor returned no values for this file.'}
              </PanelMessage>
            )
          ) : (
            <div className={processing ? 'pointer-events-none flex min-h-0 flex-1 flex-col opacity-50' : 'flex min-h-0 flex-1 flex-col'}>
              <FieldsPanel
                document={doc}
                view={panelView}
                onViewChange={setPanelView}
                activeSubDocumentId={activeId}
                onSubDocumentChange={changeSubDocument}
                currentPage={page}
                selectedId={selectedId}
                hoverId={hoverId}
                scrollRequest={scrollRequest}
                readOnly={readOnly}
                savingFieldId={updateField.isPending ? (updateField.variables?.fieldId ?? null) : null}
                onSelect={selectFromPanel}
                onHover={setHoverId}
                onSave={saveField}
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

function PanelMessage({ tone, title, children }: { tone: 'info' | 'error'; title: string; children: ReactNode }) {
  const Icon = tone === 'error' ? CircleX : Info
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
      <Icon aria-hidden className={tone === 'error' ? 'size-10 text-red-400' : 'size-10 text-slate-300'} />
      <p className="mt-3 text-sm font-medium text-slate-900">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{children}</p>
    </div>
  )
}
