/**
 * Simulated backend shared by the mock client and the demo layer:
 * document records, the time-based pipeline, corrections and approval.
 */
import { isLowConfidence } from '../../lib/confidence'
import { documentFields, meanConfidence, unverifiedLowFields } from '../../lib/fields'
import { ApiError, type ApiClient } from '../client'
import type { DocumentDetail, DocumentSummary, ExtractedField, SubDocument } from '../types'
import type { SampleFixture } from './fixtures'
import { PIPELINE_PLANS, stageAt, type PipelineKind } from './pipeline'

export interface MockRecord {
  doc: DocumentDetail
  pdfUrl: string
  /** Extraction results applied when a pipeline run finishes; `null` for files we have no data for. */
  fixture: SampleFixture | null
  run: { kind: PipelineKind; startedAt: number } | null
}

export type RecordOps = Omit<ApiClient, 'uploadDocument'>

export const clone = <T>(value: T): T => structuredClone(value)
export const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function newDocument(init: {
  id: string
  fileName: string
  sizeBytes: number
  pageCount: number | null
  now: number
}): DocumentDetail {
  const at = new Date(init.now).toISOString()
  return {
    id: init.id,
    fileName: init.fileName,
    sizeBytes: init.sizeBytes,
    pageCount: init.pageCount,
    status: 'uploaded',
    documentTypes: [],
    overallConfidence: null,
    lowConfidenceCount: 0,
    attempts: 0,
    error: null,
    uploadedAt: at,
    updatedAt: at,
    approvedAt: null,
    exportedAt: null,
    subDocuments: [],
  }
}

export function toSummary(doc: DocumentDetail): DocumentSummary {
  const { subDocuments: _omit, ...summary } = doc
  return summary
}

/** Recomputes the summary numbers after extraction results or corrections change. */
function refreshSummary(doc: DocumentDetail, now: number): void {
  const refs = documentFields(doc)
  doc.overallConfidence = meanConfidence(refs.map((r) => r.field))
  doc.lowConfidenceCount = unverifiedLowFields(refs).length
  doc.documentTypes = doc.subDocuments.map((s) => s.label)
  doc.updatedAt = new Date(now).toISOString()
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

function finishRun(record: MockRecord, kind: PipelineKind, now: number): void {
  const { doc, fixture } = record
  const fresh = fixture ? clone(fixture.subDocuments) : []
  if (kind === 'reextract') raiseLowScores(fresh)
  doc.subDocuments = fresh
  doc.approvedAt = null
  refreshSummary(doc, now)

  if (kind === 'upload') {
    // The real pipeline retries extraction once on its own when scores are low.
    doc.attempts = doc.lowConfidenceCount > 0 ? 2 : 1
  } else {
    doc.attempts += 1
  }
  doc.status = doc.lowConfidenceCount > 0 ? 'needs_review' : 'completed'
  // Like the real pipeline: a document that completes on its own is written to BigQuery then.
  doc.exportedAt = doc.status === 'completed' ? new Date(now).toISOString() : null
}

/** Moves a record forward according to how much time has passed. Returns true if it changed. */
export function advance(record: MockRecord, now: number): boolean {
  if (!record.run) return false
  const stage = stageAt(PIPELINE_PLANS[record.run.kind], now - record.run.startedAt)
  if (stage) {
    if (record.doc.status === stage) return false
    record.doc.status = stage
    record.doc.updatedAt = new Date(now).toISOString()
    return true
  }
  const { kind } = record.run
  record.run = null
  finishRun(record, kind, now)
  return true
}

export function startRun(record: MockRecord, kind: PipelineKind, now: number): void {
  record.run = { kind, startedAt: now }
  advance(record, now)
}

/**
 * Per-document operations over a set of records (everything except upload).
 * `onChange` runs after any change, e.g. to persist the records.
 */
export function createRecordOps(
  records: Map<string, MockRecord>,
  options: { latencyMs: number; now?: () => number; onChange?: () => void },
): RecordOps {
  const now = options.now ?? Date.now
  const changed = () => options.onChange?.()

  function get(id: string): MockRecord {
    const record = records.get(id)
    if (!record) throw new ApiError(404, 'Document not found.')
    if (advance(record, now())) changed()
    return record
  }

  function assertIdle(record: MockRecord): void {
    if (record.run) throw new ApiError(409, 'This document is still being processed.')
    if (record.doc.approvedAt) throw new ApiError(409, 'This document is already approved.')
  }

  function rerun(id: string, kind: PipelineKind): DocumentSummary {
    const record = get(id)
    assertIdle(record)
    startRun(record, kind, now())
    changed()
    return toSummary(clone(record.doc))
  }

  return {
    async listDocuments() {
      await delay(options.latencyMs)
      const t = now()
      let any = false
      const list = [...records.values()].map((record) => {
        any = advance(record, t) || any
        return toSummary(clone(record.doc))
      })
      if (any) changed()
      return list.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    },

    async getDocument(id) {
      await delay(options.latencyMs)
      return clone(get(id).doc)
    },

    async getPdfUrl(id) {
      await delay(options.latencyMs)
      return { url: get(id).pdfUrl, expiresAt: new Date(now() + 15 * 60_000).toISOString() }
    },

    async updateField(documentId, fieldId, update) {
      await delay(options.latencyMs)
      const record = get(documentId)
      assertIdle(record)
      const field = allFields(record.doc.subDocuments).find((f) => f.id === fieldId)
      if (!field) throw new ApiError(404, 'Field not found.')

      if (!field.corrected) field.originalValue = field.value
      field.value = update.value.trim()
      field.corrected = true
      record.doc.exportedAt = null
      refreshSummary(record.doc, now())
      changed()
      return clone(record.doc)
    },

    async reclassify(id) {
      await delay(options.latencyMs)
      return rerun(id, 'reclassify')
    },

    async reextract(id) {
      await delay(options.latencyMs)
      return rerun(id, 'reextract')
    },

    async approve(id) {
      await delay(options.latencyMs)
      const record = get(id)
      assertIdle(record)
      if (record.doc.status === 'failed') throw new ApiError(409, 'A failed document cannot be approved.')
      record.doc.status = 'completed'
      record.doc.approvedAt = new Date(now()).toISOString()
      record.doc.updatedAt = record.doc.approvedAt
      record.doc.exportedAt ??= record.doc.approvedAt
      changed()
      return toSummary(clone(record.doc))
    },
  }
}
