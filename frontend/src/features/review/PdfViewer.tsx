import clsx from 'clsx'
import { ChevronLeft, ChevronRight, Eye, EyeOff, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BoundingBox } from '../../api/types'
import { Button } from '../../components/Button'
import { Spinner } from '../../components/Spinner'
import { fieldLevel, formatPercent, type ConfidenceLevel } from '../../lib/confidence'
import { Document, Page } from '../../lib/pdf'

export interface ViewerBox {
  id: string
  label: string
  value: string
  confidence: number
  corrected: boolean
  box: BoundingBox
}

interface PdfViewerProps {
  fileUrl: string | undefined
  page: number
  onPageChange: (page: number) => void
  /** Document type shown under each page thumbnail, e.g. "Tax Invoice". */
  pageLabels: Record<number, string>
  /** Boxes on the current page. */
  boxes: ViewerBox[]
  selectedId: string | null
  hoverId: string | null
  onBoxClick: (id: string) => void
  onBoxHover: (id: string | null) => void
  /** Changes whenever the selected box should be scrolled into view. */
  focusRequest: { id: string; nonce: number } | null
}

const ZOOM_MIN = 0.5
const ZOOM_MAX = 3
const ZOOM_STEP = 0.25
const A4_ASPECT = 297 / 210

const BOX_STYLES: Record<ConfidenceLevel, string> = {
  ok: 'border-emerald-600/70 bg-emerald-400/10 hover:bg-emerald-400/25',
  low: 'border-amber-500 bg-amber-400/25 hover:bg-amber-400/40',
  verified: 'border-blue-600/70 bg-blue-400/10 hover:bg-blue-400/25',
}

