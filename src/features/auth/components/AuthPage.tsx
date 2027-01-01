import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm, type FieldErrors } from 'react-hook-form'
import { BrandMark } from '../../../components/layout/BrandMark.tsx'
import { Button } from '../../../components/ui/Button.tsx'
import { TextField } from '../../../components/ui/FormField.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import {
  capitalizeFirst,
  formatDate,
  getDateParts,
  getTodayKey,
} from '../../../lib/dates/dateLabels.ts'
import {
  emailVerificationInputSchema,
  registerInputSchema,
  signInInputSchema,
} from '../../../services/validation.ts'
import { useSessionStore } from '../../../stores/sessionStore.ts'

interface AuthPageProps {
  mode: 'login' | 'register'
}

interface AuthFormValues {
  name: string
  email: string
  password: string
  confirmPassword: string
}

function getSafeRedirectPath(state: unknown): string {
  if (typeof state !== 'object' || state === null) {
    return '/calendar'
  }

  const from = (state as { from?: unknown }).from

  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) {
    return from
  }

  return '/calendar'
}

/** Accounts are created by invitation unless the deployment opens registration. */
function isSignupEnabled(): boolean {
  return import.meta.env.VITE_SIGNUP_ENABLED === 'true'
}

function focusFirstError(
  errors: FieldErrors<AuthFormValues>,
  setFocus: (name: keyof AuthFormValues) => void,
) {
  const fieldOrder: (keyof AuthFormValues)[] = [
    'name',
    'email',
    'password',
    'confirmPassword',
  ]
  const firstField = fieldOrder.find((field) => errors[field])

  if (firstField) {
    setFocus(firstField)
  }
}

