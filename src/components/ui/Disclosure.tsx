import type { ReactNode } from 'react'
import { Icon } from './Icon.tsx'

interface DisclosureProps {
  children: ReactNode
  description?: string
  onToggle?: (isOpen: boolean) => void
  title: string
}

/** A panel that stays folded until someone needs it. */
export function Disclosure({ children, description, onToggle, title }: DisclosureProps) {
  return (
    <details
      className="group rounded-panel border border-border bg-surface"
      onToggle={(event) => onToggle?.(event.currentTarget.open)}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-panel px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">{title}</span>
          {description ? (
            <span className="block text-[0.8125rem] leading-5 text-ink-muted">
              {description}
            </span>
          ) : null}
        </span>
        <Icon
          className="text-ink-muted transition-transform duration-state group-open:rotate-180"
          name="chevronDown"
        />
      </summary>
      {children}
    </details>
  )
}
