import { Button } from '../../../components/ui/Button.tsx'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { Icon } from '../../../components/ui/Icon.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import { formatDateTime } from '../../../lib/dates/dateLabels.ts'
import { useCatalogStore } from '../../../stores/catalogStore.ts'
import type { PhoneCalendarSyncStatus } from '../../../services/phoneCalendarSyncService.ts'
import { usePhoneCalendarSync } from '../hooks/usePhoneCalendarSync.ts'

function getDescription(status: PhoneCalendarSyncStatus | null): string {
  if (status === null) return 'Comprobando si Karenda puede usar el calendario Android.'
  if (!status.available) {
    return 'La copia al calendario del teléfono está disponible en la app Android de Karenda. Ábrela en tu teléfono para activarla.'
  }
  if (status.enabled) {
    return 'Karenda mantiene una copia local separada por asignatura y grupo personal.'
  }
  return status.lastSyncedAt
    ? 'La sincronización está pausada. Las copias existentes se conservan en el teléfono.'
    : 'Copia tus eventos a calendarios locales por asignatura y grupo. No necesitas Google Calendar; Android pedirá permiso al conectar.'
}

export function PhoneCalendarSyncPanel() {
  const { connect, feedback, isConnecting, isSyncing, pause, status, syncNow } =
    usePhoneCalendarSync()
  const subjects = useCatalogStore((state) => state.subjects)
  const personalGroups = useCatalogStore((state) => state.personalGroups)
  const calendars = [
    ...subjects.map(({ color, id, name }) => ({ color, id, name })),
    ...personalGroups.map(({ color, id, name }) => ({
      color: color ?? NEUTRAL_ITEM_COLOR,
      id,
      name,
    })),
  ]

  return (
    <section
      aria-labelledby="phone-calendar-sync-title"
      className="rounded-panel border border-border bg-surface p-5"
    >
      <div className="flex items-start gap-4">
        <Icon className="mt-0.5 size-6 text-brand" name="phone" />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-ink" id="phone-calendar-sync-title">
            Calendario del teléfono
          </h2>
          <p className="mt-1 max-w-[65ch] text-sm leading-6 text-ink-muted">
            {getDescription(status)}
          </p>
          {status?.available && status.lastSyncedAt ? (
            <p className="mt-1 text-sm leading-6 text-ink-muted">
              Última sincronización: {formatDateTime(status.lastSyncedAt)}, con{' '}
              {status.eventCount} eventos en {status.calendarCount} calendarios.
            </p>
          ) : null}

          {status?.available ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {status.enabled ? (
                <>
                  <Button
                    icon="refresh"
                    isLoading={isSyncing}
                    loadingLabel="Sincronizando…"
                    onClick={() => void syncNow()}
                    variant="secondary"
                  >
                    Sincronizar ahora
                  </Button>
                  <Button
                    disabled={isSyncing}
                    icon="pause"
                    onClick={() => void pause()}
                    variant="ghost"
                  >
                    Pausar
                  </Button>
                </>
              ) : (
                <Button
                  isLoading={isConnecting || isSyncing}
                  loadingLabel={status.lastSyncedAt ? 'Reanudando…' : 'Conectando…'}
                  onClick={() => void connect()}
                >
                  {status.lastSyncedAt
                    ? 'Reanudar sincronización'
                    : 'Conectar calendario del teléfono'}
                </Button>
              )}
            </div>
          ) : null}

          {feedback ? (
            <Notice
              className="mt-4"
              tone={feedback.kind === 'error' ? 'danger' : 'success'}
            >
              {feedback.message}
            </Notice>
          ) : null}

          {status?.available ? (
            <details className="group mt-4 border-t border-border pt-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-control text-sm font-medium text-ink">
                Qué se copia y cuándo
                <Icon
                  className="size-5 text-ink-muted transition-transform duration-state group-open:rotate-180"
                  name="chevronDown"
                />
              </summary>
              <div className="space-y-3 pb-1 pt-1 text-sm leading-6 text-ink-muted">
                <p className="max-w-[65ch]">
                  La copia se actualiza al guardar, al abrir Karenda y cada 15 minutos
                  mientras está abierta. Los cambios se originan en Karenda: lo que edites
                  en el teléfono no se importa. No se crean alarmas automáticas. Huawei
                  Health podrá mostrar la agenda si reconoce estos calendarios locales.
                </p>
                {calendars.length > 0 ? (
                  <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {calendars.map((calendar) => (
                      <li className="inline-flex items-center gap-2" key={calendar.id}>
                        <ColorDot color={calendar.color} />
                        {calendar.name}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>Aún no hay asignaturas ni grupos personales.</p>
                )}
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </section>
  )
}
