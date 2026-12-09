/**
 * Demo seed data: a synthetic 3-page trade bundle that runs through a simulated
 * pipeline in real time. It wraps any ApiClient (mock or real backend):
 * demo documents live only in this browser and are never sent to the backend.
 */
import { ApiError, type ApiClient } from '../client'
import { createRecordOps, newDocument, startRun, toSummary, clone, type MockRecord } from '../mock/engine'
import { SAMPLE_FIXTURES, type SampleFixture } from '../mock/fixtures'
import type { DocumentDetail, DocumentSummary } from '../types'
import { documentFields } from '../../lib/fields'
import { isLowConfidence } from '../../lib/confidence'

export const DEMO_ID = 'demo-trn-cap-0001'
const DEMO_FILE = 'TRN-CAP-0001.pdf'
const STORAGE_KEY = 'docai.demo.v1'

/** Demo documents use ids with this prefix; the backend must never issue such ids. */
export function isDemoId(id: string): boolean {
  return id.startsWith('demo-')
}

export interface DemoInfo {
  fileName: string
  pdfUrl: string
  pageCount: number
  documentTypes: string[]
  valueCount: number
  lowCount: number
}

export interface DemoControls {
  /** `null` when the build has no demo data. */
  info(): DemoInfo | null
  /** Adds the demo document (or starts it over) and runs it through the pipeline live. */
  run(): Promise<DocumentSummary>
  /** Removes all demo data from this browser. Real documents are not touched. */
  remove(): Promise<void>
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

interface Stored {
  /** Changes whenever the bundled demo data is regenerated, so stale saves are dropped. */
  fixtureKey: string
  doc: DocumentDetail
  run: MockRecord['run']
}

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null // blocked (e.g. privacy settings)
  }
}

export function withDemo(
  base: ApiClient,
  options: { storage?: KeyValueStorage | null; now?: () => number; latencyMs?: number } = {},
): ApiClient & { demo: DemoControls } {
  const storage = options.storage === undefined ? browserStorage() : options.storage
  const now = options.now ?? Date.now
  const fixture: SampleFixture | undefined = SAMPLE_FIXTURES.find((f) => f.fileName === DEMO_FILE)
  const fixtureKey = fixture ? `${fixture.sizeBytes}:${documentFields(fixture).length}` : ''
  const pdfUrl = fixture ? `${import.meta.env.BASE_URL}${fixture.pdfPath}` : ''

  const records = new Map<string, MockRecord>()

  function save(): void {
    try {
      const record = records.get(DEMO_ID)
      if (!record) storage?.removeItem(STORAGE_KEY)
      else storage?.setItem(STORAGE_KEY, JSON.stringify({ fixtureKey, doc: record.doc, run: record.run } satisfies Stored))
    } catch {
      // Storage full or blocked: the demo still works until the page is reloaded.
    }
  }

  function load(): void {
    if (!fixture) return
    try {
      const raw = storage?.getItem(STORAGE_KEY)
      if (!raw) return
      const stored = JSON.parse(raw) as Stored
      if (stored.fixtureKey !== fixtureKey || stored.doc?.id !== DEMO_ID) {
        storage?.removeItem(STORAGE_KEY)
        return
      }
      records.set(DEMO_ID, { doc: stored.doc, run: stored.run, fixture, pdfUrl })
    } catch {
      // Corrupt or unreadable save: start without demo data.
    }
  }

  load()
  const ops = createRecordOps(records, { latencyMs: options.latencyMs ?? 200, now, onChange: save })

  const demo: DemoControls = {
    info() {
      if (!fixture) return null
      const refs = documentFields(fixture)
      return {
        fileName: fixture.fileName,
        pdfUrl,
        pageCount: fixture.pageCount,
        documentTypes: fixture.subDocuments.map((s) => s.label),
        valueCount: refs.length,
        lowCount: refs.filter((r) => isLowConfidence(r.field.confidence)).length,
      }
    },

    async run() {
      if (!fixture) throw new ApiError(404, 'This build has no demo data.')
      const doc = newDocument({
        id: DEMO_ID,
        fileName: fixture.fileName,
        sizeBytes: fixture.sizeBytes,
        pageCount: fixture.pageCount,
        now: now(),
      })
      const record: MockRecord = { doc, pdfUrl, fixture, run: null }
      records.set(DEMO_ID, record)
      startRun(record, 'upload', now())
      save()
      return toSummary(clone(doc))
    },

    async remove() {
      records.clear()
      save()
    },
  }

  const route = <T>(id: string, demoCall: () => Promise<T>, baseCall: () => Promise<T>) =>
    isDemoId(id) ? demoCall() : baseCall()

  return {
    async listDocuments() {
      const [demoDocs, realDocs] = await Promise.all([ops.listDocuments(), base.listDocuments()])
      return [...demoDocs, ...realDocs].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    },
    getDocument: (id) => route(id, () => ops.getDocument(id), () => base.getDocument(id)),
    getPdfUrl: (id) => route(id, () => ops.getPdfUrl(id), () => base.getPdfUrl(id)),
    uploadDocument: (file) => base.uploadDocument(file),
    updateField: (documentId, fieldId, update) =>
      route(
        documentId,
        () => ops.updateField(documentId, fieldId, update),
        () => base.updateField(documentId, fieldId, update),
      ),
    reclassify: (id) => route(id, () => ops.reclassify(id), () => base.reclassify(id)),
    reextract: (id) => route(id, () => ops.reextract(id), () => base.reextract(id)),
    approve: (id) => route(id, () => ops.approve(id), () => base.approve(id)),
    demo,
  }
}
