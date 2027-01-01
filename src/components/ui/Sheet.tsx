import { useId, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import type { SyntheticEvent } from 'react'
import { IconButton } from './IconButton.tsx'

interface SheetProps {
  children: ReactNode
  /** Forms keep the sheet open on outside clicks so typed data is not lost. */
  dismissOnBackdrop?: boolean
  headerAction?: ReactNode
  onClose: () => void
  /** `large` turns the title into the main content, as in an event detail. */
  size?: 'default' | 'large'
  title: string
  titleHidden?: boolean
}

let openSheetCount = 0

function lockPageScroll(): () => void {
  openSheetCount += 1
  document.documentElement.style.overflow = 'hidden'

  return () => {
    openSheetCount -= 1
    if (openSheetCount === 0) document.documentElement.style.overflow = ''
  }
}

/** Mounted means open. Closing restores focus to the control that opened it. */
export function Sheet({
  children,
  dismissOnBackdrop = false,
  headerAction,
  onClose,
  size = 'default',
  title,
  titleHidden = false,
}: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const previousFocus = document.activeElement
    const unlockPageScroll = lockPageScroll()

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }

    const prefersKeyboard = window.matchMedia?.('(pointer: fine)').matches ?? true
    const initialFocus =
      (prefersKeyboard
        ? dialog.querySelector<HTMLElement>('[data-initial-focus]')
        : null) ?? dialog.querySelector<HTMLElement>('[data-sheet-title]')
    initialFocus?.focus()

    return () => {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
      unlockPageScroll()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    // React also delivers cancel events from nested dialogs.
    if (event.target !== event.currentTarget) return
    event.preventDefault()
    onClose()
  }

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (dismissOnBackdrop && event.target === event.currentTarget) onClose()
  }

  return (
    <dialog
      aria-labelledby={titleId}
      className="sheet fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-panel border-0 bg-surface p-0 text-ink shadow-overlay sm:left-auto sm:right-0 sm:top-0 sm:h-dvh sm:max-h-none sm:w-[30rem] sm:rounded-none"
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      ref={dialogRef}
    >
      <div className="flex max-h-[92dvh] flex-col pt-0 sm:h-full sm:max-h-none sm:pt-[var(--safe-area-inset-top)]">
        <div
          className={`flex shrink-0 justify-between gap-3 px-5 pb-2 pt-4 sm:px-6 ${size === 'large' ? 'items-start' : 'items-center'}`}
        >
          <h2
            className={
              titleHidden
                ? 'sr-only'
                : `min-w-0 break-words font-semibold text-ink outline-none ${size === 'large' ? 'pt-1.5 text-title leading-8' : 'text-lg'}`
            }
            data-sheet-title
            id={titleId}
            tabIndex={-1}
          >
            {title}
          </h2>
          <div className="ml-auto flex items-center gap-1">
            {headerAction}
            <IconButton className="-mr-2" icon="close" label="Cerrar" onClick={onClose} />
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 pb-[calc(1.25rem+var(--safe-area-inset-bottom))] sm:px-6 [&>*]:shrink-0 [&>button]:self-start [&>form]:flex [&>form]:grow [&>form]:flex-col">
          {children}
        </div>
      </div>
    </dialog>
  )
}

/** Stays at the bottom edge of the sheet, also when the content is short. */
export function SheetFooter({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none sticky bottom-[calc(-1.25rem-var(--safe-area-inset-bottom))] z-10 -mx-5 -mb-[calc(1.25rem+var(--safe-area-inset-bottom))] !mt-auto pt-6 sm:-mx-6">
      <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-5 pb-[calc(0.875rem+var(--safe-area-inset-bottom))] pt-3.5 sm:px-6">
        {children}
      </div>
    </div>
  )
}
