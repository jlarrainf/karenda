import type { ReactNode } from 'react'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'

export interface NoteBrowserItem {
  color: string
  excerpt: string
  id: string
  /** Where it belongs and when it changed. */
  meta: string
  title: string
}

interface NoteBrowserProps {
  /** Shown instead of the reader column, for lists without notes. */
  emptyState: ReactNode
  isReaderOpen: boolean
  items: NoteBrowserItem[]
  listLabel: string
  onSelect: (id: string) => void
  reader: ReactNode
  selectedId: string | null
}

/** List and reader in one panel; small screens show one of them at a time. */
export function NoteBrowser({
  emptyState,
  isReaderOpen,
  items,
  listLabel,
  onSelect,
  reader,
  selectedId,
}: NoteBrowserProps) {
  if (items.length === 0 && !isReaderOpen) {
    return (
      <div className="rounded-panel border border-border bg-surface">{emptyState}</div>
    )
  }

  return (
    <div className="overflow-hidden rounded-panel border border-border bg-surface md:grid md:min-h-[32rem] md:grid-cols-[18rem_minmax(0,1fr)] lg:grid-cols-[21rem_minmax(0,1fr)]">
      <nav
        aria-label={listLabel}
        className={`${isReaderOpen ? 'max-md:hidden' : ''} md:border-r md:border-border`}
      >
        {items.length > 0 ? (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  aria-current={item.id === selectedId ? 'true' : undefined}
                  className={`block w-full px-4 py-3.5 text-left -outline-offset-2 transition-colors duration-state sm:px-5 ${
                    item.id === selectedId
                      ? 'md:bg-brand-soft'
                      : 'hover:bg-surface-subtle'
                  }`}
                  onClick={() => onSelect(item.id)}
                  type="button"
                >
                  <span className="block break-words text-[0.9375rem] font-medium leading-6 text-ink">
                    {item.title}
                  </span>
                  {item.excerpt ? (
                    <span className="mt-0.5 line-clamp-2 text-sm leading-5 text-ink-muted">
                      {item.excerpt}
                    </span>
                  ) : null}
                  <span className="mt-1.5 flex items-center gap-2 text-[0.8125rem] leading-5 text-ink-muted">
                    <ColorDot color={item.color} />
                    <span className="min-w-0 truncate">{item.meta}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </nav>
      <div className={`min-w-0 ${isReaderOpen ? '' : 'max-md:hidden'}`}>{reader}</div>
    </div>
  )
}
