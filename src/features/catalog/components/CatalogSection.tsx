import type { ReactNode } from 'react'
import { ActionMenu } from '../../../components/ui/ActionMenu.tsx'
import { Button } from '../../../components/ui/Button.tsx'
import { ColorTile } from '../../../components/ui/ColorTile.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { PageHeader } from '../../../components/ui/PageHeader.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'

export interface CatalogRow {
  color: string
  detail: string
  id: string
  name: string
  note?: string
  tileText: string
}

interface CatalogSectionProps {
  children?: ReactNode
  createLabel: string
  description: string
  emptyDescription: string
  emptyTitle: string
  error: string | null
  isLoaded: boolean
  loadingLabel: string
  notice?: ReactNode
  onCreate: () => void
  onDelete: (id: string) => void
  onOpen: (id: string) => void
  onRetry: () => void
  rows: CatalogRow[]
  title: string
}

/** Shared list for subjects and personal groups: one tile per color. */
export function CatalogSection({
  children,
  createLabel,
  description,
  emptyDescription,
  emptyTitle,
  error,
  isLoaded,
  loadingLabel,
  notice,
  onCreate,
  onDelete,
  onOpen,
  onRetry,
  rows,
  title,
}: CatalogSectionProps) {
  const titleId = 'catalog-title'

  const renderRows = () => {
    if (!isLoaded) {
      return error ? (
        <EmptyState
          action={
            <Button onClick={onRetry} variant="secondary">
              Intentar nuevamente
            </Button>
          }
          description={error}
          title="No pudimos cargar esta lista"
        />
      ) : (
        <SkeletonRows label={loadingLabel} />
      )
    }

    if (rows.length === 0) {
      return (
        <EmptyState
          action={
            <Button icon="plus" onClick={onCreate}>
              {createLabel}
            </Button>
          }
          description={emptyDescription}
          title={emptyTitle}
        />
      )
    }

    return (
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li
            className="flex items-center gap-1 pr-2 transition-colors duration-state hover:bg-surface-subtle/70"
            key={row.id}
          >
            <button
              aria-label={`Editar ${row.name}`}
              className="flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-4 rounded-control py-3 pl-4 text-left -outline-offset-2 sm:pl-5"
              onClick={() => onOpen(row.id)}
              type="button"
            >
              <ColorTile className="size-12" color={row.color} text={row.tileText} />
              <span className="min-w-0">
                <span className="block break-words font-medium leading-6 text-ink">
                  {row.name}
                </span>
                <span className="block break-words text-sm leading-5 text-ink-muted">
                  {row.detail}
                </span>
                {row.note ? (
                  <span className="mt-0.5 block break-words text-[0.8125rem] leading-5 text-ink-muted">
                    {row.note}
                  </span>
                ) : null}
              </span>
            </button>
            <ActionMenu
              items={[
                { icon: 'edit', label: 'Editar', onSelect: () => onOpen(row.id) },
                {
                  icon: 'trash',
                  label: 'Eliminar',
                  onSelect: () => onDelete(row.id),
                  tone: 'danger',
                },
              ]}
              label={`Acciones de ${row.name}`}
            />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section aria-labelledby={titleId} className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        actions={
          <Button icon="plus" onClick={onCreate}>
            {createLabel}
          </Button>
        }
        description={description}
        title={title}
        titleId={titleId}
      />
      {notice}
      {error && isLoaded ? <Notice tone="danger">{error}</Notice> : null}
      <div className="overflow-hidden rounded-panel border border-border bg-surface">
        {renderRows()}
      </div>
      {children}
    </section>
  )
}
