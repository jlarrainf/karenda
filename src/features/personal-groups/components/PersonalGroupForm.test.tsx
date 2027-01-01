import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ITEM_COLOR_OPTIONS } from '../../../lib/color/color.ts'
import { PersonalGroupForm } from './PersonalGroupForm.tsx'

describe('PersonalGroupForm', () => {
  it('creates a group without a color by default', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    render(
      <PersonalGroupForm
        group={null}
        isLoading={false}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    await user.type(screen.getByLabelText(/^Nombre/), 'Salud')
    expect(screen.getByRole('radio', { name: 'Sin color' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Guardar grupo' }))

    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
    expect(onSubmit).toHaveBeenCalledWith({ color: null, name: 'Salud' })
  })

  it('reports an empty group name and saves the chosen color', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    render(
      <PersonalGroupForm
        group={null}
        isLoading={false}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    const [firstColor] = ITEM_COLOR_OPTIONS
    await user.click(screen.getByRole('radio', { name: firstColor!.name }))
    await user.click(screen.getByRole('button', { name: 'Guardar grupo' }))

    expect(await screen.findByText('El nombre del grupo es obligatorio.')).toBeVisible()
    expect(onSubmit).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/^Nombre/), 'Salud')
    await user.click(screen.getByRole('button', { name: 'Guardar grupo' }))

    await vi.waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ color: firstColor!.value, name: 'Salud' }),
    )
  })
})
