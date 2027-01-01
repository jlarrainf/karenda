import type { ReactNode } from 'react'

interface StatusPageProps {
  actions?: ReactNode
  children: ReactNode
  isAlert?: boolean
  title: string
}

/** Full-page message for states without any other content. */
export function StatusPage({ actions, children, isAlert = false, title }: StatusPageProps) {
  return (
    <main
      aria-live={isAlert ? 'assertive' : undefined}
      className="mx-auto flex min-h-[80dvh] max-w-lg flex-col items-center justify-center px-6 py-12 text-center"
      id="main-content"
    >
      <h1 className="text-title font-semibold leading-9 text-ink">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-ink-muted">{children}</p>
      {actions ? (
        <div className="mt-6 flex flex-col gap-2 max-sm:w-full sm:flex-row">{actions}</div>
      ) : null}
    </main>
  )
}
