import {
  backend,
  clearPersistedAuthSession,
  type BackendUser,
} from '../lib/backend/client.ts'
import type { AccountUser } from '../types/account.ts'
import {
  AppError,
  notifySessionExpired,
  runBackend,
  runBackendAction,
  toAppError,
} from './errors.ts'
import {
  emailVerificationInputSchema,
  parseInput,
  registerInputSchema,
  signInInputSchema,
  verificationEmailRequestSchema,
  type EmailVerificationInput,
  type RegisterInput,
  type SignInInput,
  type VerificationEmailRequest,
} from './validation.ts'

export interface SignUpResult {
  user: AccountUser | null
  requiresEmailVerification: boolean
}

export interface SignInResult {
  user: AccountUser
}

export type AuthStateEvent = 'signedIn' | 'signedOut'

interface AuthData {
  user: BackendUser | null
}

function toAccountUser(user: BackendUser): AccountUser {
  return { id: user.id, email: user.email ?? null }
}

function requireUser(user: BackendUser | null, fallback: string): AccountUser {
  if (!user) throw new AppError('unknown', fallback)
  return toAccountUser(user)
}

/** The provider answers 400, 401 or 403 when a stored session is unusable. */
function isInvalidSessionError(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status
  return status === 400 || status === 401 || status === 403
}

export async function register(input: RegisterInput): Promise<SignUpResult> {
  const parsed = parseInput(registerInputSchema, input)
  const name = parsed.name?.trim()
  const data = await runBackend<AuthData & { session: unknown }>(
    () =>
      backend.auth.signUp({
        email: parsed.email.trim(),
        password: parsed.password,
        options: {
          ...(name ? { data: { name } } : {}),
          ...(parsed.redirectTo ? { emailRedirectTo: parsed.redirectTo } : {}),
        },
      }),
    'No se pudo crear la cuenta.',
  )

  return {
    user: data.user ? toAccountUser(data.user) : null,
    requiresEmailVerification: !data.session,
  }
}

export async function signIn(input: SignInInput): Promise<SignInResult> {
  const parsed = parseInput(signInInputSchema, input)
  const fallback = 'No se pudo iniciar sesión.'
  const data = await runBackend<AuthData>(
    () =>
      backend.auth.signInWithPassword({
        email: parsed.email.trim(),
        password: parsed.password,
      }),
    fallback,
  )

  return { user: requireUser(data.user, fallback) }
}

export async function getCurrentUser(): Promise<AccountUser | null> {
  const { data, error } = await backend.auth.getUser()

  if (error) {
    // Visitors without a stored session are signed out, not expired.
    if (error.name === 'AuthSessionMissingError') return null

    if (isInvalidSessionError(error)) {
      await clearPersistedAuthSession()
      notifySessionExpired()
      return null
    }

    throw toAppError(error, 'No se pudo comprobar la sesión.')
  }

  return toAccountUser(data.user)
}

export async function requireCurrentUserId(): Promise<string> {
  const user = await getCurrentUser()

  if (!user) {
    notifySessionExpired()
    throw new AppError(
      'unauthenticated',
      'Tu sesión no es válida. Inicia sesión nuevamente.',
    )
  }

  return user.id
}

export async function signOut(): Promise<void> {
  // The local scope keeps other devices and MCP connections signed in.
  await runBackendAction(
    () => backend.auth.signOut({ scope: 'local' }),
    'No se pudo cerrar la sesión.',
  )
}

export function onAuthStateChange(callback: (event: AuthStateEvent) => void): () => void {
  let currentUserId: string | null = null

  const { data } = backend.auth.onAuthStateChange((event, session) => {
    const nextUserId = session?.user.id ?? null
    const previousUserId = currentUserId
    currentUserId = nextUserId

    if (event === 'SIGNED_OUT') {
      // The provider holds its session lock while notifying, so callbacks that
      // query the session must run after the notification finishes.
      setTimeout(() => callback('signedOut'), 0)
      return
    }

    // The provider repeats SIGNED_IN whenever the tab regains focus. Only a
    // different account may discard the data already loaded on screen.
    if (event === 'SIGNED_IN' && nextUserId !== previousUserId) {
      setTimeout(() => callback('signedIn'), 0)
    }
  })

  return () => data.subscription.unsubscribe()
}

export async function resendVerificationEmail(
  input: VerificationEmailRequest,
): Promise<void> {
  const parsed = parseInput(verificationEmailRequestSchema, input)
  await runBackendAction(
    () =>
      backend.auth.resend({
        email: parsed.email.trim(),
        type: 'signup',
        ...(parsed.redirectTo ? { options: { emailRedirectTo: parsed.redirectTo } } : {}),
      }),
    'No se pudo reenviar el correo de verificación.',
  )
}

export async function verifyEmail(
  input: EmailVerificationInput,
): Promise<SignInResult> {
  const parsed = parseInput(emailVerificationInputSchema, input)
  const fallback = 'No se pudo verificar el correo electrónico.'
  const data = await runBackend<AuthData>(
    () =>
      backend.auth.verifyOtp({
        email: parsed.email.trim(),
        token: parsed.otp,
        type: 'email',
      }),
    fallback,
  )

  return { user: requireUser(data.user, fallback) }
}
