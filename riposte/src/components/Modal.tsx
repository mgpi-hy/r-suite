import { useEffect, useRef, type ReactNode } from 'react'

/** A native <dialog>, styled like the shell's: Esc closes, focus returns. */
export function Modal({ title, isOpen, onClose, children }: { title: string; isOpen: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (isOpen && !d.open) d.showModal()
    if (!isOpen && d.open) d.close()
  }, [isOpen])
  return (
    <dialog ref={ref} className="tui-dialog rp-modal" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="tui-dialog-heading">
        <h2>{title}</h2>
        <button type="button" onClick={onClose}>[esc / close]</button>
      </div>
      <div className="tui-dialog-body">{isOpen && children}</div>
    </dialog>
  )
}
