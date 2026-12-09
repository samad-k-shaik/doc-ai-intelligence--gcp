import clsx from 'clsx'
import { Check, Copy, Download } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DocumentDetail, SubDocument } from '../../api/types'
import { Button } from '../../components/Button'
import { fileJson, jsonFileName, subDocumentJson } from '../../lib/extractionJson'

export interface JsonViewOptions {
  scope: 'document' | 'file'
  /** Include confidence, page, box and correction state for every value. */
  detailed: boolean
}

/** Extracted data as JSON, for the active document or the whole file, with copy and download. */
export function JsonView({
  doc,
  subDocument,
  options,
  onOptionsChange,
}: {
  doc: DocumentDetail
  subDocument: SubDocument
  /** Kept by the parent so they survive switching to Fields and back. */
  options: JsonViewOptions
  onOptionsChange: (options: JsonViewOptions) => void
}) {
  const { scope, detailed } = options
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')

  const text = useMemo(() => {
    const data = scope === 'file' ? fileJson(doc, { detailed }) : subDocumentJson(subDocument, { detailed })
    return JSON.stringify(data, null, 2)
  }, [doc, subDocument, scope, detailed])

  useEffect(() => {
    if (copy === 'idle') return
    const timer = setTimeout(() => setCopy('idle'), 2000)
    return () => clearTimeout(timer)
  }, [copy])

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopy('copied')
    } catch {
      setCopy('failed')
    }
  }

  const onDownload = () => {
    const url = URL.createObjectURL(new Blob([text + '\n'], { type: 'application/json' }))
    const link = globalThis.document.createElement('a')
    link.href = url
    link.download = jsonFileName(doc.fileName, scope === 'document' ? subDocument.type : undefined)
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const count = doc.subDocuments.length

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 px-3 py-2">
        <div className="flex rounded-md bg-slate-100 p-0.5 text-xs" role="radiogroup" aria-label="JSON scope">
          {(
            [
              ['document', subDocument.label],
              ['file', `Whole file (${count})`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              role="radio"
              aria-checked={scope === value}
              onClick={() => onOptionsChange({ ...options, scope: value })}
              className={clsx(
                'rounded px-2 py-1 font-medium whitespace-nowrap transition-colors',
                scope === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={detailed}
            onChange={(e) => onOptionsChange({ ...options, detailed: e.target.checked })}
            className="size-3.5 rounded border-slate-300 accent-indigo-600"
          />
          Confidence &amp; boxes
        </label>
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" onClick={onCopy} title="Copy JSON">
            {copy === 'copied' ? <Check aria-hidden className="size-3.5 text-emerald-600" /> : <Copy aria-hidden className="size-3.5" />}
            {copy === 'copied' ? 'Copied' : copy === 'failed' ? "Couldn't copy" : 'Copy'}
          </Button>
          <Button size="sm" onClick={onDownload} title="Download .json">
            <Download aria-hidden className="size-3.5" />
            Download
          </Button>
        </div>
      </div>
      <pre
        aria-label="Extracted data as JSON"
        className="min-h-0 flex-1 overflow-auto bg-slate-50 px-4 py-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-slate-700 [overflow-wrap:anywhere]"
      >
        <code>{highlight(text)}</code>
      </pre>
    </div>
  )
}

/** Minimal JSON syntax highlighting: keys, strings, numbers, true/false/null. */
function highlight(text: string): ReactNode[] {
  const token = /("(?:\\.|[^"\\])*")(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g
  const out: ReactNode[] = []
  let last = 0
  let match: RegExpExecArray | null
  while ((match = token.exec(text))) {
    const [whole, string, colon] = match
    if (match.index > last) out.push(text.slice(last, match.index))
    const key = out.length
    if (string) {
      out.push(
        <span key={key} className={colon ? 'text-indigo-700' : 'text-emerald-700'}>
          {string}
        </span>,
      )
      if (colon) out.push(colon)
    } else {
      out.push(
        <span key={key} className={/^[tfn]/.test(whole) ? 'text-amber-700' : 'text-sky-700'}>
          {whole}
        </span>,
      )
    }
    last = match.index + whole.length
  }
  out.push(text.slice(last))
  return out
}
