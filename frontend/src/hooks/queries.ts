import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { DocumentDetail, DocumentSummary } from '../api/types'
import { isProcessing } from '../lib/status'

/** How often to re-check status while something is processing. */
const POLL_MS = 1500

export const queryKeys = {
  documents: ['documents'] as const,
  document: (id: string) => ['documents', id] as const,
  // Kept outside the `documents` prefix so refreshing a document doesn't fetch
  // a new signed URL (which would make the viewer reload the PDF).
  pdfUrl: (id: string) => ['pdf-url', id] as const,
}

export function useDocuments() {
  return useQuery({
    queryKey: queryKeys.documents,
    queryFn: () => api.listDocuments(),
    refetchInterval: (query) => (query.state.data?.some((d) => isProcessing(d.status)) ? POLL_MS : false),
  })
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: queryKeys.document(id),
    queryFn: () => api.getDocument(id),
    refetchInterval: (query) => (query.state.data && isProcessing(query.state.data.status) ? POLL_MS : false),
  })
}

export function usePdfUrl(id: string) {
  return useQuery({
    queryKey: queryKeys.pdfUrl(id),
    queryFn: () => api.getPdfUrl(id),
    // Signed URLs last ~15 minutes; refresh well before they expire.
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  })
}

/** Keeps the list and the detail cache in step after an action returns a summary. */
function useApplySummary() {
  const queryClient = useQueryClient()
  return (summary: DocumentSummary) => {
    queryClient.setQueryData<DocumentSummary[]>(queryKeys.documents, (list) => {
      if (!list) return list
      return list.some((d) => d.id === summary.id)
        ? list.map((d) => (d.id === summary.id ? summary : d))
        : [summary, ...list]
    })
    void queryClient.invalidateQueries({ queryKey: queryKeys.documents })
  }
}

export function useUploadDocument() {
  const applySummary = useApplySummary()
  return useMutation({
    mutationFn: (file: File) => api.uploadDocument(file),
    onSuccess: applySummary,
  })
}

type DocumentAction = 'reclassify' | 'reextract' | 'approve'

export function useDocumentAction(id: string, action: DocumentAction) {
  const applySummary = useApplySummary()
  return useMutation({
    mutationFn: () => api[action](id),
    onSuccess: applySummary,
  })
}

export function useUpdateField(documentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ fieldId, value }: { fieldId: string; value: string }) =>
      api.updateField(documentId, fieldId, { value }),
    onSuccess: (detail: DocumentDetail) => {
      queryClient.setQueryData(queryKeys.document(documentId), detail)
      void queryClient.invalidateQueries({ queryKey: queryKeys.documents, exact: true })
    },
  })
}