function AuthLayout({ children }: { children: ReactNode }) {
  const today = getTodayKey()
  const parts = getDateParts(today)

  return (
    <main
      className="grid min-h-dvh bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
      id="main-content"
    >
      <div
        aria-hidden="true"
        className="hidden flex-col justify-between bg-cover p-12 text-cover-ink lg:flex"
      >
        <BrandMark />
        {parts ? (
          <div>
            <p className="text-2xl font-medium">{capitalizeFirst(parts.weekday)}</p>
            <p className="-ml-2 text-[clamp(12rem,24vw,22rem)] font-medium leading-[0.84] tracking-[-0.05em]">
              {parts.day}
            </p>
            <p className="mt-6 text-2xl text-cover-muted">
              {parts.month} de {parts.year}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between gap-4 lg:hidden">
          <BrandMark className="text-ink" />
          <p className="text-right text-sm text-ink-muted">{formatDate(today)}</p>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          {children}
        </div>
      </div>
    </main>
  )
}

const inlineLinkClassName =
  'font-medium text-brand underline underline-offset-2 transition-colors duration-state hover:text-brand-strong'

export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === 'register'
  const canRegister = isSignupEnabled()
  const navigate = useNavigate()
  const location = useLocation()
  const [registrationComplete, setRegistrationComplete] = useState(false)
  const [registrationEmail, setRegistrationEmail] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [verificationError, setVerificationError] = useState<string | null>(null)
  const authError = useSessionStore((state) => state.error)
  const isLoading = useSessionStore((state) => state.isLoading)
  const clearError = useSessionStore((state) => state.clearError)
  const registerAccount = useSessionStore((state) => state.register)
  const verifyEmail = useSessionStore((state) => state.verifyEmail)
  const signIn = useSessionStore((state) => state.signIn)
  const {
    register: registerField,
    handleSubmit,
    clearErrors,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<AuthFormValues>({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
    mode: 'onBlur',
  })

  const onSubmit = async (values: AuthFormValues) => {
    clearError()
    clearErrors()

    if (isRegister) {
      const parsed = registerInputSchema.safeParse({
        email: values.email,
        name: values.name,
        password: values.password,
      })

      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path[0]

          if (field === 'name' || field === 'email' || field === 'password') {
            setError(field, { message: issue.message, type: 'manual' })
          }
        }
        return
      }

      if (values.password !== values.confirmPassword) {
        setError('confirmPassword', {
          message: 'Las contraseñas deben coincidir.',
          type: 'manual',
        })
        return
      }

      const result = await registerAccount({
        email: values.email,
        name: values.name,
        password: values.password,
      })

      if (!result) {
        return
      }

      if (result.requiresEmailVerification) {
        setRegistrationEmail(values.email.trim())
        setVerificationCode('')
        setVerificationError(null)
        setRegistrationComplete(true)
        return
      }

      navigate(getSafeRedirectPath(location.state), { replace: true })
      return
    }

    const parsed = signInInputSchema.safeParse({
      email: values.email,
      password: values.password,
    })

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0]

        if (field === 'email' || field === 'password') {
          setError(field, { message: issue.message, type: 'manual' })
        }
      }
      return
    }

    const result = await signIn({
      email: values.email,
      password: values.password,
    })

    if (result) {
      navigate(getSafeRedirectPath(location.state), { replace: true })
    }
  }

  const handleVerificationSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearError()
    setVerificationError(null)

    const parsed = emailVerificationInputSchema.safeParse({
      email: registrationEmail,
      otp: verificationCode,
    })

    if (!parsed.success) {
      setVerificationError(parsed.error.issues[0]?.message ?? 'El código no es válido.')
      return
    }

    const result = await verifyEmail(parsed.data)

    if (result) {
      navigate(getSafeRedirectPath(location.state), { replace: true })
    }
  }

  if (isRegister && !canRegister) {
    return (
      <AuthLayout>
        <h1 className="text-title font-semibold leading-9 text-ink">
          El registro está cerrado
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          Por ahora Karenda no admite cuentas nuevas. Si ya tienes una, entra con tu
          correo y tu contraseña.
        </p>
        <Link
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-control bg-brand px-4 text-sm font-medium text-surface transition-colors duration-state hover:bg-brand-strong"
          to="/login"
        >
          Ir a iniciar sesión
        </Link>
      </AuthLayout>
    )
  }

  if (registrationComplete) {
    return (
      <AuthLayout>
        <h1 className="text-title font-semibold leading-9 text-ink">Revisa tu correo</h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted" role="status">
          Enviamos un código a{' '}
          <strong className="font-medium text-ink">{registrationEmail}</strong>. Escríbelo
          para activar tu cuenta.
        </p>
        <form
          aria-busy={isLoading}
          className="mt-8 space-y-5"
          noValidate
          onSubmit={(event) => void handleVerificationSubmit(event)}
        >
          <TextField
            autoComplete="one-time-code"
            error={verificationError ?? undefined}
            id="verification-code"
            inputMode="numeric"
            label="Código de verificación"
            maxLength={6}
            onChange={(event) =>
              setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))
            }
            pattern="[0-9]{6}"
            required
            value={verificationCode}
          />
          {authError ? <Notice tone="danger">{authError}</Notice> : null}
          <Button
            className="w-full"
            isLoading={isLoading}
            loadingLabel="Verificando…"
            type="submit"
          >
            Verificar correo
          </Button>
        </form>
        <p className="mt-6 text-sm text-ink-muted">
          <Link className={inlineLinkClassName} to="/login">
            Ir a iniciar sesión
          </Link>
        </p>
      </AuthLayout>
    )
  }

  const title = isRegister ? 'Crear cuenta' : 'Iniciar sesión'

  return (
    <AuthLayout>
      <h1 className="text-title font-semibold leading-9 text-ink">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-ink-muted">
        {isRegister
          ? 'Tus ramos, entregas y hábitos en un solo calendario.'
          : 'Tu calendario te espera donde lo dejaste.'}
      </p>

      <form
        aria-busy={isLoading}
        className="mt-8 space-y-5"
        noValidate
        onSubmit={(event) =>
          void handleSubmit(onSubmit, (formErrors) =>
            focusFirstError(formErrors, setFocus),
          )(event)
        }
      >
        {isRegister ? (
          <TextField
            autoComplete="name"
            error={errors.name?.message}
            id="name"
            label="Nombre"
            optional
            {...registerField('name')}
          />
        ) : null}
        <TextField
          autoComplete="email"
          error={errors.email?.message}
          id="email"
          inputMode="email"
          label="Correo electrónico"
          required
          spellCheck={false}
          type="email"
          {...registerField('email')}
        />
        <TextField
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          error={errors.password?.message}
          hint={isRegister ? 'Debe tener al menos 6 caracteres.' : undefined}
          id="password"
          label="Contraseña"
          required
          spellCheck={false}
          type="password"
          {...registerField('password')}
        />
        {isRegister ? (
          <TextField
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            id="confirm-password"
            label="Repite tu contraseña"
            required
            spellCheck={false}
            type="password"
            {...registerField('confirmPassword')}
          />
        ) : null}
        {authError ? <Notice tone="danger">{authError}</Notice> : null}
        <Button
          className="w-full"
          isLoading={isLoading}
          loadingLabel={isRegister ? 'Creando cuenta…' : 'Iniciando sesión…'}
          type="submit"
        >
          {title}
        </Button>
      </form>

      {canRegister ? (
        <p className="mt-6 text-sm text-ink-muted">
          {isRegister ? '¿Ya tienes una cuenta?' : '¿Primera vez en Karenda?'}{' '}
          <Link className={inlineLinkClassName} to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Inicia sesión' : 'Crea una cuenta'}
          </Link>
        </p>
      ) : null}
    </AuthLayout>
  )
}
