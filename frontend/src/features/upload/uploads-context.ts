import { createContext, useContext } from 'react'

export interface UploadItem {
  localId: string
  fileName: string
  sizeBytes: number
  /** Set once the backend accepted the file. */
  documentId?: string
  /** Validation or network error. */
  error?: string
  sending: boolean
}

export interface UploadsContextValue {
  items: UploadItem[]
  addFiles: (files: File[]) => void
  clear: () => void
}

export const UploadsContext = createContext<UploadsContextValue | null>(null)

export function useUploads(): UploadsContextValue {
  const value = useContext(UploadsContext)
  if (!value) throw new Error('useUploads must be used inside <UploadsProvider>')
  return value
}
