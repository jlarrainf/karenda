import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit, HabitLog, HabitOccurrenceResult } from '../../../types/domain.ts'
import { HabitTodayView } from './HabitTodayView.tsx'

const habit: Habit = {
  calendarEnabled: false,
  calendarSchedule: null,
  color: null,
  createdAt: '2026-09-01T10:00:00.000Z',
  description: null,
  endDate: null,
  evaluationMode: 'scheduled_occurrence',
  goalValue: 1,
  id: 'habit-1',
  lifecycleStatus: 'active',
  missPolicy: 'mark_missed',
  name: 'Leer',
  notePolicy: 'both',
  ownerId: '22222222-2222-4222-8222-222222222222',
  personalGroupId: null,
  quotaPeriod: null,
  schedule: {
    anchorDate: null,
    dayOfMonth: null,
    interval: 1,
    unit: 'day',
    weekdays: [],
  },
  startDate: '2026-09-01',
  statsEnabled: true,
  subjectId: null,
  trackingType: 'boolean',
  unit: null,
  updatedAt: '2026-09-01T10:00:00.000Z',
}

const log: HabitLog = {
  createdAt: '2026-09-02T10:00:00.000Z',
  externalId: null,
  habitId: habit.id,
  id: 'log-1',
  koreaderLinkId: null,
  localDate: '2026-09-02',
  ownerId: habit.ownerId,
  source: 'manual',
  status: 'completed',
  updatedAt: '2026-09-02T10:00:00.000Z',
  value: 1,
}

const occurrence = {
  goalValue: 1,
  habitId: habit.id,
  id: 'occurrence-1',
  localDate: '2026-09-02',
  logId: log.id,
  status: 'completed',
  value: 1,
} as HabitOccurrenceResult

const actions = {
  onArchive: vi.fn(),
  onEdit: vi.fn(),
  onNote: vi.fn(),
  onPauseToggle: vi.fn(),
  onScheduleChange: vi.fn(),
}
const onLog = vi.fn()
const onRemoveLog = vi.fn()

function renderView(
  overrides: Partial<Parameters<typeof HabitTodayView>[0]> = {},
) {
  return render(
    <HabitTodayView
      actions={actions}
      getRelationName={() => null}
      habits={[habit]}
      hasActiveFilters={false}
      isLoading={false}
      isSaving={false}
      logs={[log]}
      occurrences={[occurrence]}
      onClearFilters={vi.fn()}
      onCreate={vi.fn()}
      onLog={onLog}
      onRemoveLog={onRemoveLog}
      {...overrides}
    />,
  )
}

describe('HabitTodayView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('removes a manual record when the completed habit is unchecked', async () => {
    const user = userEvent.setup()
    renderView()

    await user.click(screen.getByRole('button', { name: 'Quitar el registro de Leer' }))

    expect(onRemoveLog).toHaveBeenCalledWith(log.id)
    expect(onLog).not.toHaveBeenCalled()
  })

  it('does not remove a record that KOReader owns', () => {
    renderView({ logs: [{ ...log, source: 'koreader' }] })

    expect(
      screen.getByRole('button', { name: 'Leer: completado desde KOReader' }),
    ).toBeDisabled()
  })

  it('keeps a paused habit within reach so it can be resumed', async () => {
    const user = userEvent.setup()
    const pausedHabit: Habit = { ...habit, lifecycleStatus: 'paused' }
    renderView({ habits: [pausedHabit], logs: [], occurrences: [] })

    expect(screen.getByText('Nada programado para este día')).toBeVisible()

    await user.click(screen.getByText('Otros hábitos (1)'))
    await user.click(screen.getByRole('button', { name: 'Reanudar Leer' }))

    expect(actions.onPauseToggle).toHaveBeenCalledWith(pausedHabit)
  })
})
