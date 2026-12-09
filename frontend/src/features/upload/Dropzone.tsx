import clsx from 'clsx'
import { CloudUpload } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'

export function Dropzone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [dragging, setDragging] = useState(false)
  // dragenter/dragleave fire for every child element; count them to know when we really left.
  const depth = useRef(0)

  const onDragEnter = (e: DragEvent) => {
    e.preventDefault()
    depth.current += 1
    setDragging(true)
  }
  const onDragLeave = (e: DragEvent) => {
    e.preventDefault()
    depth.current -= 1
    if (depth.current === 0) setDragging(false)
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    depth.current = 0
    setDragging(false)
    const files = [...e.dataTransfer.files]
    if (files.length) onFiles(files)
  }

  return (
    <label
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      className={clsx(
        'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors',
        'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-600',
        dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-white hover:border-slate-400',
      )}
    >
      <CloudUpload aria-hidden className={clsx('size-10', dragging ? 'text-indigo-500' : 'text-slate-400')} />
      <p className="mt-3 text-sm font-medium text-slate-900">
        Drag PDFs here, or <span className="text-indigo-600 underline-offset-2 hover:underline">browse files</span>
      </p>
      <p className="mt-1 text-xs text-slate-500">PDF only · up to 20 MB each · several files at once</p>
      <input
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          if (files.length) onFiles(files)
          e.target.value = '' // allow picking the same file again
        }}
      />
    </label>
  )
}
