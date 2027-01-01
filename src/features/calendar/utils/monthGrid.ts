import { getDateParts } from '../../../lib/dates/dateLabels.ts'
import { shiftDateKey } from '../../../lib/dates/dateUtils.ts'

function toDateKey(year: number, monthIndex: number, day: number): string {
  const date = new Date(Date.UTC(year, monthIndex, day))
  return date.toISOString().slice(0, 10)
}

/** Full weeks, starting on Monday, that contain the month of the given date. */
export function getMonthGridDates(dateKey: string): string[] {
  const parts = getDateParts(dateKey)
  if (!parts) return []

  const firstDay = toDateKey(parts.year, parts.monthIndex, 1)
  const lastDay = toDateKey(parts.year, parts.monthIndex + 1, 0)
  const leadingDays = (new Date(`${firstDay}T00:00:00Z`).getUTCDay() + 6) % 7
  const trailingDays = (7 - new Date(`${lastDay}T00:00:00Z`).getUTCDay()) % 7
  const start = shiftDateKey(firstDay, -leadingDays)
  const end = shiftDateKey(lastDay, trailingDays)
  const dates: string[] = []

  for (let current = start; current <= end; current = shiftDateKey(current, 1)) {
    dates.push(current)
  }

  return dates
}

/** Same day in another month, limited to the last day that month has. */
export function shiftMonth(dateKey: string, months: number): string {
  const parts = getDateParts(dateKey)
  if (!parts) return dateKey

  const lastDay = Number(toDateKey(parts.year, parts.monthIndex + months + 1, 0).slice(8))
  return toDateKey(parts.year, parts.monthIndex + months, Math.min(parts.day, lastDay))
}
