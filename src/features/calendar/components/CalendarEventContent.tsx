import type { EventContentArg } from '@fullcalendar/core'
import { Icon } from '../../../components/ui/Icon.tsx'
import type { CalendarEventDisplayProps } from '../utils/calendarEventMapper.ts'

/** Draws an event inside the Month, Week and Day grids. */
export function CalendarEventContent({ event, view }: EventContentArg) {
  const props = event.extendedProps as CalendarEventDisplayProps
  const isTimedBlock = view.type.startsWith('timeGrid') && !event.allDay
  const durationMinutes =
    event.start && event.end ? (event.end.getTime() - event.start.getTime()) / 60_000 : 60
  const startTime = event.allDay ? null : props.timeLabel.slice(0, 5)
  const summary = `${event.title}, ${props.timeLabel}, ${props.kindLabel}, ${props.statusLabel}`

  if (props.isProjection) {
    return (
      <div
        className="flex min-w-0 items-center gap-1.5 px-1.5 py-0.5 text-xs text-ink-muted"
        title={summary}
      >
        <span
          aria-hidden="true"
          className="grid size-3 shrink-0 place-items-center rounded-[3px] border-[1.5px] text-surface"
          style={{
            backgroundColor: props.isDone ? props.accentColor : undefined,
            borderColor: props.accentColor,
          }}
        >
          {props.isDone ? (
            <Icon className="size-2.5 [stroke-width:4]" name="check" />
          ) : null}
        </span>
        <span
          className={`truncate ${view.type === 'timeGridWeek' ? 'max-sm:sr-only' : ''}`}
        >
          {event.title}
        </span>
        <span className="sr-only">
          , {props.kindLabel}, {props.statusLabel}
        </span>
      </div>
    )
  }

  const titleClassName = props.isDone
    ? 'text-ink-muted line-through decoration-1'
    : 'text-ink'

  return (
    <div
      className={`flex h-full min-w-0 border-l-[3px] text-xs ${isTimedBlock ? 'flex-col px-1.5 py-1 leading-4' : 'items-center gap-1.5 px-1.5 py-[3px]'}`}
      style={{ borderColor: props.accentColor }}
      title={summary}
    >
      {!isTimedBlock && startTime ? (
        <span className="shrink-0 tabular-nums text-ink-muted">{startTime}</span>
      ) : null}
      <span
        className={`min-w-0 font-medium ${titleClassName} ${
          isTimedBlock
            ? `line-clamp-3 break-words ${durationMinutes <= 75 ? 'sm:line-clamp-1' : ''}`
            : 'flex-1 truncate'
        }`}
      >
        {event.title}
      </span>
      {isTimedBlock && durationMinutes >= 45 ? (
        <span className={`mt-0.5 truncate text-ink-muted ${view.type === 'timeGridDay' ? '' : 'max-sm:hidden'}`}>
          {props.timeLabel}
          {props.location ? ` · ${props.location}` : ''}
        </span>
      ) : null}
      {props.isDone && !isTimedBlock ? (
        <Icon className="size-3.5 text-success [stroke-width:2.6]" name="check" />
      ) : null}
      <span className="sr-only">, {props.statusLabel}</span>
    </div>
  )
}
