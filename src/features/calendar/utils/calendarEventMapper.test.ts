import { describe, expect, it } from 'vitest'
import type { CalendarDisplayItem, CalendarEvent } from '../../../types/domain.ts'
import {
  mapDisplayItemToCalendarEvent,
  mapDomainEventToCalendarEvent,
  mapDomainEventsToCalendarEvents,
} from './calendarEventMapper.ts'

const baseEvent: CalendarEvent = {
  createdAt: '2026-08-30T10:00:00.000Z',
  description: 'Repasar capítulos uno y dos.',
  endAt: '2026-09-01T12:00:00',
  id: 'event-1',
  isAllDay: false,
  kind: 'academic',
  lateSubmissionDays: null,
  lateSubmissionPenaltyDescription: null,
  location: 'Sala 12',
  ownerId: 'owner-1',
  personalGroupId: null,
  startAt: '2026-09-01T10:00:00',
  status: 'pending',
  subjectId: 'subject-1',
  title: 'Control 1',
  updatedAt: '2026-08-30T10:00:00.000Z',
}

describe('calendar event mapper', () => {
  it('uses a soft tint of the subject color and keeps the status as text', () => {
    const mappedEvent = mapDomainEventToCalendarEvent(baseEvent, {
      personalGroups: [],
      subjects: [{ color: '#2F625A', id: 'subject-1' }],
    })

    expect(mappedEvent).toMatchObject({
      allDay: false,
      backgroundColor: '#E0E7E6',
      end: '2026-09-01T12:00:00',
      id: 'event-1',
      start: '2026-09-01T10:00:00',
      textColor: '#14231F',
      title: 'Control 1',
    })
    expect(mappedEvent.extendedProps).toMatchObject({
      accentColor: '#2F625A',
      displayOrder: 0,
      isDone: false,
      isProjection: false,
      kindLabel: 'Evento académico',
      location: 'Sala 12',
      statusLabel: 'Pendiente',
      timeLabel: '10:00 – 12:00',
    })
  })

  it('preserves all-day ranges and uses a neutral color when no group exists', () => {
    const allDayEvent: CalendarEvent = {
      ...baseEvent,
      endAt: '2026-09-04',
      id: 'event-2',
      isAllDay: true,
      kind: 'personal',
      personalGroupId: 'group-1',
      startAt: '2026-09-02',
      status: 'completed',
      subjectId: null,
      title: 'Cumpleaños',
    }

    const mappedEvents = mapDomainEventsToCalendarEvents([allDayEvent], {
      personalGroups: [],
      subjects: [],
    })

    expect(mappedEvents[0]).toMatchObject({
      allDay: true,
      end: '2026-09-05',
      extendedProps: {
        accentColor: '#5E6B65',
        isDone: true,
        statusLabel: 'Completado',
      },
      start: '2026-09-02',
      title: 'Cumpleaños',
    })
    expect(mappedEvents[0]?.classNames).toContain('calendar-event-completed')
  })

  it('marks habit projections as secondary items with their own origin', () => {
    const item: CalendarDisplayItem = {
      allDay: true,
      color: '#8A5A20',
      description: null,
      endDate: null,
      habitId: 'habit-1',
      id: 'habit-occurrence:habit-1:2026-09-02',
      recurringTaskId: null,
      source: 'habit_occurrence',
      startDate: '2026-09-02',
      statusLabel: 'Completado',
      title: 'Leer',
    }

    expect(mapDisplayItemToCalendarEvent(item)).toMatchObject({
      backgroundColor: 'transparent',
      extendedProps: {
        displayOrder: 1,
        isDone: true,
        isProjection: true,
        kindLabel: 'Hábito',
        statusLabel: 'Completado',
      },
      title: 'Leer',
    })
  })
})
