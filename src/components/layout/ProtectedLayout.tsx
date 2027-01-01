import { useId, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useSessionStore } from '../../stores/sessionStore.ts'
import { Icon } from '../ui/Icon.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import {
  primaryNavigation,
  secondaryNavigation,
  type NavigationItem,
} from './navigation.ts'

interface AccountPanelProps {
  email: string
  error: string | null
  isLoading: boolean
  onSignOut: () => Promise<void>
  tone: 'cover' | 'surface'
}

function sidebarLinkClassName({ isActive }: { isActive: boolean }) {
  return [
    'flex min-h-11 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors duration-state focus-visible:outline-cover-ink',
    isActive
      ? 'bg-cover-ink text-cover'
      : 'text-cover-muted hover:bg-cover-ink/10 hover:text-cover-ink',
  ].join(' ')
}

function sheetLinkClassName({ isActive }: { isActive: boolean }) {
  return [
    'flex min-h-12 items-center gap-3 rounded-control px-3 text-[0.9375rem] font-medium transition-colors duration-state',
    isActive ? 'bg-brand-soft text-brand-strong' : 'text-ink hover:bg-surface-subtle',
  ].join(' ')
}

function bottomLinkClassName({ isActive }: { isActive: boolean }) {
  return [
    'flex min-h-[var(--bottom-nav-height)] flex-col items-center justify-center gap-1 text-xs font-medium transition-colors duration-state',
    isActive ? 'text-brand-strong' : 'text-ink-muted hover:text-ink',
  ].join(' ')
}

function BottomNavigationIcon({
  icon,
  isActive,
}: {
  icon: NavigationItem['icon'] | 'more'
  isActive: boolean
}) {
  return (
    <span
      className={`grid h-7 w-12 place-items-center rounded-[9px] transition-colors duration-state ${isActive ? 'bg-brand-soft' : ''}`}
    >
      <Icon name={icon} />
    </span>
  )
}

function SecondaryNavigation({
  linkClassName,
  onNavigate,
  tone,
}: {
  linkClassName: (state: { isActive: boolean }) => string
  onNavigate?: () => void
  tone: AccountPanelProps['tone']
}) {
  const idPrefix = useId()

  return (
    <nav aria-label="Organización y conexiones" className="space-y-5">
      {secondaryNavigation.map((section) => {
        const headingId = `${idPrefix}-${section.label}`

        return (
          <div key={section.label}>
            <p
              className={`px-3 text-[0.8125rem] ${tone === 'cover' ? 'text-cover-muted' : 'text-ink-muted'}`}
              id={headingId}
            >
              {section.label}
            </p>
            <ul aria-labelledby={headingId} className="mt-1 space-y-0.5">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink className={linkClassName} onClick={onNavigate} to={item.to}>
                    <Icon name={item.icon} />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

function AccountPanel({ email, error, isLoading, onSignOut, tone }: AccountPanelProps) {
  const isCover = tone === 'cover'

  return (
    <div className={`border-t pt-3 ${isCover ? 'border-cover-ink/15' : 'border-border'}`}>
      <p
        className={`truncate px-3 text-[0.8125rem] ${isCover ? 'text-cover-muted' : 'text-ink-muted'}`}
        title={email}
      >
        <span className="sr-only">Sesión de </span>
        {email}
      </p>
      {error ? (
        <p
          className={`break-words px-3 pt-2 text-sm ${isCover ? 'text-cover-ink' : 'text-danger'}`}
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <button
        className={[
          'mt-1 flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left text-sm font-medium transition-colors duration-state disabled:cursor-not-allowed disabled:opacity-60',
          isCover
            ? 'text-cover-muted hover:bg-cover-ink/10 hover:text-cover-ink focus-visible:outline-cover-ink'
            : 'text-ink hover:bg-surface-subtle',
        ].join(' ')}
        disabled={isLoading}
        onClick={() => void onSignOut()}
        type="button"
      >
        <Icon name="logOut" />
        {isLoading ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
    </div>
  )
}

export function ProtectedLayout() {
  const { pathname } = useLocation()
  const user = useSessionStore((state) => state.user)
  const sessionError = useSessionStore((state) => state.error)
  const isLoading = useSessionStore((state) => state.isLoading)
  const signOut = useSessionStore((state) => state.signOut)
  const [isMoreOpen, setIsMoreOpen] = useState(false)
  const email = user?.email ?? 'Cuenta personal'
  const isSecondaryRoute = secondaryNavigation.some((section) =>
    section.items.some((item) => pathname.startsWith(item.to)),
  )

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside
        aria-label="Barra lateral"
        className="sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-cover px-3 pb-3 pt-5 text-cover-ink lg:flex"
      >
        <Link
          className="flex items-center gap-2.5 rounded-control px-3 py-1 focus-visible:outline-cover-ink"
          to="/calendar"
          translate="no"
        >
          <img
            alt=""
            aria-hidden="true"
            className="size-8 shrink-0 object-contain"
            src="/karenda-app-icon.png"
          />
          <span className="text-lg font-semibold tracking-tight">Karenda</span>
        </Link>

        <nav aria-label="Áreas principales" className="mt-7">
          <ul className="space-y-0.5">
            {primaryNavigation.map((item) => (
              <li key={item.to}>
                <NavLink className={sidebarLinkClassName} to={item.to}>
                  <Icon name={item.icon} />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-7 flex-1 pb-6">
          <SecondaryNavigation linkClassName={sidebarLinkClassName} tone="cover" />
        </div>

        <AccountPanel
          email={email}
          error={sessionError}
          isLoading={isLoading}
          onSignOut={signOut}
          tone="cover"
        />
      </aside>

      <main
        className="min-w-0 px-4 pb-[calc(1.5rem+var(--bottom-nav-height)+var(--safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pb-8 lg:pt-7"
        id="main-content"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label="Navegación inferior"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[var(--safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-4">
          {primaryNavigation.map((item) => (
            <li key={item.to}>
              <NavLink className={bottomLinkClassName} to={item.to}>
                {({ isActive }) => (
                  <>
                    <BottomNavigationIcon icon={item.icon} isActive={isActive} />
                    {item.label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li>
            <button
              aria-expanded={isMoreOpen}
              aria-haspopup="dialog"
              className={`w-full ${bottomLinkClassName({ isActive: isSecondaryRoute })}`}
              onClick={() => setIsMoreOpen(true)}
              type="button"
            >
              <BottomNavigationIcon icon="list" isActive={isSecondaryRoute} />
              Más
            </button>
          </li>
        </ul>
      </nav>

      {isMoreOpen ? (
        <Sheet dismissOnBackdrop onClose={() => setIsMoreOpen(false)} title="Más opciones">
          <div className="-mx-2 space-y-5">
            <SecondaryNavigation
              linkClassName={sheetLinkClassName}
              onNavigate={() => setIsMoreOpen(false)}
              tone="surface"
            />
            <AccountPanel
              email={email}
              error={sessionError}
              isLoading={isLoading}
              onSignOut={signOut}
              tone="surface"
            />
          </div>
        </Sheet>
      ) : null}
    </div>
  )
}
