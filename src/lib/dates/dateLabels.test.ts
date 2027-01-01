import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  formatDate,
  formatDateRange,
  formatDateTime,
  formatMonth,
  formatScheduleTime,
  getRelativeDayLabel,
} from './dateLabels.ts'

describe('date labels', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 18, 10, 20))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('writes Spanish dates without unnecessary capitals or years', () => {
    expect(formatDate('2026-11-18')).toBe('miércoles 18 de noviembre')
    expect(formatDate('2027-01-04')).toBe('lunes 4 de enero de 2027')
    expect(formatDate('2026-11-18', { weekday: false })).toBe('18 de noviembre')
    expect(formatMonth('2026-11-18')).toBe('Noviembre 2026')
    expect(formatDate('invalid')).toBe('invalid')
  })

  it('shortens ranges that share month or year', () => {
    expect(formatDateRange('2026-11-16', '2026-11-22')).toBe('16 – 22 de noviembre')
    expect(formatDateRange('2026-11-30', '2026-12-06')).toBe(
      '30 de noviembre – 6 de diciembre',
    )
    expect(formatDateRange('2026-12-28', '2027-01-03')).toBe(
      '28 de diciembre de 2026 – 3 de enero de 2027',
    )
  })

  it('describes timestamps relative to today', () => {
    expect(formatDateTime(new Date(2026, 10, 18, 9, 5).toISOString())).toBe(
      'hoy a las 09:05',
    )
    expect(formatDateTime(new Date(2026, 10, 17, 22, 0).toISOString())).toBe(
      'ayer a las 22:00',
    )
    expect(getRelativeDayLabel('2026-11-19', '2026-11-18')).toBe('mañana')
    expect(getRelativeDayLabel('2026-11-20', '2026-11-18')).toBeNull()
  })

  it('summarizes timed, all-day and multi-day schedules', () => {
    const startAt = new Date(2026, 10, 18, 10, 0).toISOString()

    expect(formatScheduleTime({ endAt: null, isAllDay: false, startAt })).toBe('10:00')
    expect(
      formatScheduleTime({
        endAt: new Date(2026, 10, 18, 11, 20).toISOString(),
        isAllDay: false,
        startAt,
      }),
    ).toBe('10:00 – 11:20')
    expect(
      formatScheduleTime({ endAt: null, isAllDay: true, startAt: '2026-11-18' }),
    ).toBe('Todo el día')
    expect(
      formatScheduleTime({ endAt: '2026-11-20', isAllDay: true, startAt: '2026-11-18' }),
    ).toBe('Hasta el 20 de noviembre')
  })
})
