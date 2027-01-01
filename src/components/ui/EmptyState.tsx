import type { ReactNode } from 'react'

interface EmptyStateProps {
  action?: ReactNode
  description: string
  title: string
}

export function EmptyState({ action, description, title }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-5 py-12 text-center sm:px-8">
      <span aria-hidden="true" className="grid grid-cols-3 gap-1">
        {Array.from({ length: 6 }, (_, index) => (
          <span
            className={`size-3 rounded-[4px] ${index === 4 ? 'bg-brand' : 'bg-surface-strong'}`}
            key={index}
          />
        ))}
      </span>
      <h3 className="mt-5 text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[46ch] text-sm leading-6 text-ink-muted">{description}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  )
}
