import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NoteTargetNavigation } from './NoteTargetNavigation.tsx'

describe('NoteTargetNavigation', () => {
  it('offers every destination and reports the selected target', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()

    render(
      <NoteTargetNavigation
        onSelect={onSelect}
        personalGroups={[{ color: null, id: 'group-1', name: 'Salud' }]}
        section={{ targetId: 'subject-1', targetType: 'subject' }}
        subjects={[{ color: '#2F625A', id: 'subject-1', name: 'Álgebra' }]}
      />,
    )

    expect(screen.getByRole('group', { name: 'Destinos de notas' })).toBeVisible()
    expect(screen.getByRole('button', { name: /Todos los ramos/ })).toBeVisible()
    expect(screen.getByRole('button', { name: /Álgebra/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(screen.getByRole('button', { name: /Todos los ramos/ }))

    expect(onSelect).toHaveBeenCalledWith({ targetType: 'all_subjects' })

    await user.click(screen.getByRole('button', { name: 'Salud' }))

    expect(onSelect).toHaveBeenCalledWith({
      targetId: 'group-1',
      targetType: 'personal_group',
    })

    await user.click(screen.getByRole('button', { name: 'Hábitos' }))

    expect(onSelect).toHaveBeenCalledWith({ targetType: 'habits' })
  })
})
