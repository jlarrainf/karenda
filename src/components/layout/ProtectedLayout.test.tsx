import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProtectedLayout } from './ProtectedLayout.tsx'

const mocks = vi.hoisted(() => ({
  error: null as string | null,
  isLoading: false,
  signOut: vi.fn().mockResolvedValue(undefined),
  user: { email: 'student@example.com' },
}))

vi.mock('../../stores/sessionStore.ts', () => ({
  useSessionStore: (selector: (state: typeof mocks) => unknown) => selector(mocks),
}))

function renderLayout(path = '/calendar') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <ProtectedLayout />
    </MemoryRouter>,
  )
}

describe('ProtectedLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.error = null
  })

  it('keeps the three main areas one step away on desktop and mobile', () => {
    renderLayout('/habits')

    for (const name of ['Áreas principales', 'Navegación inferior']) {
      const navigation = within(screen.getByRole('navigation', { name }))
      expect(navigation.getByRole('link', { name: 'Calendario' })).toHaveAttribute(
        'href',
        '/calendar',
      )
      expect(navigation.getByRole('link', { name: 'Notas' })).toHaveAttribute(
        'href',
        '/notes',
      )
      expect(navigation.getByRole('link', { name: 'Hábitos' })).toHaveAttribute(
        'aria-current',
        'page',
      )
    }
  })

  it('reserves space for the bottom navigation and the system bar', () => {
    renderLayout()

    expect(screen.getByRole('navigation', { name: 'Navegación inferior' })).toHaveClass(
      'fixed',
      'pb-[var(--safe-area-inset-bottom)]',
    )
    expect(screen.getByRole('main')).toHaveClass(
      'pb-[calc(1.5rem+var(--bottom-nav-height)+var(--safe-area-inset-bottom))]',
    )
  })

  it('opens the secondary destinations in a sheet and returns focus on close', async () => {
    const user = userEvent.setup()
    renderLayout()

    const moreButton = screen.getByRole('button', { name: 'Más' })
    await user.click(moreButton)

    const sheet = screen.getByRole('dialog', { name: 'Más opciones' })
    expect(within(sheet).getByRole('link', { name: 'Asignaturas' })).toBeInTheDocument()
    expect(within(sheet).getByRole('link', { name: 'Asistentes' })).toHaveAttribute(
      'href',
      '/mcp/connections',
    )
    expect(within(sheet).queryByRole('link', { name: 'Calendario' })).toBeNull()

    await user.click(within(sheet).getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog', { name: 'Más opciones' })).toBeNull()
    expect(moreButton).toHaveFocus()
  })

  it('closes the sheet after choosing a destination', async () => {
    const user = userEvent.setup()
    renderLayout()

    await user.click(screen.getByRole('button', { name: 'Más' }))
    await user.click(
      within(screen.getByRole('dialog', { name: 'Más opciones' })).getByRole('link', {
        name: 'Dispositivos',
      }),
    )

    expect(screen.queryByRole('dialog', { name: 'Más opciones' })).toBeNull()
  })

  it('shows the account, its errors and the sign-out action', async () => {
    const user = userEvent.setup()
    mocks.error = 'No se pudo cerrar la sesión.'
    renderLayout()

    const sidebar = within(screen.getByRole('complementary', { name: 'Barra lateral' }))
    expect(sidebar.getByText('student@example.com')).toBeVisible()
    expect(sidebar.getByRole('alert')).toHaveTextContent('No se pudo cerrar la sesión.')

    await user.click(sidebar.getByRole('button', { name: 'Cerrar sesión' }))
    expect(mocks.signOut).toHaveBeenCalledOnce()
  })
})
