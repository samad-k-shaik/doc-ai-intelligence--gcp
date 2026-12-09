import type { DocumentDetail, DocumentSummary, FieldUpdate, PdfUrlResponse } from './types'

/** Everything the UI needs from the backend. Implemented by the HTTP client and the mock client. */
export interface ApiClient {
  listDocuments(): Promise<DocumentSummary[]>
  getDocument(id: string): Promise<DocumentDetail>
  getPdfUrl(id: string): Promise<PdfUrlResponse>
  uploadDocument(file: File): Promise<DocumentSummary>
  updateField(documentId: string, fieldId: string, update: FieldUpdate): Promise<DocumentDetail>
  reclassify(id: string): Promise<DocumentSummary>
  reextract(id: string): Promise<DocumentSummary>
  approve(id: string): Promise<DocumentSummary>
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}
