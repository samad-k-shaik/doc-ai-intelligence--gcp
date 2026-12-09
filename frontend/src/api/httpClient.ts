import { ApiError, type ApiClient } from './client'
import type { DocumentDetail, DocumentSummary, PdfUrlResponse } from './types'

export function createHttpClient(baseUrl: string): ApiClient {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${baseUrl}${path}`, init)
    } catch {
      throw new ApiError(0, `Can't reach the server at ${baseUrl || 'the configured URL'}.`)
    }
    if (!response.ok) {
      let message = response.statusText || `Request failed (${response.status})`
      try {
        // FastAPI errors look like {"detail": "..."}.
        const body: unknown = await response.json()
        if (body && typeof body === 'object' && 'detail' in body && typeof body.detail === 'string') {
          message = body.detail
        }
      } catch {
        // Body was not JSON; keep the status text.
      }
      throw new ApiError(response.status, message)
    }
    return (await response.json()) as T
  }

  const json = (method: string, body?: unknown): RequestInit => ({
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  return {
    listDocuments: () => request<DocumentSummary[]>('/documents'),
    getDocument: (id) => request<DocumentDetail>(`/documents/${encodeURIComponent(id)}`),
    getPdfUrl: (id) => request<PdfUrlResponse>(`/documents/${encodeURIComponent(id)}/pdf-url`),
    uploadDocument: (file) => {
      const form = new FormData()
      form.append('file', file)
      return request<DocumentSummary>('/documents', { method: 'POST', body: form })
    },
    updateField: (documentId, fieldId, update) =>
      request<DocumentDetail>(
        `/documents/${encodeURIComponent(documentId)}/fields/${encodeURIComponent(fieldId)}`,
        json('PATCH', update),
      ),
    reclassify: (id) => request<DocumentSummary>(`/documents/${encodeURIComponent(id)}/reclassify`, json('POST')),
    reextract: (id) => request<DocumentSummary>(`/documents/${encodeURIComponent(id)}/reextract`, json('POST')),
    approve: (id) => request<DocumentSummary>(`/documents/${encodeURIComponent(id)}/approve`, json('POST')),
  }
}
