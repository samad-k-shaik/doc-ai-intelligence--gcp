import type { SubDocument } from '../../types'
import trnCap0001 from './trn-cap-0001.json'

/** Extraction results for a synthetic sample PDF in public/samples/. */
export interface SampleFixture {
  fileName: string
  sizeBytes: number
  pageCount: number
  /** Path under public/, e.g. `samples/TRN-CAP-0001.pdf`. */
  pdfPath: string
  subDocuments: SubDocument[]
}

// A fixture without sub-documents is a placeholder (sample PDF not added yet), so it's skipped.
export const SAMPLE_FIXTURES: SampleFixture[] = [trnCap0001 as SampleFixture].filter((f) => f.subDocuments.length > 0)

export function findFixture(fileName: string): SampleFixture | undefined {
  return SAMPLE_FIXTURES.find((f) => f.fileName.toLowerCase() === fileName.toLowerCase())
}
