import clsx from 'clsx'
import { Check, Pencil, X } from 'lucide-react'
import { useState } from 'react'
import type { ExtractedField } from '../../api/types'
import { Spinner } from '../../components/Spinner'
import { fieldLevel } from '../../lib/confidence'

interface FieldValueProps {
  field: ExtractedField
  readOnly: boolean
  saving: boolean
  onSave: (value: string) => Promise<unknown>
  /** Show the edit/confirm buttons even without hover (e.g. selected row). */
  showActions?: boolean
}

/** A value with inline editing, plus "mark as correct" for low-confidence values. */
export function FieldValue({ field, readOnly, saving, onSave, showActions = false }: FieldValueProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(field.value)
  const [error, setError] = useState<string | null>(null)
  const level = fieldLevel(field)

  const startEdit = () => {
    setDraft(field.value)
    setError(null)
    setEditing(true)
  }

  const save = async (value: string) => {
    if (!value.trim()) {
      setError('Value cannot be empty.')
      return
    }
    try {
      await onSave(value)
      setEditing(false)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    }
  }

  if (editing) {
    return (
      <form
        className="mt-1"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          void save(draft)
        }}
      >
        <div className="flex items-center gap-1">
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
            aria-label={`Edit ${field.label}`}
            className="h-8 min-w-0 flex-1 rounded-md border-0 px-2 text-sm ring-1 ring-slate-300 ring-inset focus:ring-2 focus:ring-indigo-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            aria-label="Save"
            className="flex size-8 items-center justify-center rounded-md bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? <Spinner className="size-3.5" /> : <Check className="size-4" />}
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            aria-label="Cancel"
            className="flex size-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
          >
            <X className="size-4" />
          </button>
        </div>
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </form>
    )
  }

  const wasChanged = field.corrected && field.originalValue !== null && field.originalValue !== field.value

  return (
    <div className="mt-0.5">
      <div className="flex items-start gap-1">
        <p className="min-w-0 flex-1 text-sm font-medium break-words text-slate-900 tabular-nums">{field.value}</p>
        {!readOnly && (
          <div
            className={clsx(
              'flex shrink-0 items-center gap-0.5 transition-opacity',
              showActions || level === 'low' ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100',
            )}
          >
            {level === 'low' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  void save(field.value)
                }}
                disabled={saving}
                title="Value is correct"
                aria-label={`Mark ${field.label} as correct`}
                className="flex size-7 items-center justify-center rounded-md text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
              >
                {saving ? <Spinner className="size-3.5" /> : <Check className="size-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                startEdit()
              }}
              title="Edit value"
              aria-label={`Edit ${field.label}`}
              className="flex size-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <Pencil className="size-3.5" />
            </button>
          </div>
        )}
      </div>
      {field.corrected && (
        <p className="mt-0.5 text-xs text-blue-700">
          {wasChanged ? (
            <>
              Corrected · was <span className="text-slate-500 line-through">{field.originalValue}</span>
            </>
          ) : (
            'Checked by reviewer'
          )}
        </p>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}
