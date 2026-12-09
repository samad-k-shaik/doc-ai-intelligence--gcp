import clsx from 'clsx'
import type { ExtractedField, LineItemTable } from '../../api/types'
import { ConfidenceBadge } from '../../components/ConfidenceBadge'
import { fieldLevel, isLowConfidence } from '../../lib/confidence'
import { FieldValue } from './FieldValue'

interface LineItemsTableProps {
  table: LineItemTable
  lowOnly: boolean
  selectedId: string | null
  hoverId: string | null
  readOnly: boolean
  savingFieldId: string | null
  onSelect: (field: ExtractedField) => void
  onHover: (id: string | null) => void
  onSave: (field: ExtractedField, value: string) => Promise<unknown>
}

export function LineItemsTable({
  table,
  lowOnly,
  selectedId,
  hoverId,
  readOnly,
  savingFieldId,
  onSelect,
  onHover,
  onSave,
}: LineItemsTableProps) {
  const rows = table.rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => !lowOnly || Object.values(row.cells).some((c) => isLowConfidence(c.confidence)))

  const selected = findSelected(table, rows, selectedId)

  if (rows.length === 0) return null

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-full text-xs">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="sticky left-0 bg-slate-50 px-2 py-1.5 text-left font-medium">#</th>
              {table.columns.map((c) => (
                <th
                  key={c.key}
                  className={clsx('px-2 py-1.5 font-medium whitespace-nowrap', c.align === 'right' ? 'text-right' : 'text-left')}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ row, index }) => (
              <tr key={row.id}>
                <td className="sticky left-0 bg-white px-2 py-1.5 text-slate-400 tabular-nums">{index + 1}</td>
                {table.columns.map((c) => {
                  const cell = row.cells[c.key]
                  if (!cell) return <td key={c.key} className="px-2 py-1.5 text-slate-300">—</td>
                  const level = fieldLevel(cell)
                  return (
                    <td
                      key={c.key}
                      data-field-id={cell.id}
                      onClick={() => onSelect(cell)}
                      onMouseEnter={() => onHover(cell.id)}
                      onMouseLeave={() => onHover(null)}
                      title={`${c.label}: ${cell.value}`}
                      className={clsx(
                        'cursor-pointer px-2 py-1.5 tabular-nums transition-colors',
                        c.align === 'right' ? 'text-right whitespace-nowrap' : 'min-w-36 text-left',
                        level === 'low' && 'bg-amber-50 font-medium text-amber-900',
                        level === 'verified' && 'text-blue-800',
                        cell.id === selectedId
                          ? 'bg-indigo-100 ring-2 ring-indigo-500 ring-inset'
                          : cell.id === hoverId && 'bg-slate-100',
                      )}
                    >
                      {cell.value}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="group mt-2 rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-600">
              Row {selected.rowIndex + 1} · <span className="font-medium text-slate-800">{selected.column}</span>
            </p>
            <ConfidenceBadge confidence={selected.field.confidence} corrected={selected.field.corrected} />
          </div>
          <FieldValue
            key={selected.field.id}
            field={selected.field}
            readOnly={readOnly}
            saving={savingFieldId === selected.field.id}
            onSave={(value) => onSave(selected.field, value)}
            showActions
          />
        </div>
      )}
    </div>
  )
}

function findSelected(
  table: LineItemTable,
  rows: Array<{ row: LineItemTable['rows'][number]; index: number }>,
  selectedId: string | null,
): { field: ExtractedField; rowIndex: number; column: string } | null {
  if (!selectedId) return null
  for (const { row, index } of rows) {
    for (const column of table.columns) {
      const cell = row.cells[column.key]
      if (cell?.id === selectedId) return { field: cell, rowIndex: index, column: column.label }
    }
  }
  return null
}
