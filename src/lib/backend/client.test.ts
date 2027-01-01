import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getSession: vi.fn(),
  invoke: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: mocks.createClient.mockImplementation(() => ({
    auth: { getSession: mocks.getSession, signOut: mocks.signOut },
    from: vi.fn(),
    functions: { invoke: mocks.invoke },
    rpc: vi.fn(),
  })),
}))

import {
  AUTH_SESSION_STORAGE_KEY,
  backend,
  clearPersistedAuthSession,
  getCurrentAccessToken,
} from './client.ts'

const clientOptions = mocks.createClient.mock.calls[0]?.[2]

describe('backend client', () => {
  beforeEach(() => {
    mocks.getSession.mockReset()
    mocks.invoke.mockReset()
    mocks.signOut.mockReset()
  })

  it('persists the web session where new tabs can restore it', () => {
    expect(clientOptions.auth).toMatchObject({
      detectSessionInUrl: false,
      persistSession: true,
      storageKey: AUTH_SESSION_STORAGE_KEY,
    })
    // The provider falls back to localStorage when no storage is supplied.
    expect(clientOptions.auth.storage).toBeUndefined()
  })

  it('exposes the current access token and hides unusable sessions', async () => {
    mocks.getSession.mockResolvedValueOnce({
      data: { session: { access_token: 'access-token' } },
      error: null,
    })
    await expect(getCurrentAccessToken()).resolves.toBe('access-token')

    mocks.getSession.mockResolvedValueOnce({ data: { session: null }, error: null })
    await expect(getCurrentAccessToken()).resolves.toBeNull()

    mocks.getSession.mockResolvedValueOnce({
      data: { session: null },
      error: new Error('refresh failed'),
    })
    await expect(getCurrentAccessToken()).resolves.toBeNull()
  })

  it('signs out only this device and tolerates network failures', async () => {
    mocks.signOut.mockRejectedValueOnce(new Error('network failure'))

    await expect(clearPersistedAuthSession()).resolves.toBeUndefined()
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('returns function errors with the status, code and message of the response', async () => {
    mocks.invoke.mockResolvedValueOnce({
      data: null,
      error: {
        context: new Response(
          JSON.stringify({ error_code: 'RATE_LIMITED', message: 'Espera unos minutos.' }),
          { status: 429 },
        ),
      },
    })

    await expect(backend.functions.invoke('karenda-canvas-sync')).resolves.toEqual({
      data: null,
      error: { error: 'RATE_LIMITED', message: 'Espera unos minutos.', statusCode: 429 },
    })
  })

  it('reports unreachable functions as network failures', async () => {
    mocks.invoke.mockResolvedValueOnce({
      data: null,
      error: { context: new TypeError('Failed to fetch') },
    })

    const { error } = await backend.functions.invoke('karenda-canvas-sync')
    expect(error).toMatchObject({ message: 'network failure', statusCode: 0 })
  })
})
