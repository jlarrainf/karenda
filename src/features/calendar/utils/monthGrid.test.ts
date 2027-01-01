import { describe, expect, it } from 'vitest'
import { getMonthGridDates, shiftMonth } from './monthGrid.ts'

describe('month grid', () => {
  it('returns complete weeks from Monday to Sunday', () => {
    const november = getMonthGridDates('2026-11-18')

    expect(november[0]).toBe('2026-10-26')
    expect(november.at(-1)).toBe('2026-12-06')
    expect(november).toHaveLength(42)
    // February 2027 starts on Monday and ends on Sunday.
    expect(getMonthGridDates('2027-02-10')).toHaveLength(28)
  })

  it('keeps the day when moving between months and limits it to the last one', () => {
    expect(shiftMonth('2026-11-18', 1)).toBe('2026-12-18')
    expect(shiftMonth('2027-01-31', 1)).toBe('2027-02-28')
    expect(shiftMonth('2027-01-15', -1)).toBe('2026-12-15')
  })
})
