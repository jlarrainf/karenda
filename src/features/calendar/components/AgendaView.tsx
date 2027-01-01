import { Fragment } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import {
  capitalizeFirst,
  formatDate,
  getDateParts,
  getRelativeDayLabel,
  getTodayKey,
} from '../../../lib/dates/dateLabels.ts'
import type { CalendarDisplayItem, CalendarEvent } from '../../../types/domain.ts'
import { getAgendaDays, type CalendarDayGroup } from '../utils/dayGroups.ts'
import { DisplayItemChip, EventRow, type EventRowCatalog } from './EventRow.tsx'

interface AgendaViewProps extends EventRowCatalog {
  displayItems?: CalendarDisplayItem[]
  events: CalendarEvent[]
  hasFilters: boolean
  isSaving?: boolean
  onClearFilters: () => void
  onCreate?: () => void
  onSelect: (event: CalendarEvent) => void
  onSelectDisplayItem?: (item: CalendarDisplayItem) => void
  onToggleStatus?: (event: CalendarEvent) => void
  startDate?: string
}

interface AgendaDayProps extends Omit<
  AgendaViewProps,
  'displayItems' | 'events' | 'hasFilters' | 'onClearFilters' | 'onCreate' | 'startDate'
> {
  day: CalendarDayGroup
  todayKey: string
}

function isHappeningNow(event: CalendarEvent): boolean {
  if (event.isAllDay || !event.endAt) return false
  const now = Date.now()
  return Date.parse(event.startAt) <= now && Date.parse(event.endAt) > now
}

function AgendaDay({
  day,
  isSaving,
  onSelect,
  onSelectDisplayItem,
  onToggleStatus,
  personalGroups,
  subjects,
  todayKey,
}: AgendaDayProps) {
  const parts = getDateParts(day.dateKey)
  const isToday = day.dateKey === todayKey
  const relativeLabel = getRelativeDayLabel(day.dateKey, todayKey)
  const headingId = `agenda-date-${day.dateKey}`

  return (
    <section
      aria-labelledby={headingId}
      className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-4"
    >
      <h2 className="pt-1.5 text-center sm:pt-2" id={headingId}>
        <span className="sr-only">
          {relativeLabel ? `${capitalizeFirst(relativeLabel)}, ` : ''}
          {formatDate(day.dateKey, { year: true })}
        </span>
        <span aria-hidden="true" className="flex flex-col items-center gap-1">
          <span
            className={
              isToday
                ? 'grid size-[3.25rem] place-items-center rounded-[13px] bg-brand text-[1.75rem] font-medium leading-none tracking-tight text-surface sm:size-16 sm:rounded-panel sm:text-day'
                : 'text-[1.75rem] font-medium leading-none tracking-tight text-ink sm:text-day'
            }
          >
            {parts?.day}
          </span>
          <span
            className={`text-xs sm:text-[0.8125rem] ${isToday ? 'font-medium text-brand-strong' : 'font-normal text-ink-muted'}`}
          >
            {relativeLabel ?? (
              <>
                <span className="sm:hidden">{parts?.weekday.slice(0, 3)}</span>
                <span className="hidden sm:inline">{parts?.weekday}</span>
              </>
            )}
          </span>
        </span>
      </h2>

      <div className="min-w-0 rounded-panel border border-border bg-surface">
        {day.events.length > 0 ? (
          <ul className="divide-y divide-border overflow-hidden rounded-[15px]">
            {day.events.map((event) => (
              <EventRow
                catalog={{ personalGroups, subjects }}
                event={event}
                isDisabled={isSaving}
                isHappeningNow={isToday && isHappeningNow(event)}
                key={event.id}
                onSelect={onSelect}
                onToggleStatus={onToggleStatus}
                showsTimeColumn
              />
            ))}
          </ul>
        ) : isToday ? (
          <p className="px-4 py-4 text-sm leading-6 text-ink-muted">
            Hoy no tienes eventos.
          </p>
        ) : null}
        {day.items.length > 0 ? (
          <ul
            aria-label="Hábitos y tareas"
            className={`flex flex-wrap gap-x-1 px-2 py-1.5 ${day.events.length > 0 || isToday ? 'border-t border-border' : ''}`}
          >
            {day.items.map((item) => (
              <li className="min-w-0" key={item.id}>
                <DisplayItemChip item={item} onSelect={onSelectDisplayItem} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}

export function AgendaView({
  displayItems = [],
  events,
  hasFilters,
  onClearFilters,
  onCreate,
  startDate,
  ...dayProps
}: AgendaViewProps) {
  const todayKey = getTodayKey()
  const days = getAgendaDays(events, displayItems, startDate ?? todayKey)
  const hasEvents = days.some((day) => day.events.length > 0)
  const hasContent = hasEvents || days.some((day) => day.items.length > 0)

  if (!hasContent) {
    return (
      <div className="rounded-panel border border-border bg-surface">
        <EmptyState
          action={
            hasFilters ? (
              <Button onClick={onClearFilters} variant="secondary">
                Limpiar filtros
              </Button>
            ) : onCreate ? (
              <Button icon="plus" onClick={onCreate}>
                Crear evento
              </Button>
            ) : null
          }
          description={
            hasFilters
              ? 'Prueba con otra búsqueda o cambia los filtros activos.'
              : 'Crea un evento para verlo aquí desde hoy en adelante.'
          }
          title={hasFilters ? 'No hay coincidencias' : 'No tienes eventos próximos'}
        />
      </div>
    )
  }

  return (
    <div className="space-y-5 pb-4 sm:space-y-6">
      {days.map((day, index) => {
        const parts = getDateParts(day.dateKey)
        const previousParts = getDateParts(days[index - 1]?.dateKey ?? day.dateKey)
        const startsMonth =
          parts &&
          previousParts &&
          (parts.monthIndex !== previousParts.monthIndex ||
            parts.year !== previousParts.year)

        return (
          <Fragment key={day.dateKey}>
            {startsMonth ? (
              <p
                aria-hidden="true"
                className="pt-3 text-lg font-semibold text-ink sm:pl-[6.5rem]"
              >
                {capitalizeFirst(parts.month)}{' '}
                <span className="font-normal text-ink-muted">{parts.year}</span>
              </p>
            ) : null}
            <AgendaDay {...dayProps} day={day} todayKey={todayKey} />
          </Fragment>
        )
      })}
    </div>
  )
}
