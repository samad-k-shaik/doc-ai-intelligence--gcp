import type { DocumentDetail, ExtractedField, LineItemTable, SubDocument } from '../api/types'

/** Detailed form of one value: everything the review screen knows about it. */
export interface DetailedValue {
  value: string
  normalizedValue: string | null
  confidence: number
  page: number | null
  box: ExtractedField['box']
  corrected: boolean
  originalValue: string | null
}

type JsonValue = string | DetailedValue

export interface SubDocumentJson {
  documentType: string
  label: string
  pages: number[]
  classifierConfidence: number
  confidence: number
  fields: Record<string, JsonValue>
  tables: Record<string, Array<Record<string, JsonValue>>>
}

export interface FileJson {
  fileName: string
  pageCount: number | null
  status: DocumentDetail['status']
  overallConfidence: number | null
  approved: boolean
  documents: SubDocumentJson[]
}

export interface JsonOptions {
  /** Include confidence, page, box and correction state for every value. */
  detailed: boolean
}

const round = (n: number) => Math.round(n * 1000) / 1000

function valueOf(field: ExtractedField, { detailed }: JsonOptions): JsonValue {
  if (!detailed) return field.value
  return {
    value: field.value,
    normalizedValue: field.normalizedValue,
    confidence: round(field.confidence),
    page: field.page,
    box: field.box && {
      x: round(field.box.x),
      y: round(field.box.y),
      width: round(field.box.width),
      height: round(field.box.height),
    },
    corrected: field.corrected,
    originalValue: field.originalValue,
  }
}

/** `inv.items` → `items`, so table keys read like field keys. */
function tableKey(table: LineItemTable): string {
  return table.id.split('.').pop() || table.id
}

/** Extracted data of one document (e.g. the tax invoice), with corrections applied. */
export function subDocumentJson(sub: SubDocument, options: JsonOptions): SubDocumentJson {
  const fields: SubDocumentJson['fields'] = {}
  for (const field of sub.fields) fields[field.key] = valueOf(field, options)

  const tables: SubDocumentJson['tables'] = {}
  for (const table of sub.tables) {
    tables[tableKey(table)] = table.rows.map((row) => {
      const out: Record<string, JsonValue> = {}
      for (const column of table.columns) {
        const cell = row.cells[column.key]
        if (cell) out[column.key] = valueOf(cell, options)
      }
      return out
    })
  }

  return {
    documentType: sub.type,
    label: sub.label,
    pages: sub.pages,
    classifierConfidence: round(sub.classifierConfidence),
    confidence: round(sub.confidence),
    fields,
    tables,
  }
}

/** Extracted data of every document in the uploaded PDF. */
export function fileJson(doc: DocumentDetail, options: JsonOptions): FileJson {
  return {
    fileName: doc.fileName,
    pageCount: doc.pageCount,
    status: doc.status,
    overallConfidence: doc.overallConfidence === null ? null : round(doc.overallConfidence),
    approved: Boolean(doc.approvedAt),
    documents: doc.subDocuments.map((sub) => subDocumentJson(sub, options)),
  }
}

/** File name for a download, e.g. `TRN-CAP-0001.tax_invoice.json` or `TRN-CAP-0001.json`. */
export function jsonFileName(pdfName: string, documentType?: string): string {
  const base = pdfName.replace(/\.pdf$/i, '')
  return documentType ? `${base}.${documentType}.json` : `${base}.json`
}
