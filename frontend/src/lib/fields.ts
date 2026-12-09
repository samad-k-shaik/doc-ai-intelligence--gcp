import type { DocumentDetail, ExtractedField, SubDocument } from '../api/types'
import { fieldLevel } from './confidence'

export interface FieldRef {
  field: ExtractedField
  subDocument: SubDocument
  /** Set for table cells. */
  table?: { label: string; rowIndex: number; columnLabel: string }
}

/** Every value in a sub-document: key-value fields first, then table cells row by row. */
export function subDocumentFields(subDocument: SubDocument): FieldRef[] {
  const refs: FieldRef[] = subDocument.fields.map((field) => ({ field, subDocument }))
  for (const table of subDocument.tables) {
    table.rows.forEach((row, rowIndex) => {
      for (const column of table.columns) {
        const field = row.cells[column.key]
        if (field) {
          refs.push({ field, subDocument, table: { label: table.label, rowIndex, columnLabel: column.label } })
        }
      }
    })
  }
  return refs
}

export function documentFields(document: Pick<DocumentDetail, 'subDocuments'>): FieldRef[] {
  return document.subDocuments.flatMap(subDocumentFields)
}

export function unverifiedLowFields(refs: FieldRef[]): FieldRef[] {
  return refs.filter((ref) => fieldLevel(ref.field) === 'low')
}

export function meanConfidence(fields: ExtractedField[]): number | null {
  if (fields.length === 0) return null
  return fields.reduce((sum, f) => sum + f.confidence, 0) / fields.length
}

/** Groups fields by section, keeping the order in which sections first appear. */
export function groupBySection(fields: ExtractedField[]): Array<{ section: string; fields: ExtractedField[] }> {
  const groups = new Map<string, ExtractedField[]>()
  for (const field of fields) {
    const section = field.section ?? 'Other'
    const list = groups.get(section)
    if (list) list.push(field)
    else groups.set(section, [field])
  }
  return [...groups].map(([section, list]) => ({ section, fields: list }))
}
