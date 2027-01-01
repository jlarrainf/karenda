import { useState } from 'react'
import { copyTextToClipboard } from '../../lib/browser/clipboard.ts'
import { Button } from './Button.tsx'

interface CopyFieldProps {
  copiedMessage: string
  copyLabel: string
  /** Shown until the value is copied. */
  hint?: string
  /** `code` shows a short value large enough to type it on another device. */
  size?: 'code' | 'text'
  value: string
}

type CopyStatus = 'copied' | 'error' | 'idle'

export function CopyField({
  copiedMessage,
  copyLabel,
  hint,
  size = 'text',
  value,
}: CopyFieldProps) {
  const [status, setStatus] = useState<CopyStatus>('idle')
  const message =
    status === 'copied'
      ? copiedMessage
      : status === 'error'
        ? 'No se pudo copiar automáticamente. Selecciónalo y cópialo manualmente.'
        : hint

  const handleCopy = async () => {
    try {
      await copyTextToClipboard(value)
      setStatus('copied')
    } catch {
      setStatus('error')
    }
  }

  return (
    <div>
      <div
        className={
          size === 'code'
            ? 'space-y-3'
            : 'flex flex-col gap-2 sm:flex-row sm:items-stretch'
        }
      >
        <code
          className={`block select-all rounded-control border border-border-strong bg-surface font-sans text-ink ${
            size === 'code'
              ? 'px-3 py-5 text-center text-4xl font-semibold tabular-nums tracking-[0.2em]'
              : 'min-w-0 flex-1 break-all px-3.5 py-2.5 text-sm leading-6'
          }`}
        >
          {value}
        </code>
        <Button
          className={size === 'code' ? 'w-full' : ''}
          icon="copy"
          onClick={() => void handleCopy()}
          variant="secondary"
        >
          {copyLabel}
        </Button>
      </div>
      <p aria-live="polite" className={`text-sm leading-6 text-ink-muted ${message ? 'mt-2' : ''}`}>
        {message}
      </p>
    </div>
  )
}
