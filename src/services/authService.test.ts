import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SESSION_EXPIRED_EVENT } from './errors.ts'
import {
  getCurrentUser,
  onAuthStateChange,
  register,
  requireCurrentUserId,
  signIn,
  signOut,
  verifyEmail,
} from './authService.ts'

const mocks = vi.hoisted(() => ({
  auth: {
    getUser: vi.fn(),
    onAuthStateChange: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    signUp: vi.fn(),
    verifyOtp: vi.fn(),
  },
  clearPersistedAuthSession: vi.fn(),
}))

vi.mock('../lib/backend/client.ts', () => ({
  backend: { auth: mocks.auth },
  clearPersistedAuthSession: mocks.clearPersistedAuthSession,
}))

const providerUser = {
  app_metadata: {},
  aud: 'authenticated',
  created_at: '2026-08-30T10:00:00.000Z',
  email: 'student@example.com',
  id: 'user-1',
  user_metadata: {},
}
const accountUser = { email: 'student@example.com', id: 'user-1' }

function authError(status: number, code: string, name = 'AuthApiError') {
  return Object.assign(new Error(code), { code, name, status })
}

describe('authService', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('validates registration before calling the backend and normalizes payload fields', async () => {
    mocks.auth.signUp.mockResolvedValue({
      data: { session: {}, user: providerUser },
      error: null,
    })

    await expect(
      register({
        email: '  student@example.com ',
        name: '  Estudiante  ',
        password: 'secret-password',
      }),
    ).resolves.toEqual({ requiresEmailVerification: false, user: accountUser })
    expect(mocks.auth.signUp).toHaveBeenCalledWith({
      email: 'student@example.com',
      options: { data: { name: 'Estudiante' } },
      password: 'secret-password',
    })

    await expect(
      register({ email: 'invalid', password: 'short' }),
    ).rejects.toMatchObject({ code: 'validation' })
    expect(mocks.auth.signUp).toHaveBeenCalledOnce()
  })

  it('requires verification when registration does not open a session', async () => {
    mocks.auth.signUp.mockResolvedValue({
      data: { session: null, user: providerUser },
      error: null,
    })

    await expect(
      register({ email: 'student@example.com', password: 'secret-password' }),
    ).resolves.toMatchObject({ requiresEmailVerification: true })
  })

  it('signs in and explains wrong credentials', async () => {
    mocks.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: {}, user: providerUser },
      error: null,
    })
    await expect(
      signIn({ email: ' student@example.com ', password: 'secret-password' }),
    ).resolves.toEqual({ user: accountUser })
    expect(mocks.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'student@example.com',
      password: 'secret-password',
    })

    mocks.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: authError(400, 'invalid_credentials'),
    })
    await expect(
      signIn({ email: 'student@example.com', password: 'wrong-password' }),
    ).rejects.toMatchObject({ message: 'El correo o la contraseña no son correctos.' })
  })

  it('verifies the six digit code sent by email', async () => {
    mocks.auth.verifyOtp.mockResolvedValue({
      data: { session: {}, user: providerUser },
      error: null,
    })

    await expect(
      verifyEmail({ email: 'student@example.com', otp: '123456' }),
    ).resolves.toEqual({ user: accountUser })
    expect(mocks.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'student@example.com',
      token: '123456',
      type: 'email',
    })
  })

  it('treats visitors without a session as signed out, not expired', async () => {
    const onExpired = vi.fn()
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    mocks.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: authError(400, '', 'AuthSessionMissingError'),
    })

    await expect(getCurrentUser()).resolves.toBeNull()
    expect(onExpired).not.toHaveBeenCalled()
    expect(mocks.clearPersistedAuthSession).not.toHaveBeenCalled()

    await expect(requireCurrentUserId()).rejects.toMatchObject({ code: 'unauthenticated' })
    expect(onExpired).toHaveBeenCalledOnce()
    window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  })

  it.each([
    [400, 'refresh_token_not_found'],
    [401, 'bad_jwt'],
    [403, 'session_not_found'],
  ])('clears an unusable session answered with %i %s', async (status, code) => {
    mocks.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: authError(status, code),
    })

    await expect(getCurrentUser()).resolves.toBeNull()
    expect(mocks.clearPersistedAuthSession).toHaveBeenCalledOnce()
  })

  it('keeps the session when the backend cannot be reached', async () => {
    mocks.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: Object.assign(new Error('Failed to fetch'), {
        name: 'AuthRetryableFetchError',
        status: 0,
      }),
    })

    await expect(getCurrentUser()).rejects.toMatchObject({ code: 'network' })
    expect(mocks.clearPersistedAuthSession).not.toHaveBeenCalled()
  })

  it('signs out only the current device', async () => {
    mocks.auth.signOut.mockResolvedValue({ error: null })

    await signOut()

    expect(mocks.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('ignores repeated sign-in events for the same account', () => {
    vi.useFakeTimers()
    const unsubscribe = vi.fn()
    mocks.auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe } } })
    const callback = vi.fn()

    const removeListener = onAuthStateChange(callback)
    const emit = mocks.auth.onAuthStateChange.mock.calls[0]![0] as (
      event: string,
      session: { user: { id: string } } | null,
    ) => void

    emit('INITIAL_SESSION', { user: { id: 'user-1' } })
    emit('SIGNED_IN', { user: { id: 'user-1' } })
    emit('TOKEN_REFRESHED', { user: { id: 'user-1' } })
    vi.runAllTimers()
    expect(callback).not.toHaveBeenCalled()

    emit('SIGNED_IN', { user: { id: 'user-2' } })
    // Callbacks must not run while the provider holds its session lock.
    expect(callback).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(callback).toHaveBeenLastCalledWith('signedIn')

    emit('SIGNED_OUT', null)
    vi.runAllTimers()
    expect(callback).toHaveBeenLastCalledWith('signedOut')
    expect(callback).toHaveBeenCalledTimes(2)

    removeListener()
    expect(unsubscribe).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })
})
