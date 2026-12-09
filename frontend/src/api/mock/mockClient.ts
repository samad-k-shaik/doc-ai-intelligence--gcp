/**
 * In-memory stand-in for the FastAPI backend, so the UI runs before the backend exists.
 * Data resets on page reload.
 */
import { documentFields, meanConfidence, unverifiedLowFields } from '../../lib/fields'
import { isLowConfidence } from '../../lib/confidence'
import { ApiError, type ApiClient } from '../client'
import type { DocumentDetail, DocumentSummary, ExtractedField, SubDocument } from '../types'
import { findFixture, SAMPLE_FIXTURES, type SampleFixture } from './fixtures'
import { PIPELINE_PLANS, stageAt, type PipelineKind } from './pipeline'

interface MockRecord {
  doc: DocumentDetail
  pdfUrl: string
  /** Extraction results applied when a pipeline run finishes; `null` for files we have no data for. */
  fixture: SampleFixture | null
  run: { kind: PipelineKind; startedAt: number } | null
}

const LATENCY_MS = 250
const MAX_FILE_BYTES = 20 * 1024 * 1024

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const clone = <T>(value: T): T => structuredClone(value)

function toSummary(doc: DocumentDetail): DocumentSummary {
  const { subDocuments: _omit, ...summary } = doc
  return summary
}

/** Recomputes the summary numbers after extraction results or corrections change. */
function refreshSummary(doc: DocumentDetail): void {
  const refs = documentFields(doc)
  doc.overallConfidence = meanConfidence(refs.map((r) => r.field))
  doc.lowConfidenceCount = unverifiedLowFields(refs).length
  doc.documentTypes = doc.subDocuments.map((s) => s.label)
  doc.updatedAt = new Date().toISOString()
}

function allFields(subDocuments: SubDocument[]): ExtractedField[] {
  return documentFields({ subDocuments }).map((r) => r.field)
}

/** Simulates a better second pass: values that scored low come back above the threshold. */
function raiseLowScores(subDocuments: SubDocument[]): void {
  allFields(subDocuments).forEach((field, i) => {
    if (isLowConfidence(field.confidence)) field.confidence = 0.9 + (i % 7) / 100
  })
}

function finishRun(record: MockRecord, kind: PipelineKind): void {
  const { doc, fixture } = record
  const fresh = fixture ? clone(fixture.subDocuments) : []
  if (kind === 'reextract') raiseLowScores(fresh)
  doc.subDocuments = fresh
  doc.approvedAt = null
  refreshSummary(doc)

  if (kind === 'upload') {
    // The real pipeline retries extraction once on its own when scores are low.
    doc.attempts = doc.lowConfidenceCount > 0 ? 2 : 1
  } else {
    doc.attempts += 1
  }
  doc.status = doc.lowConfidenceCount > 0 ? 'needs_review' : 'completed'
}

/** Moves a record forward according to how much time has passed. */
function advance(record: MockRecord, now: number): void {
  if (!record.run) return
  const stage = stageAt(PIPELINE_PLANS[record.run.kind], now - record.run.startedAt)
  if (stage) {
    if (record.doc.status !== stage) {
      record.doc.status = stage
      record.doc.updatedAt = new Date(now).toISOString()
    }
    return
  }
  const { kind } = record.run
  record.run = null
  finishRun(record, kind)
}

function startRun(record: MockRecord, kind: PipelineKind): void {
  record.run = { kind, startedAt: Date.now() }
  advance(record, Date.now())
}

function findField(doc: DocumentDetail, fieldId: string): ExtractedField | undefined {
  return allFields(doc.subDocuments).find((f) => f.id === fieldId)
}

function sampleUrl(fixture: SampleFixture): string {
  return `${import.meta.env.BASE_URL}${fixture.pdfPath}`
}

