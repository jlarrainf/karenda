import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { McpConnectionsPage } from './McpConnectionsPage.tsx'

const mocks = vi.hoisted(() => ({
  getCurrentAccessToken: vi.fn(async () => 'access-token'),
  getMcpBaseUrl: vi.fn((): string | null => 'https://mcp.example/karenda-mcp'),
}))

vi.mock('../../../lib/backend/client.ts', () => mocks)

const grant = {
  clientName: 'Claude',
  grantedAt: '2026-09-01T12:00:00.000Z',
  id: 'grant-1',
  lastUsedAt: null,
  revokedAt: null as string | null,
  scopes: ['events:read', 'events:write'],
}

describe('McpConnectionsPage', () => {
  const fetchMock = vi.fn()
  let isRevoked = false

  beforeEach(() => {
    isRevoked = false
    fetchMock.mockReset()
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/revoke')) {
        isRevoked = true
        return { json: async () => ({ revoked_count: 1 }), ok: true }
      }
      return {
        json: async () => ({
          grants: [{ ...grant, revokedAt: isRevoked ? '2026-09-02T12:00:00.000Z' : null }],
        }),
        ok: true,
      }
    })
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('copies the address that an assistant needs', async () => {
    const user = userEvent.setup()
    render(<McpConnectionsPage />)

    await user.click(await screen.findByRole('button', { name: 'Copiar dirección' }))

    expect(await screen.findByText('Dirección copiada al portapapeles.')).toBeVisible()
    expect(await navigator.clipboard.readText()).toBe(
      'https://mcp.example/karenda-mcp/mcp',
    )
  })

  it('revokes one assistant only after confirmation', async () => {
    const user = userEvent.setup()
    render(<McpConnectionsPage />)

    expect(await screen.findByText('leer, crear y editar')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Revocar acceso' }))
    expect(fetchMock).toHaveBeenCalledOnce()

    const dialog = screen.getByRole('alertdialog', {
      name: '¿Revocar el acceso de Claude?',
    })
    await user.click(within(dialog).getByRole('button', { name: 'Revocar acceso' }))

    expect(await screen.findByText('Se revocó 1 conexión.')).toBeVisible()
    expect(await screen.findByText('Todavía no hay asistentes conectados')).toBeVisible()
    expect(screen.getByText('Conexiones revocadas (1)')).toBeVisible()
    expect(fetchMock).toHaveBeenCalledWith(
      'https://mcp.example/karenda-mcp/oauth/grants/revoke',
      expect.objectContaining({ method: 'POST' }),
    )
  })
})
