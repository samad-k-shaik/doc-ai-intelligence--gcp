import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useUploadDocument } from '../../hooks/queries'
import { validatePdf } from '../../lib/upload'
import { UploadsContext, type UploadItem } from './uploads-context'

/** Keeps this session's uploads alive while the user moves between pages. */
export function UploadsProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<UploadItem[]>([])
  const { mutateAsync: upload } = useUploadDocument()

  const update = useCallback((localId: string, patch: Partial<UploadItem>) => {
    setItems((list) => list.map((item) => (item.localId === localId ? { ...item, ...patch } : item)))
  }, [])

  const addFiles = useCallback(
    (files: File[]) => {
      const added = files.map((file) => {
        const error = validatePdf(file) ?? undefined
        const item: UploadItem = {
          localId: crypto.randomUUID(),
          fileName: file.name,
          sizeBytes: file.size,
          error,
          sending: !error,
        }
        return { item, file }
      })
      setItems((list) => [...added.map((a) => a.item), ...list])

      for (const { item, file } of added) {
        if (item.error) continue
        upload(file)
          .then((summary) => update(item.localId, { documentId: summary.id, sending: false }))
          .catch((err: unknown) =>
            update(item.localId, {
              sending: false,
              error: err instanceof Error ? err.message : 'Upload failed.',
            }),
          )
      }
    },
    [upload, update],
  )

  const clear = useCallback(() => setItems([]), [])
  const value = useMemo(() => ({ items, addFiles, clear }), [items, addFiles, clear])

  return <UploadsContext value={value}>{children}</UploadsContext>
}
