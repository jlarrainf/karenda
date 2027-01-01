import { Icon } from '../../../components/ui/Icon.tsx'
import { formatDateTime } from '../../../lib/dates/dateLabels.ts'
import { usePhoneCalendarSync } from '../hooks/usePhoneCalendarSync.ts'

/** One line above the calendar, only inside the Android app. */
export function PhoneCalendarStrip() {
  const { connect, feedback, isConnecting, isSyncing, status, syncNow } =
    usePhoneCalendarSync()

  if (!status?.available) return null

  const isBusy = isConnecting || isSyncing
  const statusText =
    feedback?.message ??
    (status.enabled
      ? status.lastSyncedAt
        ? `Copiado al teléfono ${formatDateTime(status.lastSyncedAt)}`
        : 'Copia al teléfono activa'
      : status.lastSyncedAt
        ? 'Copia al teléfono en pausa'
        : 'Lleva tus eventos al calendario del teléfono')
  const actionLabel = status.enabled
    ? 'Sincronizar'
    : status.lastSyncedAt
      ? 'Reanudar'
      : 'Conectar'

  return (
    <div className="flex items-center gap-2.5 text-[0.8125rem] leading-5 text-ink-muted">
      <Icon className="size-[1.125rem]" name="phone" />
      <p
        className={`min-w-0 flex-1 ${feedback?.kind === 'error' ? 'text-danger' : ''}`}
        role={feedback?.kind === 'error' ? 'alert' : 'status'}
      >
        {statusText}
      </p>
      <button
        aria-label={`${actionLabel} calendario del teléfono`}
        className="min-h-11 shrink-0 rounded-control px-2 text-sm font-medium text-brand-strong disabled:opacity-60"
        disabled={isBusy}
        onClick={() => void (status.enabled ? syncNow() : connect())}
        type="button"
      >
        {isBusy ? 'Sincronizando…' : actionLabel}
      </button>
    </div>
  )
}
