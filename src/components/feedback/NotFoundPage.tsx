import { Link } from 'react-router-dom'
import { StatusPage } from './StatusPage.tsx'

export function NotFoundPage() {
  return (
    <StatusPage
      actions={
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-control bg-brand px-4 text-sm font-medium text-surface transition-colors duration-state hover:bg-brand-strong"
          to="/calendar"
        >
          Ir al calendario
        </Link>
      }
      title="Página no encontrada"
    >
      La dirección que intentaste visitar no existe o cambió de lugar.
    </StatusPage>
  )
}
