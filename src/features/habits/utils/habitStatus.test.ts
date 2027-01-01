import { describe, expect, it } from 'vitest'
import type { HabitLog, HabitOccurrenceResult } from '../../../types/domain.ts'
import { getRemovableLogId, sortOccurrencesByAttention } from './habitStatus.ts'

const occurrence = { logId: 'log-1' } as HabitOccurrenceResult
const log = { id: 'log-1', source: 'manual' } as HabitLog

describe('habitStatus', () => {
  it('lists pending habits first and skipped ones last', () => {
    const sorted = sortOccurrencesByAttention([
      { status: 'skipped' },
      { status: 'completed' },
      { status: 'partial' },
      { status: 'pending' },
    ])

    expect(sorted.map((item) => item.status)).toEqual([
      'partial',
      'pending',
      'completed',
      'skipped',
    ])
  })

  it('only allows removing manual records', () => {
    expect(getRemovableLogId(occurrence, [log])).toBe('log-1')
    expect(getRemovableLogId(occurrence, [{ ...log, source: 'koreader' }])).toBeNull()
    expect(getRemovableLogId({ ...occurrence, logId: null }, [log])).toBeNull()
  })
})
