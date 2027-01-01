import type { ReactNode } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { MarkdownRenderer } from './MarkdownRenderer.tsx'

interface NoteReaderProps {
  actions?: ReactNode
  content: string
  meta: string
  notice?: ReactNode
  onBack: () => void
  title: string
}

export function NoteReader({
  actions,
  content,
  meta,
  notice,
  onBack,
  title,
}: NoteReaderProps) {
  return (
    <article aria-labelledby="note-reader-title" className="p-5 sm:p-7">
      <Button
        className="-ml-3 -mt-2 mb-2 px-3 md:hidden"
        icon="arrowLeft"
        onClick={onBack}
        variant="ghost"
      >
        Volver a la lista
      </Button>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className="break-words text-title font-semibold leading-8 text-ink"
            id="note-reader-title"
          >
            {title}
          </h2>
          <p className="mt-1 text-sm leading-6 text-ink-muted">{meta}</p>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
      </header>
      {notice}
      <MarkdownRenderer className="mt-6 max-w-[70ch] text-base" content={content} />
    </article>
  )
}
