import { useEffect } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { StatusPage } from '../components/feedback/StatusPage.tsx'
import { Button } from '../components/ui/Button.tsx'
import { useSessionStore } from '../stores/sessionStore.ts'

export function ProtectedRoute() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, isInitialized, isLoading, error, initialize, retry, startLogin } = useSessionStore()

  useEffect(() => {
    void initialize()
  }, [initialize])

  if (!isInitialized || isLoading) {
    return (
      <section
        aria-busy="true"
        aria-live="polite"
        className="flex min-h-[80dvh] items-center justify-center px-6 text-sm text-ink-muted"
        id="main-content"
      >
        Comprobando tu sesión…
      </section>
    )
  }

  if (error && !user) {
    return (
      <StatusPage
        actions={
          <>
            <Button onClick={() => void retry()}>Intentar nuevamente</Button>
            <Button
              onClick={() => {
                const from = `${location.pathname}${location.search}`
                startLogin()
                navigate('/login', { replace: true, state: { from } })
              }}
              variant="secondary"
            >
              Iniciar sesión nuevamente
            </Button>
          </>
        }
        isAlert
        title="No pudimos comprobar tu sesión"
      >
        {error}
      </StatusPage>
    )
  }

  if (!user) {
    return (
      <Navigate
        replace
        state={{ from: `${location.pathname}${location.search}` }}
        to="/login"
      />
    )
  }

  return <Outlet />
}
