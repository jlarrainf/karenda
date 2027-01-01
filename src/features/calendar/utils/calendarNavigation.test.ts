import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPeriodTitle, isDateInPeriod, shiftPeriod } from './calendarNavigation.ts'

describe('calendar navigation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 18, 10, 20))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('names the visible period', () => {
    expect(getPeriodTitle('month', '2026-11-18')).toBe('Noviembre 2026')
    expect(getPeriodTitle('week', '2026-11-22')).toBe('16 – 22 de noviembre')
    expect(getPeriodTitle('day', '2026-11-18')).toBe('Miércoles 18 de noviembre')
    expect(getPeriodTitle('agenda', '2026-11-18')).toBe('Agenda')
    expect(getPeriodTitle('week', '2026-11-30', true)).toBe('30 nov – 6 dic')
    expect(getPeriodTitle('day', '2026-11-18', true)).toBe('Mié 18 nov')
  })

  it('returns to today when moving back to its month', () => {
    const today = '2026-11-18'

    expect(shiftPeriod('month', today, 1, today)).toBe('2026-12-01')
    expect(shiftPeriod('month', '2026-12-01', -1, today)).toBe(today)
    expect(shiftPeriod('week', today, 1, today)).toBe('2026-11-25')
    expect(shiftPeriod('day', today, -1, today)).toBe('2026-11-17')
  })

  it('knows whether a date is already on screen', () => {
    expect(isDateInPeriod('month', '2026-11-18', '2026-11-30')).toBe(true)
    expect(isDateInPeriod('week', '2026-11-18', '2026-11-23')).toBe(false)
    expect(isDateInPeriod('day', '2026-11-18', '2026-11-19')).toBe(false)
  })
})
