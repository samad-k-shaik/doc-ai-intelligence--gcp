import clsx from 'clsx'
import { Braces, List } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { DocumentDetail, ExtractedField } from '../../api/types'
import { ConfidenceBadge } from '../../components/ConfidenceBadge'
import { fieldLevel, formatPercent, isLowConfidence } from '../../lib/confidence'
import { groupBySection, subDocumentFields, unverifiedLowFields } from '../../lib/fields'
import { FieldValue } from './FieldValue'
import { JsonView, type JsonViewOptions } from './JsonView'
import { LineItemsTable } from './LineItemsTable'

export type PanelView = 'fields' | 'json'

interface FieldsPanelProps {
  document: DocumentDetail
  view: PanelView
  onViewChange: (view: PanelView) => void
  activeSubDocumentId: string
  onSubDocumentChange: (id: string) => void
  currentPage: number
  selectedId: string | null
  hoverId: string | null
  /** Changes whenever the selected value should be scrolled into view in the panel. */
  scrollRequest: { id: string; nonce: number } | null
  readOnly: boolean
  savingFieldId: string | null
  onSelect: (field: ExtractedField) => void
  onHover: (id: string | null) => void
  onSave: (field: ExtractedField, value: string) => Promise<unknown>
}

export function FieldsPanel({
  document: doc,
  view,
  onViewChange,
  activeSubDocumentId,
  onSubDocumentChange,
  currentPage,
  selectedId,
  hoverId,
  scrollRequest,
  readOnly,
  savingFieldId,
  onSelect,
  onHover,
  onSave,
}: FieldsPanelProps) {
  const [lowOnly, setLowOnly] = useState(false)
  const [jsonOptions, setJsonOptions] = useState<JsonViewOptions>({ scope: 'document', detailed: false })
  const scrollRef = useRef<HTMLDivElement>(null)
  const scrolledNonce = useRef<number | null>(null)
  const subDocuments = doc.subDocuments
  const active = subDocuments.find((s) => s.id === activeSubDocumentId) ?? subDocuments[0]

  useEffect(() => {
    if (!scrollRequest || view !== 'fields' || scrolledNonce.current === scrollRequest.nonce) return
    const frame = requestAnimationFrame(() => {
      scrolledNonce.current = scrollRequest.nonce
      scrollRef.current
        ?.querySelector(`[data-field-id="${CSS.escape(scrollRequest.id)}"]`)
        // Centered, so a table cell's ✓/edit panel below the table is on screen too.
        ?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [scrollRequest, view])

  if (!active) return null

  const refs = subDocumentFields(active)
  const lowCount = refs.filter((r) => isLowConfidence(r.field.confidence)).length
  const fields = lowOnly ? active.fields.filter((f) => isLowConfidence(f.confidence)) : active.fields
  const sections = groupBySection(fields)

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* One tab per document found in the PDF */}
      <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200 px-3 pt-2" role="tablist" aria-label="Documents in this file">
        {subDocuments.map((sub) => {
          const pending = unverifiedLowFields(subDocumentFields(sub)).length
          const isActive = sub.id === active.id
          return (
            <button
              key={sub.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => onSubDocumentChange(sub.id)}
              className={clsx(
                '-mb-px flex items-center gap-1.5 border-b-2 px-2.5 pt-1.5 pb-2 text-sm font-medium whitespace-nowrap transition-colors',
                isActive ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800',
              )}
            >
              {sub.label}
              {pending > 0 && (
                <span className="rounded-full bg-amber-100 px-1.5 text-[11px] text-amber-800 tabular-nums" title={`${pending} to check`}>
                  {pending}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* View switch, filter and summary */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <div className="flex rounded-md bg-slate-200/70 p-0.5" role="radiogroup" aria-label="View">
          {(
            [
              ['fields', 'Fields', List],
              ['json', 'JSON', Braces],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              role="radio"
              aria-checked={view === value}
              onClick={() => onViewChange(value)}
              className={clsx(
                'flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors',
                view === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800',
              )}
            >
              <Icon aria-hidden className="size-3.5" />
              {label}
            </button>
          ))}
        </div>
        <label
          className={clsx(
            'flex items-center gap-1.5',
            view === 'json' && 'invisible',
            lowCount === 0 ? 'opacity-50' : 'cursor-pointer',
          )}
        >
          <input
            type="checkbox"
            checked={lowOnly}
            disabled={lowCount === 0}
            onChange={(e) => setLowOnly(e.target.checked)}
            className="size-3.5 rounded border-slate-300 accent-indigo-600"
          />
          Only below 85% ({lowCount})
        </label>
        <p className="w-full px-1 text-[11px] text-slate-500">
          Page {active.pages.join(', ')} · classified {formatPercent(active.classifierConfidence)} · {refs.length} values ·
          avg <span className="font-medium text-slate-700">{formatPercent(active.confidence)}</span>
        </p>
      </div>

      {view === 'json' ? (
        <JsonView doc={doc} subDocument={active} options={jsonOptions} onOptionsChange={setJsonOptions} />
      ) : (
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {sections.map(({ section, fields: list }) => (
          <section key={section} className="mb-4">
            <h3 className="px-1 pb-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{section}</h3>
            <div className="space-y-0.5">
              {list.map((field) => (
                <FieldRow
                  key={field.id}
                  field={field}
                  onOtherPage={field.page !== null && field.page !== currentPage}
                  selected={field.id === selectedId}
                  hovered={field.id === hoverId}
                  readOnly={readOnly}
                  saving={savingFieldId === field.id}
                  onSelect={() => onSelect(field)}
                  onHover={onHover}
                  onSave={(value) => onSave(field, value)}
                />
              ))}
            </div>
          </section>
        ))}

        {active.tables.map((table) => {
          const hasRows = !lowOnly || table.rows.some((r) => Object.values(r.cells).some((c) => isLowConfidence(c.confidence)))
          if (!hasRows) return null
          return (
            <section key={table.id} className="mb-4">
              <h3 className="px-1 pb-1 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                {table.label} <span className="font-normal normal-case">({table.rows.length})</span>
              </h3>
              <LineItemsTable
                table={table}
                lowOnly={lowOnly}
                selectedId={selectedId}
                hoverId={hoverId}
                readOnly={readOnly}
                savingFieldId={savingFieldId}
                onSelect={onSelect}
                onHover={onHover}
                onSave={onSave}
              />
            </section>
          )
        })}

        {lowOnly && lowCount === 0 && (
          <p className="py-8 text-center text-sm text-slate-500">No values below 85% in this document.</p>
        )}
      </div>
      )}
    </div>
  )
}

function FieldRow({
  field,
  onOtherPage,
  selected,
  hovered,
  readOnly,
  saving,
  onSelect,
  onHover,
  onSave,
}: {
  field: ExtractedField
  onOtherPage: boolean
  selected: boolean
  hovered: boolean
  readOnly: boolean
  saving: boolean
  onSelect: () => void
  onHover: (id: string | null) => void
  onSave: (value: string) => Promise<unknown>
}) {
  const level = fieldLevel(field)
  return (
    // Mouse users can click anywhere on the row; keyboard users use the label button.
    <div
      data-field-id={field.id}
      onClick={onSelect}
      onMouseEnter={() => onHover(field.id)}
      onMouseLeave={() => onHover(null)}
      className={clsx(
        'group cursor-pointer rounded-md border-l-2 px-3 py-2 transition-colors',
        level === 'low' ? 'border-amber-400' : level === 'verified' ? 'border-blue-400' : 'border-transparent',
        selected ? 'bg-indigo-50 ring-1 ring-indigo-200' : hovered ? 'bg-slate-100' : level === 'low' && 'bg-amber-50/50',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-pressed={selected}
          title="Show on the PDF"
          onClick={(e) => {
            e.stopPropagation()
            onSelect()
          }}
          className="truncate rounded text-left text-xs text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          {field.label}
        </button>
        <div className="flex shrink-0 items-center gap-1.5">
          {onOtherPage && <span className="text-[11px] text-slate-400">p.{field.page}</span>}
          {!field.box && <span className="text-[11px] text-slate-400" title="No position on the page">no box</span>}
          <ConfidenceBadge confidence={field.confidence} corrected={field.corrected} />
        </div>
      </div>
      <FieldValue field={field} readOnly={readOnly} saving={saving} onSave={onSave} showActions={selected} />
    </div>
  )
}
