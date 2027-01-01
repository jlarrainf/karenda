import { describe, expect, it } from 'vitest'
import {
  getHistoryRange,
  getStatisticsRange,
  shiftHistoryRange,
  shiftStatisticsDate,
} from './habitPeriods.ts'

const TODAY = '2026-11-18'

describe('habitPeriods', () => {
  it('shows the last days including today', () => {
    expect(getHistoryRange(TODAY, 14)).toEqual({
      endDate: '2026-11-18',
      startDate: '2026-11-05',
    })
  })

  it('moves whole periods and never goes past today', () => {
    const previous = shiftHistoryRange(getHistoryRange(TODAY, 14), 14, -1, TODAY)

    expect(previous).toEqual({ endDate: '2026-11-04', startDate: '2026-10-22' })
    expect(shiftHistoryRange(previous, 14, 1, TODAY)).toEqual(getHistoryRange(TODAY, 14))
    expect(shiftHistoryRange(getHistoryRange(TODAY, 28), 28, 1, TODAY).endDate).toBe(TODAY)
  })

  it('closes the current month and year today and keeps past ones complete', () => {
    expect(getStatisticsRange(TODAY, 'month', TODAY)).toEqual({
      endDate: '2026-11-18',
      startDate: '2026-11-01',
    })
    expect(getStatisticsRange('2026-02-01', 'month', TODAY).endDate).toBe('2026-02-28')
    expect(getStatisticsRange(TODAY, 'year', TODAY)).toEqual({
      endDate: '2026-11-18',
      startDate: '2026-01-01',
    })
    expect(shiftStatisticsDate('2026-01-01', 'month', -1)).toBe('2025-12-01')
    expect(shiftStatisticsDate('2026-01-01', 'year', -1)).toBe('2025-01-01')
  })
})
