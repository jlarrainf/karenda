import { Link } from 'react-router-dom'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { Icon } from '../../../components/ui/Icon.tsx'
import { Sheet } from '../../../components/ui/Sheet.tsx'
import { capitalizeFirst, formatDate } from '../../../lib/dates/dateLabels.ts'
import type { CalendarDisplayItem } from '../../../types/domain.ts'
import { DISPLAY_SOURCE_LABELS } from '../utils/calendarEventMapper.ts'

interface CalendarDisplayDetailProps {
  item: CalendarDisplayItem
  onClose: () => void
}

export function CalendarDisplayDetail({ item, onClose }: CalendarDisplayDetailProps) {
  return (
    <Sheet dismissOnBackdrop onClose={onClose} size="large" title={item.title}>
      <p className="flex items-center gap-2 text-sm text-ink-muted">
        <ColorDot color={item.color} />
        {DISPLAY_SOURCE_LABELS[item.source]}
      </p>
      <dl className="mt-6 space-y-4 text-[0.9375rem] leading-6 text-ink">
        <div className="flex gap-3.5">
          <dt>
            <Icon className="mt-0.5 text-ink-subtle" name="calendar" />
            <span className="sr-only">Cuándo</span>
          </dt>
          <dd>{capitalizeFirst(formatDate(item.startDate))}</dd>
        </div>
        <div className="flex gap-3.5">
          <dt>
            <Icon className="mt-0.5 text-ink-subtle" name="check" />
            <span className="sr-only">Estado</span>
          </dt>
          <dd>{item.statusLabel}</dd>
        </div>
        {item.description ? (
          <div className="flex gap-3.5">
            <dt>
              <Icon className="mt-0.5 text-ink-subtle" name="text" />
              <span className="sr-only">Descripción</span>
            </dt>
            <dd className="min-w-0 whitespace-pre-wrap break-words">{item.description}</dd>
          </div>
        ) : null}
      </dl>
      <p className="mt-6 border-t border-border pt-5 text-sm leading-6 text-ink-muted">
        En el calendario solo se muestra. Para registrar un avance o cambiarlo, ábrelo en
        Hábitos.
      </p>
      <Link
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-control bg-brand px-4 text-sm font-medium text-surface transition-colors duration-state hover:bg-brand-strong"
        to="/habits"
      >
        Abrir en Hábitos
      </Link>
    </Sheet>
  )
}
