import { describe, expect, it } from 'vitest'
import type { DocumentDetail, ExtractedField, SubDocument } from '../api/types'
import { fileJson, jsonFileName, subDocumentJson } from './extractionJson'

const field = (key: string, value: string, extra: Partial<ExtractedField> = {}): ExtractedField => ({
  id: `inv.${key}`,
  key,
  label: key,
  section: 'A',
  value,
  normalizedValue: null,
  confidence: 0.91234,
  page: 1,
  box: { x: 0.123456, y: 0.2, width: 0.1, height: 0.01 },
  corrected: false,
  originalValue: null,
  ...extra,
})

const invoice: SubDocument = {
  id: 'inv',
  type: 'tax_invoice',
  label: 'Tax Invoice',
  pages: [1],
  classifierConfidence: 0.97,
  confidence: 0.9349,
  fields: [
    field('invoice_number', 'CAP/2025-26/0727'),
    field('grand_total', 'Rs. 1,20,15,761.00', { normalizedValue: '12015761.00' }),
  ],
  tables: [
    {
      id: 'inv.items',
      label: 'Line items',
      columns: [
        { key: 'description', label: 'Description' },
        { key: 'quantity', label: 'Qty' },
      ],
      rows: [
        {
          id: 'inv.items.r1',
          cells: {
            description: field('description', 'Telecom Power Rectifier 2 kW, hot-swap'),
            quantity: field('quantity', '230', { corrected: true, originalValue: '220' }),
          },
        },
      ],
    },
  ],
}

describe('extraction JSON', () => {
  it('simple form maps keys to values, tables to rows', () => {
    expect(subDocumentJson(invoice, { detailed: false })).toEqual({
      documentType: 'tax_invoice',
      label: 'Tax Invoice',
      pages: [1],
      classifierConfidence: 0.97,
      confidence: 0.935,
      fields: { invoice_number: 'CAP/2025-26/0727', grand_total: 'Rs. 1,20,15,761.00' },
      tables: { items: [{ description: 'Telecom Power Rectifier 2 kW, hot-swap', quantity: '230' }] },
    })
  })

  it('detailed form keeps confidence, page, box and corrections', () => {
    const json = subDocumentJson(invoice, { detailed: true })
    expect(json.fields.grand_total).toEqual({
      value: 'Rs. 1,20,15,761.00',
      normalizedValue: '12015761.00',
      confidence: 0.912,
      page: 1,
      box: { x: 0.123, y: 0.2, width: 0.1, height: 0.01 },
      corrected: false,
      originalValue: null,
    })
    expect(json.tables.items[0].quantity).toMatchObject({ value: '230', corrected: true, originalValue: '220' })
  })

  it('whole-file form lists every document', () => {
    const doc = {
      fileName: 'TRN-CAP-0001.pdf',
      pageCount: 3,
      status: 'needs_review',
      overallConfidence: 0.93111,
      approvedAt: null,
      exportedAt: null,
      subDocuments: [invoice, { ...invoice, id: 'pl', type: 'packing_list', label: 'Packing List' }],
    } as unknown as DocumentDetail
    const json = fileJson(doc, { detailed: false })
    expect(json).toMatchObject({ fileName: 'TRN-CAP-0001.pdf', pageCount: 3, overallConfidence: 0.931, approved: false })
    expect(json.documents.map((d) => d.documentType)).toEqual(['tax_invoice', 'packing_list'])
  })

  it('names download files after the PDF', () => {
    expect(jsonFileName('TRN-CAP-0001.pdf', 'tax_invoice')).toBe('TRN-CAP-0001.tax_invoice.json')
    expect(jsonFileName('TRN-CAP-0001.PDF')).toBe('TRN-CAP-0001.json')
  })
})
