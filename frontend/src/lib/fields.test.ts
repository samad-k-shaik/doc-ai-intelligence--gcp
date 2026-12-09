import { describe, expect, it } from 'vitest'
import type { ExtractedField, SubDocument } from '../api/types'
import { groupBySection, meanConfidence, subDocumentFields, unverifiedLowFields } from './fields'

const field = (id: string, confidence: number, section: string | null = 'A', corrected = false): ExtractedField => ({
  id,
  key: id,
  label: id,
  section,
  value: id,
  normalizedValue: null,
  confidence,
  page: 1,
  box: null,
  corrected,
  originalValue: null,
})

const sub: SubDocument = {
  id: 'inv',
  type: 'tax_invoice',
  label: 'Tax Invoice',
  pages: [1],
  classifierConfidence: 0.97,
  confidence: 0.9,
  fields: [field('a', 0.95), field('b', 0.6, 'B'), field('c', 0.5, 'A', true)],
  tables: [
    {
      id: 't',
      label: 'Line items',
      columns: [
        { key: 'qty', label: 'Qty' },
        { key: 'rate', label: 'Rate' },
      ],
      rows: [{ id: 'r1', cells: { qty: field('q1', 0.7, null), rate: field('r1', 0.99, null) } }],
    },
  ],
}

describe('fields', () => {
  it('flattens key-value fields and table cells, in display order', () => {
    const refs = subDocumentFields(sub)
    expect(refs.map((r) => r.field.id)).toEqual(['a', 'b', 'c', 'q1', 'r1'])
    expect(refs[3].table).toEqual({ label: 'Line items', rowIndex: 0, columnLabel: 'Qty' })
  })

  it('counts low values that nobody has checked yet', () => {
    const low = unverifiedLowFields(subDocumentFields(sub)).map((r) => r.field.id)
    expect(low).toEqual(['b', 'q1']) // 'c' is low but corrected
  })

  it('groups by section keeping first-seen order', () => {
    expect(groupBySection(sub.fields).map((g) => [g.section, g.fields.map((f) => f.id)])).toEqual([
      ['A', ['a', 'c']],
      ['B', ['b']],
    ])
  })

  it('averages confidence', () => {
    expect(meanConfidence([])).toBeNull()
    expect(meanConfidence([field('x', 0.8), field('y', 1)])).toBeCloseTo(0.9)
  })
})