function seed(): Map<string, MockRecord> {
  const records = new Map<string, MockRecord>()
  const uploadedAt = Date.now() - 2 * 60 * 60 * 1000

  for (const fixture of SAMPLE_FIXTURES) {
    const id = `doc-${fixture.fileName.replace(/\.pdf$/i, '').toLowerCase()}`
    const doc: DocumentDetail = {
      id,
      fileName: fixture.fileName,
      sizeBytes: fixture.sizeBytes,
      pageCount: fixture.pageCount,
      status: 'uploaded',
      documentTypes: [],
      overallConfidence: null,
      lowConfidenceCount: 0,
      attempts: 0,
      error: null,
      uploadedAt: new Date(uploadedAt).toISOString(),
      updatedAt: new Date(uploadedAt).toISOString(),
      approvedAt: null,
      subDocuments: [],
    }
    const record: MockRecord = { doc, pdfUrl: sampleUrl(fixture), fixture, run: null }
    finishRun(record, 'upload')
    doc.updatedAt = new Date(uploadedAt + 60_000).toISOString()
    records.set(id, record)
  }
  return records
}

export function createMockClient(): ApiClient {
  const records = seed()

  function get(id: string): MockRecord {
    const record = records.get(id)
    if (!record) throw new ApiError(404, 'Document not found.')
    advance(record, Date.now())
    return record
  }

  function assertIdle(record: MockRecord): void {
    if (record.run) throw new ApiError(409, 'This document is still being processed.')
    if (record.doc.approvedAt) throw new ApiError(409, 'This document is already approved.')
  }

  return {
    async listDocuments() {
      await delay(LATENCY_MS)
      const now = Date.now()
      return [...records.values()]
        .map((record) => {
          advance(record, now)
          return toSummary(clone(record.doc))
        })
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    },

    async getDocument(id) {
      await delay(LATENCY_MS)
      return clone(get(id).doc)
    },

    async getPdfUrl(id) {
      await delay(LATENCY_MS)
      return { url: get(id).pdfUrl, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() }
    },

    async uploadDocument(file) {
      await delay(LATENCY_MS * 2)
      if (file.size > MAX_FILE_BYTES) throw new ApiError(413, 'File is larger than 20 MB.')

      const now = new Date().toISOString()
      const doc: DocumentDetail = {
        id: `doc-${crypto.randomUUID().slice(0, 8)}`,
        fileName: file.name,
        sizeBytes: file.size,
        pageCount: null,
        status: 'uploaded',
        documentTypes: [],
        overallConfidence: null,
        lowConfidenceCount: 0,
        attempts: 0,
        error: null,
        uploadedAt: now,
        updatedAt: now,
        approvedAt: null,
        subDocuments: [],
      }
      const record: MockRecord = {
        doc,
        pdfUrl: URL.createObjectURL(file),
        fixture: findFixture(file.name) ?? null,
        run: null,
      }
      records.set(doc.id, record)

      try {
        const { countPdfPages } = await import('../../lib/pdf')
        doc.pageCount = await countPdfPages(file)
        startRun(record, 'upload')
      } catch {
        doc.status = 'failed'
        doc.error = "Couldn't read this PDF. It may be damaged or password-protected."
      }
      return toSummary(clone(doc))
    },

    async updateField(documentId, fieldId, update) {
      await delay(LATENCY_MS)
      const record = get(documentId)
      assertIdle(record)
      const field = findField(record.doc, fieldId)
      if (!field) throw new ApiError(404, 'Field not found.')

      const value = update.value.trim()
      if (!field.corrected) field.originalValue = field.value
      field.value = value
      field.corrected = true
      refreshSummary(record.doc)
      return clone(record.doc)
    },

    async reclassify(id) {
      await delay(LATENCY_MS)
      const record = get(id)
      assertIdle(record)
      startRun(record, 'reclassify')
      return toSummary(clone(record.doc))
    },

    async reextract(id) {
      await delay(LATENCY_MS)
      const record = get(id)
      assertIdle(record)
      startRun(record, 'reextract')
      return toSummary(clone(record.doc))
    },

    async approve(id) {
      await delay(LATENCY_MS)
      const record = get(id)
      assertIdle(record)
      if (record.doc.status === 'failed') throw new ApiError(409, 'A failed document cannot be approved.')
      record.doc.status = 'completed'
      record.doc.approvedAt = new Date().toISOString()
      record.doc.updatedAt = record.doc.approvedAt
      return toSummary(clone(record.doc))
    },
  }
}
