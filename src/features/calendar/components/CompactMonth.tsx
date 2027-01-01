import {
  capitalizeFirst,
  formatDate,
  formatMonth,
  getDateParts,
} from '../../../lib/dates/dateLabels.ts'
import { shiftDateKey } from '../../../lib/dates/dateUtils.ts'
import type { CalendarDisplayItem, CalendarEvent } from '../../../types/domain.ts'
import { getEventColor } from '../utils/calendarEventMapper.ts'
import { getEventsOnDate } from '../utils/dayGroups.ts'
import { getMonthGridDates } from '../utils/monthGrid.ts'
import { DisplayItemChip, EventRow, type EventRowCatalog } from './EventRow.tsx'

interface CompactMonthProps extends EventRowCatalog {
  displayItems: CalendarDisplayItem[]
  events: CalendarEvent[]
  isSaving?: boolean
  onCreate: (dateKey: string) => void
  onSelect: (event: CalendarEvent) => void
  onSelectDate: (dateKey: string) => void
  onSelectDisplayItem: (item: CalendarDisplayItem) => void
  onToggleStatus: (event: CalendarEvent) => void
  selectedDate: string
  todayKey: string
}

const WEEKDAY_INITIALS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const MAX_MARKS = 4

function getDayLabel(dateKey: string, eventCount: number, isToday: boolean): string {
  return [
    isToday ? 'Hoy, ' : '',
    formatDate(dateKey),
    eventCount === 0
      ? ', sin eventos'
      : `, ${eventCount} ${eventCount === 1 ? 'evento' : 'eventos'}`,
  ].join('')
}

/** Phone month: colored marks per day plus the full list of the chosen date. */
export function CompactMonth({
  displayItems,
  events,
  isSaving,
  onCreate,
  onSelect,
  onSelectDate,
  onSelectDisplayItem,
  onToggleStatus,
  personalGroups,
  selectedDate,
  subjects,
  todayKey,
}: CompactMonthProps) {
  const catalog = { personalGroups, subjects }
  const dates = getMonthGridDates(selectedDate)
  const month = getDateParts(selectedDate)?.monthIndex
  const selectedEvents = getEventsOnDate(events, selectedDate)
  const selectedItems = displayItems.filter((item) => item.startDate === selectedDate)

  const moveSelection = (key: string): boolean => {
    const offset = { ArrowDown: 7, ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7 }[key]
    if (!offset) return false
    onSelectDate(shiftDateKey(selectedDate, offset))
    return true
  }

  return (
    <div className="space-y-5">
      <div className="rounded-panel border border-border bg-surface px-1.5 pb-2 pt-3">
        <div aria-hidden="true" className="grid grid-cols-7 pb-1 text-center text-xs text-ink-muted">
          {WEEKDAY_INITIALS.map((initial, index) => (
            <span key={index}>{initial}</span>
          ))}
        </div>
        <div aria-label={formatMonth(selectedDate)} className="grid grid-cols-7" role="group">
          {dates.map((dateKey) => {
            const parts = getDateParts(dateKey)
            const dayEvents = getEventsOnDate(events, dateKey)
            const isSelected = dateKey === selectedDate
            const isToday = dateKey === todayKey

            return (
              <button
                aria-current={isToday ? 'date' : undefined}
                aria-label={getDayLabel(dateKey, dayEvents.length, isToday)}
                aria-pressed={isSelected}
                className="flex min-h-[3.25rem] flex-col items-center gap-1 rounded-control pt-1"
                key={dateKey}
                onClick={() => onSelectDate(dateKey)}
                onKeyDown={(event) => {
                  if (moveSelection(event.key)) event.preventDefault()
                }}
                type="button"
              >
                <span
                  className={[
                    'grid size-8 place-items-center rounded-[9px] text-[0.9375rem] tabular-nums transition-colors duration-state',
                    isSelected
                      ? 'bg-brand font-medium text-surface'
                      : isToday
                        ? 'bg-brand-soft font-medium text-brand-strong'
                        : parts?.monthIndex === month
                          ? 'text-ink'
                          : 'text-ink-subtle',
                  ].join(' ')}
                >
                  {parts?.day}
                </span>
                <span aria-hidden="true" className="flex h-1.5 gap-0.5">
                  {dayEvents.slice(0, MAX_MARKS).map((event) => (
                    <span
                      className={`size-1.5 rounded-[2px] ${event.status === 'completed' ? 'opacity-35' : ''}`}
                      key={event.id}
                      style={{ backgroundColor: getEventColor(event, catalog) }}
                    />
                  ))}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <section aria-labelledby="selected-day-title">
        <h2
          aria-live="polite"
          className="px-1 text-base font-semibold text-ink"
          id="selected-day-title"
        >
          {selectedDate === todayKey ? 'Hoy, ' : ''}
          {selectedDate === todayKey
            ? formatDate(selectedDate)
            : capitalizeFirst(formatDate(selectedDate))}
        </h2>
        <div className="mt-2.5 rounded-panel border border-border bg-surface">
          {selectedEvents.length > 0 ? (
            <ul className="divide-y divide-border overflow-hidden rounded-[15px]">
              {selectedEvents.map((event) => (
                <EventRow
                  catalog={catalog}
                  event={event}
                  isDisabled={isSaving}
                  key={event.id}
                  onSelect={onSelect}
                  onToggleStatus={onToggleStatus}
                />
              ))}
            </ul>
          ) : (
            <div className="flex items-center justify-between gap-3 py-1.5 pl-4 pr-1.5">
              <p className="text-sm text-ink-muted">Sin eventos este día.</p>
              <button
                className="min-h-11 rounded-control px-3 text-sm font-medium text-brand-strong hover:bg-surface-subtle"
                onClick={() => onCreate(selectedDate)}
                type="button"
              >
                Crear evento
              </button>
            </div>
          )}
          {selectedItems.length > 0 ? (
            <ul
              aria-label="Hábitos y tareas"
              className="flex flex-wrap gap-x-1 border-t border-border px-2 py-1"
            >
              {selectedItems.map((item) => (
                <li className="min-w-0" key={item.id}>
                  <DisplayItemChip item={item} onSelect={onSelectDisplayItem} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>
    </div>
  )
}
