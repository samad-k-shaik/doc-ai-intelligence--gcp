/**
 * In-memory stand-in for the FastAPI backend, so the UI runs before the backend exists.
 * Starts empty (sample data lives in the Demo tab) and resets on page reload.
 */
import { ApiError, type ApiClient } from '../client'
import { clone, createRecordOps, delay, newDocument, startRun, toSummary, type MockRecord } from './engine'
import { findFixture } from './fixtures'

const LATENCY_MS = 250
const MAX_FILE_BYTES = 20 * 1024 * 1024

export function createMockClient(): ApiClient {
  const records = new Map<string, MockRecord>()
  const ops = createRecordOps(records, { latencyMs: LATENCY_MS })

  return {
    ...ops,

    async uploadDocument(file) {
      await delay(LATENCY_MS * 2)
      if (file.size > MAX_FILE_BYTES) throw new ApiError(413, 'File is larger than 20 MB.')

      const doc = newDocument({
        id: `doc-${crypto.randomUUID().slice(0, 8)}`,
        fileName: file.name,
        sizeBytes: file.size,
        pageCount: null,
        now: Date.now(),
      })
      // Uploading a bundled sample (e.g. TRN-CAP-0001.pdf) gives its full extraction results.
      const record: MockRecord = { doc, pdfUrl: URL.createObjectURL(file), fixture: findFixture(file.name) ?? null, run: null }
      records.set(doc.id, record)

      try {
        const { countPdfPages } = await import('../../lib/pdf')
        doc.pageCount = await countPdfPages(file)
        startRun(record, 'upload', Date.now())
      } catch {
        doc.status = 'failed'
        doc.error = "Couldn't read this PDF. It may be damaged or password-protected."
      }
      return toSummary(clone(doc))
    },
  }
}
