import type { EventInput } from '@fullcalendar/core'
import type {
  CalendarDisplayItem,
  CalendarEvent,
  PersonalGroup,
  Subject,
} from '../../../types/domain.ts'
import { getColorTint, NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import { formatScheduleTime } from '../../../lib/dates/dateLabels.ts'
import { shiftDateKey } from '../../../lib/dates/dateUtils.ts'

export interface CalendarEventCatalog {
  subjects: Pick<Subject, 'id' | 'color'>[]
  personalGroups: Pick<PersonalGroup, 'id' | 'color'>[]
}

/** What `CalendarEventContent` needs to draw an event in any grid view. */
export interface CalendarEventDisplayProps {
  accentColor: string
  /** Events are listed before habits and recurring tasks. */
  displayOrder: 0 | 1
  isDone: boolean
  isProjection: boolean
  kindLabel: string
  location: string | null
  statusLabel: string
  timeLabel: string
}

const EVENT_TEXT_COLOR = '#14231F'

export const EVENT_STATUS_LABELS: Record<CalendarEvent['status'], string> = {
  completed: 'Completado',
  pending: 'Pendiente',
}

export const DISPLAY_SOURCE_LABELS: Record<CalendarDisplayItem['source'], string> = {
  event: 'Evento',
  habit_occurrence: 'Hábito',
  recurring_task_occurrence: 'Tarea recurrente',
}

export function getEventColor(
  event: Pick<CalendarEvent, 'kind' | 'personalGroupId' | 'subjectId'>,
  catalog: CalendarEventCatalog,
): string {
  const color =
    event.kind === 'academic'
      ? catalog.subjects.find((subject) => subject.id === event.subjectId)?.color
      : catalog.personalGroups.find((group) => group.id === event.personalGroupId)?.color

  return color ?? NEUTRAL_ITEM_COLOR
}

export function mapDomainEventToCalendarEvent(
  event: CalendarEvent,
  catalog: CalendarEventCatalog,
): EventInput {
  const accentColor = getEventColor(event, catalog)
  const displayProps: CalendarEventDisplayProps = {
    accentColor,
    displayOrder: 0,
    isDone: event.status === 'completed',
    isProjection: false,
    kindLabel: event.kind === 'academic' ? 'Evento académico' : 'Evento personal',
    location: event.location,
    statusLabel: EVENT_STATUS_LABELS[event.status],
    timeLabel: formatScheduleTime(event),
  }

  return {
    allDay: event.isAllDay,
    backgroundColor: getColorTint(
      accentColor,
      event.status === 'completed' ? 0.07 : 0.15,
    ),
    borderColor: 'transparent',
    classNames: ['calendar-event', `calendar-event-${event.status}`],
    end:
      event.isAllDay && event.endAt
        ? shiftDateKey(event.endAt, 1)
        : (event.endAt ?? undefined),
    extendedProps: displayProps,
    id: event.id,
    start: event.startAt,
    textColor: EVENT_TEXT_COLOR,
    title: event.title,
  }
}

export function mapDomainEventsToCalendarEvents(
  events: CalendarEvent[],
  catalog: CalendarEventCatalog,
): EventInput[] {
  return events.map((event) => mapDomainEventToCalendarEvent(event, catalog))
}

export function mapDisplayItemToCalendarEvent(item: CalendarDisplayItem): EventInput {
  const displayProps: CalendarEventDisplayProps = {
    accentColor: item.color,
    displayOrder: 1,
    isDone: item.statusLabel === 'Completado',
    isProjection: true,
    kindLabel: DISPLAY_SOURCE_LABELS[item.source],
    location: null,
    statusLabel: item.statusLabel,
    timeLabel: 'Todo el día',
  }

  return {
    allDay: item.allDay,
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    classNames: ['calendar-display-item', `calendar-display-${item.source}`],
    end: item.endDate ?? undefined,
    extendedProps: displayProps,
    id: item.id,
    start: item.startDate,
    textColor: EVENT_TEXT_COLOR,
    title: item.title,
  }
}

export function mapDisplayItemsToCalendarEvents(items: CalendarDisplayItem[]): EventInput[] {
  return items.map(mapDisplayItemToCalendarEvent)
}
