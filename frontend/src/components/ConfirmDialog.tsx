import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from './Button'
import { Spinner } from './Spinner'

interface ConfirmDialogProps {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  busy?: boolean
  /** Red confirm button for destructive actions. */
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}

/** Native <dialog>: focus trap, Escape to close, and backdrop come from the browser. */
export function ConfirmDialog({ open, title, children, confirmLabel, busy, danger, onConfirm, onClose }: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-slate-900 shadow-xl"
    >
      <div className="p-5">
        <h2 className="text-base font-semibold">{title}</h2>
        {children && <div className="mt-2 text-sm text-slate-600">{children}</div>}
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <Button onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
          {busy && <Spinner className="size-3.5" />}
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
