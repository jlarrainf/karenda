import type { Ref } from 'react'
import type {
  DateSelectArg,
  DatesSetArg,
  DayHeaderContentArg,
  EventClickArg,
  EventInput,
} from '@fullcalendar/core'
import spanishLocale from '@fullcalendar/core/locales/es'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin, { type DateClickArg } from '@fullcalendar/interaction'
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/timegrid'
import { formatTime, getDateParts } from '../../../lib/dates/dateLabels.ts'
import { getLocalDateKey, shiftDateKey } from '../../../lib/dates/dateUtils.ts'
import { getGridViewType, type GridView } from '../utils/calendarNavigation.ts'
import { CalendarEventContent } from './CalendarEventContent.tsx'
import type { EventSchedulePreset } from './EventForm.tsx'

interface CalendarGridProps {
  events: EventInput[]
  initialDate: string
  onCreate: (preset: EventSchedulePreset) => void
  onDatesSet?: (info: DatesSetArg) => void
  onOpenDay: (dateKey: string) => void
  onSelectEvent: (id: string) => void
  ref: Ref<FullCalendar>
  view: GridView
}

const locales = [spanishLocale]
const plugins = [dayGridPlugin, timeGridPlugin, interactionPlugin]
const slotLabelFormat = { hour: '2-digit', hour12: false, minute: '2-digit' } as const
const viewOptions = { timeGrid: { dayMaxEvents: 3 } }

function toDateKey(date: Date): string {
  return getLocalDateKey(date.toISOString())
}

function DayHeader({ date, isToday, text, view }: DayHeaderContentArg) {
  // Month headers carry a placeholder date, so only their text is reliable.
  if (view.type === 'dayGridMonth') return <>{text}</>

  const weekday = getDateParts(toDateKey(date))?.weekday.slice(0, 3)

  return (
    <span className="flex flex-col items-center gap-0.5">
      <span className={isToday ? 'text-brand-strong' : ''}>{weekday}</span>
      <span
        className={`grid h-8 min-w-8 place-items-center rounded-[9px] text-lg tabular-nums ${isToday ? 'bg-brand text-surface' : 'text-ink'}`}
      >
        {date.getDate()}
      </span>
    </span>
  )
}

function getSelectionPreset(info: DateSelectArg): EventSchedulePreset {
  const startDate = toDateKey(info.start)

  if (info.allDay) {
    const endDate = shiftDateKey(toDateKey(info.end), -1)
    return {
      endDate: endDate > startDate ? endDate : undefined,
      isAllDay: true,
      startDate,
    }
  }

  const endDate = toDateKey(info.end)
  return {
    endDate: endDate > startDate ? endDate : undefined,
    endTime: formatTime(info.end.toISOString()),
    startDate,
    startTime: formatTime(info.start.toISOString()),
  }
}

export function CalendarGrid({
  events,
  initialDate,
  onCreate,
  onDatesSet,
  onOpenDay,
  onSelectEvent,
  ref,
  view,
}: CalendarGridProps) {
  const handleDateClick = (info: DateClickArg) => {
    const startDate = toDateKey(info.date)

    if (!info.allDay) {
      onCreate({ startDate, startTime: formatTime(info.date.toISOString()) })
      return
    }

    // A month cell only knows the date; the all-day row of a week is explicit.
    onCreate({ isAllDay: info.view.type !== 'dayGridMonth', startDate })
  }

  return (
    <FullCalendar
      allDayText="Todo el día"
      dateClick={handleDateClick}
      datesSet={onDatesSet}
      dayHeaderContent={DayHeader}
      dayMaxEvents
      eventClick={(info: EventClickArg) => {
        info.jsEvent.preventDefault()
        onSelectEvent(info.event.id)
      }}
      eventContent={CalendarEventContent}
      eventDisplay="block"
      eventInteractive
      eventOrder="displayOrder,start,-duration,title"
      events={events}
      expandRows
      firstDay={1}
      headerToolbar={false}
      height="100%"
      initialDate={initialDate}
      initialView={getGridViewType(view)}
      locale={spanishLocale}
      locales={locales}
      navLinkDayClick={(date) => onOpenDay(toDateKey(date))}
      navLinks
      nowIndicator
      plugins={plugins}
      ref={ref}
      scrollTime="07:00:00"
      select={(info) => {
        info.view.calendar.unselect()
        onCreate(getSelectionPreset(info))
      }}
      selectMinDistance={8}
      selectable
      slotEventOverlap={false}
      slotLabelFormat={slotLabelFormat}
      views={viewOptions}
    />
  )
}
