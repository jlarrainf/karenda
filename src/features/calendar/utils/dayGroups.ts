import type { CalendarDisplayItem, CalendarEvent } from '../../../types/domain.ts'
import { getLocalDateKey } from '../../../lib/dates/dateUtils.ts'

export interface CalendarDayGroup {
  dateKey: string
  events: CalendarEvent[]
  items: CalendarDisplayItem[]
}

export function getEventStartKey(event: CalendarEvent): string {
  return getLocalDateKey(event.startAt, event.isAllDay)
}

export function getEventEndKey(event: CalendarEvent): string {
  return event.endAt
    ? getLocalDateKey(event.endAt, event.isAllDay)
    : getEventStartKey(event)
}

function getSortValue(event: CalendarEvent): number {
  return event.isAllDay
    ? Date.parse(`${getEventStartKey(event)}T00:00:00`)
    : Date.parse(event.startAt)
}

export function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort(
    (left, right) =>
      Number(right.isAllDay) - Number(left.isAllDay) ||
      getSortValue(left) - getSortValue(right) ||
      left.id.localeCompare(right.id),
  )
}

/** Every event that touches a date, including the middle of multi-day events. */
export function getEventsOnDate(events: CalendarEvent[], dateKey: string): CalendarEvent[] {
  return sortEvents(
    events.filter(
      (event) => getEventStartKey(event) <= dateKey && getEventEndKey(event) >= dateKey,
    ),
  )
}

/** Agenda groups: today always exists and ongoing events are listed under it. */
export function getAgendaDays(
  events: CalendarEvent[],
  items: CalendarDisplayItem[],
  startKey: string,
): CalendarDayGroup[] {
  const groups = new Map<string, CalendarDayGroup>()
  const getGroup = (dateKey: string): CalendarDayGroup => {
    const group = groups.get(dateKey) ?? { dateKey, events: [], items: [] }
    groups.set(dateKey, group)
    return group
  }

  getGroup(startKey)

  for (const event of events) {
    if (getEventEndKey(event) < startKey) continue
    const eventStartKey = getEventStartKey(event)
    getGroup(eventStartKey < startKey ? startKey : eventStartKey).events.push(event)
  }

  for (const item of items) {
    if (item.startDate >= startKey) getGroup(item.startDate).items.push(item)
  }

  return [...groups.values()]
    .map((group) => ({ ...group, events: sortEvents(group.events) }))
    .sort((left, right) => left.dateKey.localeCompare(right.dateKey))
}
