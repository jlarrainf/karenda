import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '../../../types/domain.ts'
import { CompactMonth } from './CompactMonth.tsx'

const event: CalendarEvent = {
  createdAt: '2026-08-30T10:00:00.000Z',
  description: null,
  endAt: null,
  id: 'event-1',
  isAllDay: true,
  kind: 'personal',
  lateSubmissionDays: null,
  lateSubmissionPenaltyDescription: null,
  location: null,
  ownerId: '22222222-2222-4222-8222-222222222222',
  personalGroupId: null,
  startAt: '2026-09-16',
  status: 'pending',
  subjectId: null,
  title: 'Cita médica',
  updatedAt: '2026-08-30T10:00:00.000Z',
}

function TestMonth({ onCreate }: { onCreate: (dateKey: string) => void }) {
  const [selectedDate, setSelectedDate] = useState('2026-09-15')

  return (
    <CompactMonth
      displayItems={[]}
      events={[event]}
      onCreate={onCreate}
      onSelect={vi.fn()}
      onSelectDate={setSelectedDate}
      onSelectDisplayItem={vi.fn()}
      onToggleStatus={vi.fn()}
      personalGroups={[]}
      selectedDate={selectedDate}
      subjects={[]}
      todayKey="2026-09-15"
    />
  )
}

describe('CompactMonth', () => {
  // Day labels add the year only when it is not the current one.
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 8, 15, 12), toFake: ['Date'] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('lists the chosen day and creates an event on an empty one', async () => {
    const user = userEvent.setup()
    const onCreate = vi.fn()
    render(<TestMonth onCreate={onCreate} />)

    const today = screen.getByRole('button', { name: /^Hoy, .*sin eventos$/ })
    expect(today).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Crear evento' }))
    expect(onCreate).toHaveBeenCalledWith('2026-09-15')

    await user.click(screen.getByRole('button', { name: /16 de septiembre, 1 evento$/ }))
    expect(screen.getByRole('button', { name: 'Abrir Cita médica' })).toBeVisible()
    expect(screen.queryByText('Sin eventos este día.')).not.toBeInTheDocument()
  })

  it('moves the chosen day with the arrow keys', async () => {
    const user = userEvent.setup()
    render(<TestMonth onCreate={vi.fn()} />)

    screen.getByRole('button', { name: /^Hoy, / }).focus()
    await user.keyboard('{ArrowRight}')

    expect(
      screen.getByRole('button', { name: /16 de septiembre, 1 evento$/ }),
    ).toHaveAttribute('aria-pressed', 'true')
  })
})
