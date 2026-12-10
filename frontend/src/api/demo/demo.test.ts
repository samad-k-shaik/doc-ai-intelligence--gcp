import { describe, expect, it } from 'vitest'
import type { ApiClient } from '../client'
import type { DocumentDetail, DocumentSummary } from '../types'
import { DEMO_ID, isDemoId, withDemo } from './demo'

const realDoc: DocumentSummary = {
  id: 'doc-real',
  fileName: 'real.pdf',
  sizeBytes: 100,
  pageCount: 1,
  status: 'completed',
  documentTypes: [],
  overallConfidence: 0.9,
  lowConfidenceCount: 0,
  attempts: 1,
  error: null,
  uploadedAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  approvedAt: null,
  exportedAt: null,
}

/** Backend stub that records which methods were called. */
function fakeBase() {
  const calls: string[] = []
  const notExpected = (name: string) => async () => {
    calls.push(name)
    return { ...realDoc, subDocuments: [] } as DocumentDetail
  }
  const base: ApiClient = {
    listDocuments: async () => {
      calls.push('listDocuments')
      return [realDoc]
    },
    getDocument: notExpected('getDocument'),
    getPdfUrl: async () => {
      calls.push('getPdfUrl')
      return { url: 'https://example.test/real.pdf', expiresAt: '' }
    },
    uploadDocument: notExpected('uploadDocument'),
    updateField: notExpected('updateField'),
    reclassify: notExpected('reclassify'),
    reextract: notExpected('reextract'),
    approve: notExpected('approve'),
  }
  return { base, calls }
}

function memoryStorage() {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

function setup(storage = memoryStorage()) {
  let time = Date.parse('2026-12-09T10:00:00Z')
  const { base, calls } = fakeBase()
  const api = withDemo(base, { storage, now: () => time, latencyMs: 0 })
  return { api, calls, storage, tick: (ms: number) => (time += ms), now: () => time }
}

describe('demo seed data', () => {
  it('has the recreated TRN-CAP-0001 bundle with two values below 85%', () => {
    const info = setup().api.demo.info()
    expect(info).toMatchObject({ fileName: 'TRN-CAP-0001.pdf', pageCount: 3, lowCount: 2 })
    expect(info?.documentTypes).toEqual(['Tax Invoice', 'Packing List', 'House Air Waybill'])
    expect(info?.valueCount).toBeGreaterThan(100)
  })

  it('starts with only the real documents', async () => {
    const { api } = setup()
    expect((await api.listDocuments()).map((d) => d.id)).toEqual(['doc-real'])
  })

  it('runs through the pipeline in real time and ends in "needs review"', async () => {
    const { api, tick } = setup()
    await api.demo.run()
    expect((await api.getDocument(DEMO_ID)).status).toBe('uploaded')

    tick(3000)
    expect((await api.getDocument(DEMO_ID)).status).toBe('classifying')

    tick(10_000)
    const doc = await api.getDocument(DEMO_ID)
    expect(doc.status).toBe('needs_review')
    expect(doc.lowConfidenceCount).toBe(2)
    expect(doc.attempts).toBe(2)
    expect(doc.subDocuments.flatMap((s) => s.fields).every((f) => f.box)).toBe(true)
  })

  it('keeps demo calls away from the backend', async () => {
    const { api, calls, tick } = setup()
    await api.demo.run()
    tick(20_000)
    await api.updateField(DEMO_ID, 'awb.mawb_number', { value: '659-17646160' })
    await api.approve(DEMO_ID)
    expect(calls).toEqual([])

    await api.getPdfUrl('doc-real')
    expect(calls).toEqual(['getPdfUrl'])
  })

  it('survives a reload until it is deleted', async () => {
    const storage = memoryStorage()
    const first = setup(storage)
    await first.api.demo.run()
    first.tick(20_000)
    await first.api.updateField(DEMO_ID, 'awb.mawb_number', { value: '659-17646160' })

    const reloaded = setup(storage)
    const doc = await reloaded.api.getDocument(DEMO_ID)
    expect(doc.lowConfidenceCount).toBe(1)

    await reloaded.api.demo.remove()
    expect(storage.data.size).toBe(0)
    expect((await reloaded.api.listDocuments()).map((d) => d.id)).toEqual(['doc-real'])
    expect((await setup(storage).api.listDocuments()).some((d) => isDemoId(d.id))).toBe(false)
  })

  it('"run again" starts over and drops corrections', async () => {
    const { api, tick } = setup()
    await api.demo.run()
    tick(20_000)
    await api.updateField(DEMO_ID, 'awb.mawb_number', { value: 'changed' })
    await api.demo.run()
    tick(20_000)
    const doc = await api.getDocument(DEMO_ID)
    expect(doc.lowConfidenceCount).toBe(2)
    expect(doc.subDocuments.flatMap((s) => s.fields).some((f) => f.corrected)).toBe(false)
  })

  it('ignores a corrupt save', async () => {
    const storage = memoryStorage()
    storage.setItem('docai.demo.v1', '{not json')
    const { api } = setup(storage)
    expect((await api.listDocuments()).map((d) => d.id)).toEqual(['doc-real'])
  })
})
