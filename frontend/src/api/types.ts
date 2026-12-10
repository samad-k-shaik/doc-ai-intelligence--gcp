/**
 * API contract between the UI and the FastAPI backend.
 * Keep in sync with docs/api-contract.md.
 */

/** Pipeline stages, in order, followed by the three final states. */
export type DocumentStatus =
  | 'uploaded'
  | 'splitting'
  | 'classifying'
  | 'extracting'
  | 'scoring'
  | 'completed'
  | 'needs_review'
  | 'failed'

/**
 * Position of a value on its page.
 * Normalized 0–1 with the origin at the top-left corner of the page
 * (same coordinate system as Document AI `normalizedVertices`).
 */
export interface BoundingBox {
  x: number
  y: number
  width: number
  height: number
}

export interface ExtractedField {
  id: string
  /** Machine name from the extractor schema, e.g. `invoice_number`. */
  key: string
  /** Human label shown in the UI, e.g. `Invoice No.`. */
  label: string
  /** Group heading, e.g. `Invoice details`. `null` for table cells. */
  section: string | null
  /** Text exactly as printed in the document (e.g. `1,20,15,761.00`). */
  value: string
  /** Optional normalized form (e.g. `12015761.00`, `2026-01-20`). */
  normalizedValue: string | null
  /** 0–1. */
  confidence: number
  /** 1-based page number in the ORIGINAL uploaded PDF. */
  page: number | null
  box: BoundingBox | null
  /** True once a person has corrected or confirmed the value. */
  corrected: boolean
  /** Value before the first correction, otherwise `null`. */
  originalValue: string | null
}

export interface TableColumn {
  key: string
  label: string
  align?: 'left' | 'right'
}

export interface TableRow {
  id: string
  /** Keyed by column key. Missing keys mean the cell was not found. */
  cells: Record<string, ExtractedField>
}

/** Repeating data such as invoice line items or freight charges. */
export interface LineItemTable {
  id: string
  label: string
  columns: TableColumn[]
  rows: TableRow[]
}

/** One logical document found inside the uploaded PDF (e.g. the invoice on page 1). */
export interface SubDocument {
  id: string
  /** Classifier label, e.g. `tax_invoice`. */
  type: string
  /** Human label, e.g. `Tax Invoice`. */
  label: string
  /** 1-based pages of the original PDF that belong to this document. */
  pages: number[]
  /** 0–1, from the classifier. */
  classifierConfidence: number
  /** 0–1, mean of all extracted values in this document. */
  confidence: number
  fields: ExtractedField[]
  tables: LineItemTable[]
}

export interface DocumentSummary {
  id: string
  fileName: string
  sizeBytes: number
  /** Known after the split step. */
  pageCount: number | null
  status: DocumentStatus
  /** Labels of the document types found, e.g. `["Tax Invoice", "Packing List"]`. */
  documentTypes: string[]
  /** 0–1, mean over all values. `null` until scoring is done. */
  overallConfidence: number | null
  /** Values below the threshold that nobody has checked yet. */
  lowConfidenceCount: number
  /** Extraction runs so far. The pipeline retries once automatically. */
  attempts: number
  /** Set when `status` is `failed`. */
  error: string | null
  /** ISO 8601 timestamps. */
  uploadedAt: string
  updatedAt: string
  approvedAt: string | null
  /** When these values were last written to BigQuery; `null` if not yet, or changed since. */
  exportedAt: string | null
}

export interface DocumentDetail extends DocumentSummary {
  subDocuments: SubDocument[]
}

export interface PdfUrlResponse {
  /** Short-lived signed GCS URL for the original PDF. */
  url: string
  expiresAt: string
}

export interface FieldUpdate {
  /** New value. Sending the current value marks the field as verified. */
  value: string
}
