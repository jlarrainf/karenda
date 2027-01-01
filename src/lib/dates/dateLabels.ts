import { getLocalDateKey, shiftDateKey } from './dateUtils.ts'

const WEEKDAYS = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
]
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

interface DateParts {
  day: number
  month: string
  monthIndex: number
  weekday: string
  year: number
}

export function getTodayKey(): string {
  return getLocalDateKey(new Date().toISOString())
}

export function getDateParts(dateKey: string): DateParts | null {
  const [year, month, day] = dateKey.slice(0, 10).split('-').map(Number)

  if (!year || !month || !day) return null

  const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()]
  const monthName = MONTHS[month - 1]

  return weekday && monthName
    ? { day, month: monthName, monthIndex: month - 1, weekday, year }
    : null
}

export function capitalizeFirst(value: string): string {
  return value.charAt(0).toLocaleUpperCase('es') + value.slice(1)
}

/** `miércoles 18 de noviembre`, adding the year when it is not the current one. */
export function formatDate(
  dateKey: string,
  { weekday = true, year }: { weekday?: boolean; year?: boolean } = {},
): string {
  const parts = getDateParts(dateKey)
  if (!parts) return dateKey

  const showsYear = year ?? parts.year !== new Date().getFullYear()

  return [
    weekday ? `${parts.weekday} ` : '',
    `${parts.day} de ${parts.month}`,
    showsYear ? ` de ${parts.year}` : '',
  ].join('')
}

export function formatMonth(dateKey: string): string {
  const parts = getDateParts(dateKey)
  return parts ? capitalizeFirst(`${parts.month} ${parts.year}`) : dateKey
}

/** Both limits are inclusive. */
export function formatDateRange(startKey: string, endKey: string): string {
  const start = getDateParts(startKey)
  const end = getDateParts(endKey)

  if (!start || !end) return `${startKey} – ${endKey}`
  if (startKey === endKey) return formatDate(startKey)
  if (start.year !== end.year) {
    return `${formatDate(startKey, { weekday: false, year: true })} – ${formatDate(endKey, { weekday: false, year: true })}`
  }
  if (start.monthIndex !== end.monthIndex) {
    return `${start.day} de ${start.month} – ${formatDate(endKey, { weekday: false })}`
  }

  return `${start.day} – ${formatDate(endKey, { weekday: false })}`
}

export function formatTime(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? value
    : `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** A timestamp such as `hoy a las 10:20` or `12 de octubre a las 09:05`. */
export function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'fecha no disponible'

  const dateKey = getLocalDateKey(value)
  const todayKey = getTodayKey()
  const dayLabel =
    dateKey === todayKey
      ? 'hoy'
      : dateKey === shiftDateKey(todayKey, -1)
        ? 'ayer'
        : formatDate(dateKey, { weekday: false })

  return `${dayLabel} a las ${formatTime(value)}`
}

/** `16 – 22 nov` or `mié 18 nov`, for narrow headers. */
export function formatShortDateRange(startKey: string, endKey = startKey): string {
  const start = getDateParts(startKey)
  const end = getDateParts(endKey)
  if (!start || !end) return startKey

  const endLabel = `${end.day} ${end.month.slice(0, 3)}`
  if (startKey === endKey) return `${end.weekday.slice(0, 3)} ${endLabel}`

  return start.monthIndex === end.monthIndex
    ? `${start.day} – ${endLabel}`
    : `${start.day} ${start.month.slice(0, 3)} – ${endLabel}`
}

export function getRelativeDayLabel(dateKey: string, todayKey: string): string | null {
  if (dateKey === todayKey) return 'hoy'
  if (dateKey === shiftDateKey(todayKey, 1)) return 'mañana'
  return null
}

interface ScheduledItem {
  endAt: string | null
  isAllDay: boolean
  startAt: string
}

/** Short schedule for a row that is already placed under its date. */
export function formatScheduleTime(event: ScheduledItem): string {
  const startKey = getLocalDateKey(event.startAt, event.isAllDay)
  const endKey = event.endAt ? getLocalDateKey(event.endAt, event.isAllDay) : startKey

  if (event.isAllDay) {
    return endKey > startKey
      ? `Hasta el ${formatDate(endKey, { weekday: false })}`
      : 'Todo el día'
  }

  if (!event.endAt) return formatTime(event.startAt)

  return endKey === startKey
    ? `${formatTime(event.startAt)} – ${formatTime(event.endAt)}`
    : `${formatTime(event.startAt)} – ${formatDate(endKey, { weekday: false })}, ${formatTime(event.endAt)}`
}
