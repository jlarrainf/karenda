import type { CalendarView } from '../../../stores/calendarStore.ts'
import {
  capitalizeFirst,
  formatDate,
  formatDateRange,
  formatMonth,
  formatShortDateRange,
} from '../../../lib/dates/dateLabels.ts'
import { getWeekStart, shiftDateKey } from '../../../lib/dates/dateUtils.ts'
import { shiftMonth } from './monthGrid.ts'

export type GridView = Exclude<CalendarView, 'agenda'>

const GRID_VIEW_TYPES: Record<GridView, string> = {
  day: 'timeGridDay',
  month: 'dayGridMonth',
  week: 'timeGridWeek',
}

const PERIOD_NAMES: Record<GridView, { next: string; previous: string }> = {
  day: { next: 'Día siguiente', previous: 'Día anterior' },
  month: { next: 'Mes siguiente', previous: 'Mes anterior' },
  week: { next: 'Semana siguiente', previous: 'Semana anterior' },
}

export function getGridViewType(view: GridView): string {
  return GRID_VIEW_TYPES[view]
}

export function getPeriodNames(view: GridView): { next: string; previous: string } {
  return PERIOD_NAMES[view]
}

export function getPeriodTitle(
  view: CalendarView,
  dateKey: string,
  isShort = false,
): string {
  if (view === 'agenda') return 'Agenda'
  if (view === 'month') return formatMonth(dateKey)
  if (view === 'day') {
    return capitalizeFirst(isShort ? formatShortDateRange(dateKey) : formatDate(dateKey))
  }

  const weekStart = getWeekStart(dateKey)
  const weekEnd = shiftDateKey(weekStart, 6)
  return isShort
    ? formatShortDateRange(weekStart, weekEnd)
    : formatDateRange(weekStart, weekEnd)
}

export function isDateInPeriod(
  view: GridView,
  focusDate: string,
  dateKey: string,
): boolean {
  if (view === 'month') return focusDate.slice(0, 7) === dateKey.slice(0, 7)
  if (view === 'week') return getWeekStart(focusDate) === getWeekStart(dateKey)
  return focusDate === dateKey
}

/** Moves one period and lands on today when the new month contains it. */
export function shiftPeriod(
  view: GridView,
  focusDate: string,
  direction: -1 | 1,
  todayKey: string,
): string {
  if (view === 'day') return shiftDateKey(focusDate, direction)
  if (view === 'week') return shiftDateKey(focusDate, direction * 7)

  const target = shiftMonth(focusDate, direction)
  return isDateInPeriod('month', target, todayKey) ? todayKey : `${target.slice(0, 7)}-01`
}
