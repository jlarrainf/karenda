import { describe, expect, it } from 'vitest'
import type { CalendarDisplayItem, CalendarEvent } from '../../../types/domain.ts'
import { getAgendaDays, getEventsOnDate } from './dayGroups.ts'

function makeEvent(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
    createdAt: '2026-11-01T10:00:00.000Z',
    description: null,
    endAt: null,
    id: 'event',
    isAllDay: true,
    kind: 'personal',
    lateSubmissionDays: null,
    lateSubmissionPenaltyDescription: null,
    location: null,
    ownerId: 'owner',
    personalGroupId: null,
    startAt: '2026-11-18',
    status: 'pending',
    subjectId: null,
    title: 'Evento',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  }
}

const habitItem: CalendarDisplayItem = {
  allDay: true,
  color: '#2F625A',
  description: null,
  endDate: null,
  habitId: 'habit',
  id: 'habit-item',
  recurringTaskId: null,
  source: 'habit_occurrence',
  startDate: '2026-11-20',
  statusLabel: 'Pendiente',
  title: 'Leer',
}

describe('calendar day groups', () => {
  it('always starts with today and merges events and projections by date', () => {
    const days = getAgendaDays(
      [
        makeEvent({ id: 'same-day', startAt: '2026-11-20' }),
        makeEvent({ endAt: '2026-11-19', id: 'ongoing', startAt: '2026-11-15' }),
        makeEvent({ endAt: '2026-11-17', id: 'finished', startAt: '2026-11-15' }),
      ],
      [habitItem, { ...habitItem, id: 'old-item', startDate: '2026-11-10' }],
      '2026-11-18',
    )

    expect(days.map((day) => day.dateKey)).toEqual(['2026-11-18', '2026-11-20'])
    expect(days[0]?.events.map((event) => event.id)).toEqual(['ongoing'])
    expect(days[1]?.events.map((event) => event.id)).toEqual(['same-day'])
    expect(days[1]?.items.map((item) => item.id)).toEqual(['habit-item'])
    expect(getAgendaDays([], [], '2026-11-18')).toHaveLength(1)
  })

  it('finds multi-day events on every date they touch, all-day first', () => {
    const events = [
      makeEvent({
        id: 'timed',
        isAllDay: false,
        startAt: new Date(2026, 10, 19, 8, 0).toISOString(),
      }),
      makeEvent({ endAt: '2026-11-20', id: 'range', startAt: '2026-11-18' }),
    ]

    expect(getEventsOnDate(events, '2026-11-19').map((event) => event.id)).toEqual([
      'range',
      'timed',
    ])
    expect(getEventsOnDate(events, '2026-11-21')).toEqual([])
  })
})
