import { CheckTile } from '../../../components/ui/CheckTile.tsx'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { Icon } from '../../../components/ui/Icon.tsx'
import { formatScheduleTime } from '../../../lib/dates/dateLabels.ts'
import type {
  CalendarDisplayItem,
  CalendarEvent,
  PersonalGroup,
  Subject,
} from '../../../types/domain.ts'
import {
  DISPLAY_SOURCE_LABELS,
  EVENT_STATUS_LABELS,
  getEventColor,
} from '../utils/calendarEventMapper.ts'

export interface EventRowCatalog {
  personalGroups: Pick<PersonalGroup, 'color' | 'id' | 'name'>[]
  subjects: Pick<Subject, 'abbreviation' | 'color' | 'id' | 'name'>[]
}

interface EventRowProps {
  catalog: EventRowCatalog
  event: CalendarEvent
  isDisabled?: boolean
  isHappeningNow?: boolean
  onSelect: (event: CalendarEvent) => void
  onToggleStatus?: (event: CalendarEvent) => void
  /** Wide lists align every start time in its own column. */
  showsTimeColumn?: boolean
}

function getRelationName(event: CalendarEvent, catalog: EventRowCatalog): string | null {
  return event.kind === 'academic'
    ? (catalog.subjects.find((subject) => subject.id === event.subjectId)?.name ??
        'Asignatura no disponible')
    : (catalog.personalGroups.find((group) => group.id === event.personalGroupId)
        ?.name ?? null)
}

export function EventRow({
  catalog,
  event,
  isDisabled,
  isHappeningNow = false,
  onSelect,
  onToggleStatus,
  showsTimeColumn = false,
}: EventRowProps) {
  const color = getEventColor(event, catalog)
  const relationName = getRelationName(event, catalog)
  const isCompleted = event.status === 'completed'

  return (
    <li className="flex items-start gap-0.5 transition-colors duration-state hover:bg-surface-subtle/70">
      {onToggleStatus ? (
        <CheckTile
          className="ml-1.5 mt-1.5"
          color={color}
          disabled={isDisabled}
          label={
            isCompleted
              ? `Marcar ${event.title} como pendiente`
              : `Marcar ${event.title} como completado`
          }
          mark={isCompleted ? 'check' : null}
          onClick={() => onToggleStatus(event)}
        />
      ) : null}
      <button
        aria-label={`Abrir ${event.title}`}
        className={`grid min-h-14 min-w-0 flex-1 content-center gap-x-5 gap-y-0.5 rounded-control py-2.5 pr-4 text-left -outline-offset-2 ${onToggleStatus ? 'pl-1' : 'pl-4'} ${showsTimeColumn ? 'sm:grid-cols-[8rem_minmax(0,1fr)]' : ''}`}
        onClick={() => onSelect(event)}
        type="button"
      >
        <span
          className={`break-words text-[0.9375rem] font-medium leading-6 ${showsTimeColumn ? 'sm:col-start-2' : ''} ${isCompleted ? 'text-ink-muted line-through decoration-1' : 'text-ink'}`}
        >
          {event.title}
        </span>
        <span
          className={`text-[0.8125rem] leading-5 tabular-nums text-ink ${showsTimeColumn ? 'sm:col-start-1 sm:row-span-2 sm:row-start-1 sm:text-sm sm:leading-6' : ''}`}
        >
          {formatScheduleTime(event)}
          {isHappeningNow ? (
            <span className="ml-2 font-medium text-now sm:ml-0 sm:block">Ahora</span>
          ) : null}
        </span>
        <span
          className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.8125rem] leading-5 text-ink-muted ${showsTimeColumn ? 'sm:col-start-2' : ''}`}
        >
          {relationName ? (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <ColorDot color={color} />
              {relationName}
            </span>
          ) : null}
          {event.location ? <span>{event.location}</span> : null}
          <span className={isCompleted ? 'font-medium text-success' : 'sr-only'}>
            {EVENT_STATUS_LABELS[event.status]}
          </span>
        </span>
      </button>
    </li>
  )
}

interface DisplayItemChipProps {
  item: CalendarDisplayItem
  onSelect?: (item: CalendarDisplayItem) => void
}

export function DisplayItemChip({ item, onSelect }: DisplayItemChipProps) {
  const isDone = item.statusLabel === 'Completado'
  const isPending = item.statusLabel === 'Pendiente'

  return (
    <button
      aria-label={`Abrir ${DISPLAY_SOURCE_LABELS[item.source].toLowerCase()} ${item.title}, ${item.statusLabel}`}
      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-control px-2.5 text-[0.8125rem] text-ink-muted transition-colors duration-state hover:bg-surface-strong hover:text-ink sm:min-h-9"
      onClick={() => onSelect?.(item)}
      type="button"
    >
      <span
        aria-hidden="true"
        className="grid size-3.5 shrink-0 place-items-center rounded-[4px] border-[1.5px] text-surface"
        style={{
          backgroundColor: isDone ? item.color : undefined,
          borderColor: item.color,
        }}
      >
        {isDone ? <Icon className="size-3 [stroke-width:3.6]" name="check" /> : null}
      </span>
      <span className="truncate">{item.title}</span>
      {isPending || isDone ? null : (
        <span
          className={item.statusLabel === 'Vencida' ? 'font-medium text-danger' : ''}
        >
          {item.statusLabel}
        </span>
      )}
    </button>
  )
}