export function PdfViewer({
  fileUrl,
  page,
  onPageChange,
  pageLabels,
  boxes,
  selectedId,
  hoverId,
  onBoxClick,
  onBoxHover,
  focusRequest,
}: PdfViewerProps) {
  const [numPages, setNumPages] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [showBoxes, setShowBoxes] = useState(true)
  const [containerWidth, setContainerWidth] = useState(0)
  const [aspects, setAspects] = useState<Record<number, number>>({})
  // Callback ref: the scroll area only mounts once react-pdf has loaded the document.
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null)
  const pendingFocus = useRef<string | null>(null)

  // Fit the page to the available width; zoom multiplies that.
  useEffect(() => {
    if (!scrollEl) return
    const observer = new ResizeObserver(([entry]) => setContainerWidth(entry.contentRect.width))
    observer.observe(scrollEl)
    return () => observer.disconnect()
  }, [scrollEl])

  // contentRect already excludes the scroll area's padding.
  const pageWidth = Math.max(240, Math.floor(Math.min(containerWidth, 1100) * zoom))
  const pageHeight = Math.round(pageWidth * (aspects[page] ?? A4_ASPECT))

  const rememberAspect = useCallback((pageNumber: number, pdfPage: { getViewport: (p: { scale: number }) => { width: number; height: number } }) => {
    const viewport = pdfPage.getViewport({ scale: 1 })
    const aspect = viewport.height / viewport.width
    setAspects((prev) => (prev[pageNumber] === aspect ? prev : { ...prev, [pageNumber]: aspect }))
  }, [])

  const tryFocus = useCallback(() => {
    const id = pendingFocus.current
    if (!id) return
    const el = scrollEl?.querySelector(`[data-box-id="${CSS.escape(id)}"]`)
    if (el) {
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
      pendingFocus.current = null
    }
  }, [scrollEl])

  useEffect(() => {
    if (!focusRequest) return
    pendingFocus.current = focusRequest.id
    // Wait a frame so a page switch has been laid out.
    const frame = requestAnimationFrame(tryFocus)
    return () => cancelAnimationFrame(frame)
  }, [focusRequest, tryFocus])

  const goTo = (target: number) => onPageChange(Math.min(Math.max(1, target), numPages || 1))

  return (
    <div className="flex h-full min-h-0 bg-slate-100">
      {!fileUrl ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-500">
          <Spinner /> Loading PDF…
        </div>
      ) : (
        <Document
          file={fileUrl}
          suspense={false}
          onLoadSuccess={(pdf) => setNumPages(pdf.numPages)}
          loading={
            <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-500">
              <Spinner /> Loading PDF…
            </div>
          }
          error={<p className="flex flex-1 items-center justify-center text-sm text-red-600">Couldn't load this PDF.</p>}
          className="flex min-h-0 min-w-0 flex-1"
        >
          {/* Page thumbnails */}
          <nav
            aria-label="Pages"
            className="hidden w-36 shrink-0 flex-col gap-3 overflow-y-auto border-r border-slate-200 bg-white p-3 md:flex"
          >
            {Array.from({ length: numPages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                onClick={() => goTo(n)}
                aria-current={n === page ? 'page' : undefined}
                className={clsx(
                  'group rounded-md p-1 text-left transition-colors',
                  n === page ? 'bg-indigo-50 ring-2 ring-indigo-500' : 'hover:bg-slate-100',
                )}
              >
                <Page
                  pageNumber={n}
                  width={112}
                  suspense={false}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  onLoadSuccess={(p) => rememberAspect(n, p)}
                  loading={<div className="aspect-[210/297] w-28 animate-pulse bg-slate-100" />}
                  className="overflow-hidden rounded-sm shadow-sm ring-1 ring-slate-200"
                />
                <span className="mt-1.5 flex items-baseline gap-1 text-[11px] leading-tight">
                  <span className="font-semibold text-slate-700">{n}</span>
                  <span className="truncate text-slate-500">{pageLabels[n] ?? ''}</span>
                </span>
              </button>
            ))}
          </nav>

          <div className="flex min-w-0 flex-1 flex-col">
            {/* Toolbar */}
            <div className="flex h-11 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-3 text-sm">
              <Button variant="ghost" size="sm" aria-label="Previous page" disabled={page <= 1} onClick={() => goTo(page - 1)}>
                <ChevronLeft className="size-4" />
              </Button>
              <span className="whitespace-nowrap tabular-nums text-slate-700">
                Page {page} of {numPages || '…'}
              </span>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Next page"
                disabled={page >= numPages}
                onClick={() => goTo(page + 1)}
              >
                <ChevronRight className="size-4" />
              </Button>
              {pageLabels[page] && (
                <span className="hidden truncate rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 sm:inline">
                  {pageLabels[page]}
                </span>
              )}

              <div className="ml-auto flex items-center gap-1">
                <Legend />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowBoxes((v) => !v)}
                  aria-pressed={showBoxes}
                  title={showBoxes ? 'Hide boxes' : 'Show boxes'}
                >
                  {showBoxes ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  <span className="hidden sm:inline">Boxes</span>
                </Button>
                <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden />
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Zoom out"
                  disabled={zoom <= ZOOM_MIN}
                  onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))}
                >
                  <ZoomOut className="size-4" />
                </Button>
                <span className="w-11 text-center text-xs tabular-nums text-slate-600">{Math.round(zoom * 100)}%</span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Zoom in"
                  disabled={zoom >= ZOOM_MAX}
                  onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))}
                >
                  <ZoomIn className="size-4" />
                </Button>
                <Button variant="ghost" size="sm" title="Fit to width" aria-label="Fit to width" onClick={() => setZoom(1)}>
                  <Maximize2 className="size-4" />
                </Button>
              </div>
            </div>

            {/* Page with boxes */}
            <div ref={setScrollEl} className="min-h-0 flex-1 overflow-auto p-6">
              {containerWidth > 0 && numPages > 0 && (
                <div
                  className="relative mx-auto bg-white shadow-md ring-1 ring-slate-300"
                  style={{ width: pageWidth, height: pageHeight }}
                >
                  <Page
                    key={page}
                    pageNumber={page}
                    width={pageWidth}
                    suspense={false}
                    renderAnnotationLayer={false}
                    onLoadSuccess={(p) => rememberAspect(page, p)}
                    onRenderSuccess={tryFocus}
                    loading={
                      <div className="flex h-full items-center justify-center">
                        <Spinner className="size-5 text-slate-400" />
                      </div>
                    }
                  />
                  {showBoxes && (
                    <div className="pointer-events-none absolute inset-0 z-10">
                      {boxes.map((b) => (
                        <BoxOverlay
                          key={b.id}
                          box={b}
                          selected={b.id === selectedId}
                          hovered={b.id === hoverId}
                          onClick={() => onBoxClick(b.id)}
                          onHover={onBoxHover}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </Document>
      )}
    </div>
  )
}

function BoxOverlay({
  box,
  selected,
  hovered,
  onClick,
  onHover,
}: {
  box: ViewerBox
  selected: boolean
  hovered: boolean
  onClick: () => void
  onHover: (id: string | null) => void
}) {
  const { x, y, width, height } = box.box
  const level = fieldLevel(box)
  const pad = 2 // px of breathing room around the text

  return (
    <button
      type="button"
      tabIndex={-1}
      data-box-id={box.id}
      aria-label={`${box.label}: ${box.value}`}
      onClick={onClick}
      onMouseEnter={() => onHover(box.id)}
      onMouseLeave={() => onHover(null)}
      className={clsx(
        'pointer-events-auto absolute cursor-pointer rounded-[3px] border transition-[background-color,box-shadow]',
        BOX_STYLES[level],
        selected && 'z-20 border-indigo-600 bg-indigo-500/20 ring-2 ring-indigo-500 ring-offset-1',
        hovered && !selected && 'z-20 ring-2 ring-indigo-300',
      )}
      style={{
        left: `calc(${x * 100}% - ${pad}px)`,
        top: `calc(${y * 100}% - ${pad}px)`,
        width: `calc(${width * 100}% + ${pad * 2}px)`,
        height: `calc(${height * 100}% + ${pad * 2}px)`,
      }}
    >
      {(selected || hovered) && (
        <span className="pointer-events-none absolute bottom-full left-0 mb-1 flex items-center gap-1.5 rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-white shadow">
          {box.label}
          <span className={clsx(level === 'low' ? 'text-amber-300' : level === 'verified' ? 'text-blue-300' : 'text-emerald-300')}>
            {level === 'verified' ? 'checked' : formatPercent(box.confidence)}
          </span>
        </span>
      )}
    </button>
  )
}

function Legend() {
  const items: Array<[string, string]> = [
    ['bg-emerald-500', '≥ 85%'],
    ['bg-amber-500', '< 85%'],
    ['bg-blue-500', 'Checked'],
  ]
  return (
    <div className="mr-2 hidden items-center gap-3 text-xs text-slate-500 xl:flex">
      {items.map(([color, label]) => (
        <span key={label} className="flex items-center gap-1">
          <span className={clsx('size-2.5 rounded-sm', color)} aria-hidden />
          {label}
        </span>
      ))}
    </div>
  )
}
