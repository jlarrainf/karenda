import type { ReactNode } from 'react'

interface PageHeaderProps {
  actions?: ReactNode
  description?: string
  title: string
  titleId?: string
}

export function PageHeader({ actions, description, title, titleId }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h1 className="min-w-0 text-title font-semibold leading-[2.75rem] text-ink" id={titleId}>
        {title}
      </h1>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      {description ? (
        <div className="basis-full">
          <p className="max-w-[68ch] text-sm leading-6 text-ink-muted">{description}</p>
        </div>
      ) : null}
    </header>
  )
}
