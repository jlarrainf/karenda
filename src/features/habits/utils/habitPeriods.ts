import { shiftDateKey } from '../../../lib/dates/dateUtils.ts'
import type { HabitRange } from '../../../services/habitValidation.ts'

export type HistoryLength = 14 | 28
export type StatisticsPeriod = 'day' | 'month' | 'year'

function earliest(left: string, right: string): string {
  return left < right ? left : right
}

export function getHistoryRange(endDate: string, length: HistoryLength): HabitRange {
  return { endDate, startDate: shiftDateKey(endDate, 1 - length) }
}

/** Moves one full period without going past today. */
export function shiftHistoryRange(
  range: HabitRange,
  length: HistoryLength,
  direction: -1 | 1,
  today: string,
): HabitRange {
  return getHistoryRange(
    earliest(shiftDateKey(range.endDate, direction * length), today),
    length,
  )
}

/** Months and years in progress end today so they only count elapsed days. */
export function getStatisticsRange(
  dateKey: string,
  period: StatisticsPeriod,
  today: string,
): HabitRange {
  if (period === 'day') return { endDate: dateKey, startDate: dateKey }

  if (period === 'year') {
    const year = dateKey.slice(0, 4)
    return { endDate: earliest(`${year}-12-31`, today), startDate: `${year}-01-01` }
  }

  const [year, month] = dateKey.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const monthKey = dateKey.slice(0, 7)
  return { endDate: earliest(`${monthKey}-${lastDay}`, today), startDate: `${monthKey}-01` }
}

export function shiftStatisticsDate(
  startDate: string,
  period: StatisticsPeriod,
  direction: -1 | 1,
): string {
  if (period === 'day') return shiftDateKey(startDate, direction)

  const [year, month] = startDate.split('-').map(Number)
  const target =
    period === 'year'
      ? new Date(Date.UTC(year + direction, 0, 1))
      : new Date(Date.UTC(year, month - 1 + direction, 1))
  return target.toISOString().slice(0, 10)
}
