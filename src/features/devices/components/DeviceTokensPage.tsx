import { useEffect, useState } from 'react'
import { ActionMenu, type ActionMenuItem } from '../../../components/ui/ActionMenu.tsx'
import { Button } from '../../../components/ui/Button.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { CopyField } from '../../../components/ui/CopyField.tsx'
import { Disclosure } from '../../../components/ui/Disclosure.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { SwitchField, TextField } from '../../../components/ui/FormField.tsx'
import { Icon } from '../../../components/ui/Icon.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { PageHeader } from '../../../components/ui/PageHeader.tsx'
import { Sheet, SheetFooter } from '../../../components/ui/Sheet.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { StatusLabel } from '../../../components/ui/StatusLabel.tsx'
import { formatDateTime } from '../../../lib/dates/dateLabels.ts'
import {
  createDevicePairingCode,
  disableDeviceEventStatus,
  enableDeviceEventStatus,
  listDeviceTokens,
  regenerateDeviceToken,
  revokeDeviceToken,
} from '../../../services/deviceTokenService.ts'
import type {
  CreatedDeviceToken,
  CreatedPairingCode,
  DeviceTokenMetadata,
  DeviceTokenScope,
} from '../../../types/deviceToken.ts'
import { PhoneCalendarSyncPanel } from '../../calendar/components/PhoneCalendarSyncPanel.tsx'

type DeviceAction =
  | 'disable_event_status'
  | 'enable_event_status'
  | 'enable_stats'
  | 'regenerate'
  | 'revoke'

type DeviceStatus = 'active' | 'expired' | 'revoked'

const STATUS_LABELS = {
  active: { label: 'Activo', tone: 'success' },
  expired: { label: 'Vencido', tone: 'warning' },
  revoked: { label: 'Revocado', tone: 'neutral' },
} as const

const SCOPE_LABELS: Record<string, string> = {
  'read:snapshot': 'leer el calendario',
  'write:event_status': 'cambiar el estado de tus eventos',
  'write:habit_logs': 'registrar hábitos',
}
const scopeListFormat = new Intl.ListFormat('es', { type: 'conjunction' })

function describeScopes(scopes: string[]): string {
  const labels = scopes.map((scope) => SCOPE_LABELS[scope] ?? 'usar otro permiso')
  return `Puede ${scopeListFormat.format(labels)}.`
}

const ACTION_DIALOGS: Record<
  DeviceAction,
  {
    confirmLabel: string
    description: string
    loadingLabel: string
    title: string
    tone: 'danger' | 'primary'
  }
> = {
  disable_event_status: {
    confirmLabel: 'Retirar permiso',
    description:
      'Este dispositivo dejará de cambiar estados de eventos y conservará el permiso de lectura y su token actual.',
    loadingLabel: 'Retirando permiso…',
    title: '¿Retirar el permiso de cambio de estado?',
    tone: 'danger',
  },
  enable_event_status: {
    confirmLabel: 'Permitir cambios de estado',
    description:
      'Este dispositivo podrá marcar eventos de tu cuenta como pendientes o completados. No podrá editarlos ni eliminarlos y conservará su token actual.',
    loadingLabel: 'Aplicando permiso…',
    title: '¿Permitir cambios de estado?',
    tone: 'primary',
  },
  enable_stats: {
    confirmLabel: 'Habilitar estadísticas',
    description:
      'El token actual será reemplazado por uno con permiso para sincronizar hábitos. Tendrás que copiar el nuevo token a KOReader.',
    loadingLabel: 'Habilitando…',
    title: '¿Habilitar estadísticas?',
    tone: 'primary',
  },
  regenerate: {
    confirmLabel: 'Regenerar token',
    description:
      'El token actual dejará de funcionar de inmediato y recibirás uno nuevo para copiar a KOReader.',
    loadingLabel: 'Regenerando…',
    title: '¿Regenerar token?',
    tone: 'danger',
  },
  revoke: {
    confirmLabel: 'Revocar token',
    description:
      'El dispositivo dejará de conectarse de inmediato. Esta acción no elimina tus eventos ni tus notas.',
    loadingLabel: 'Revocando…',
    title: '¿Revocar token?',
    tone: 'danger',
  },
}

function getDeviceStatus(token: DeviceTokenMetadata): DeviceStatus {
  if (token.revoked_at) return 'revoked'
  return token.expires_at && new Date(token.expires_at).getTime() <= Date.now()
    ? 'expired'
    : 'active'
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

function getDeviceActions(token: DeviceTokenMetadata): DeviceAction[] {
  const isActive = getDeviceStatus(token) === 'active'

  return [
    ...(isActive
      ? [
          token.scopes.includes('write:event_status')
            ? ('disable_event_status' as const)
            : ('enable_event_status' as const),
        ]
      : []),
    ...(token.scopes.includes('write:habit_logs') ? [] : ['enable_stats' as const]),
    'regenerate',
    ...(isActive ? ['revoke' as const] : []),
  ]
}

function DeviceRow({
  onSelectAction,
  token,
}: {
  onSelectAction: (action: DeviceAction) => void
  token: DeviceTokenMetadata
}) {
  const status = STATUS_LABELS[getDeviceStatus(token)]
  const items = getDeviceActions(token).map(
    (action): ActionMenuItem => ({
      label: ACTION_DIALOGS[action].confirmLabel,
      onSelect: () => onSelectAction(action),
      tone: action === 'revoke' ? 'danger' : 'default',
    }),
  )

  return (
    <li className="flex items-start gap-3 px-4 py-4 sm:gap-4 sm:px-5">
      <span
        aria-hidden="true"
        className="grid size-12 shrink-0 place-items-center rounded-tile bg-surface-subtle text-ink-muted"
      >
        <Icon name="device" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="break-words text-base font-medium leading-6 text-ink">
            {token.label}
          </h3>
          <StatusLabel tone={status.tone}>{status.label}</StatusLabel>
        </div>
        <p className="mt-0.5 text-sm leading-6 text-ink-muted">
          {describeScopes(token.scopes)}
        </p>
        <p className="text-sm leading-6 text-ink-muted">
          {token.last_used_at
            ? `Último uso ${formatDateTime(token.last_used_at)}`
            : 'Todavía no se ha usado'}
          . Creado {formatDateTime(token.created_at)}.
        </p>
      </div>
      <ActionMenu items={items} label={`Acciones de ${token.label}`} />
    </li>
  )
}

function ConnectDeviceSheet({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: () => void
}) {
  const [label, setLabel] = useState('Kindle')
  const [includeStats, setIncludeStats] = useState(false)
  const [labelError, setLabelError] = useState<string | undefined>()
  const [requestError, setRequestError] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [pairingCode, setPairingCode] = useState<CreatedPairingCode | null>(null)

  const handleCreate = async () => {
    const normalizedLabel = label.trim()

    if (!normalizedLabel) {
      setLabelError('Escribe un nombre para identificar el dispositivo.')
      return
    }

    setIsCreating(true)
    setRequestError(null)

    try {
      setPairingCode(
        await createDevicePairingCode(
          normalizedLabel,
          includeStats ? ['read:snapshot', 'write:habit_logs'] : ['read:snapshot'],
        ),
      )
      onCreated()
    } catch (error) {
      setRequestError(
        getErrorMessage(error, 'No se pudo generar el código de emparejamiento.'),
      )
    } finally {
      setIsCreating(false)
    }
  }

  if (pairingCode) {
    return (
      <Sheet onClose={onClose} title="Código para KOReader">
        <ol className="mb-5 mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-6 text-ink-muted marker:font-medium marker:text-ink">
          <li>
            En el dispositivo abre{' '}
            <strong className="font-medium text-ink">Karenda &gt; Vincular dispositivo</strong>.
          </li>
          <li>Escribe este código. Solo puede usarse una vez.</li>
        </ol>
        <CopyField
          copiedMessage="Código copiado al portapapeles."
          copyLabel="Copiar código"
          hint={`Vence ${formatDateTime(pairingCode.expires_at)}.`}
          size="code"
          value={pairingCode.pairing_code}
        />
        <SheetFooter>
          <Button onClick={onClose}>Listo</Button>
        </SheetFooter>
      </Sheet>
    )
  }

  return (
    <Sheet onClose={onClose} title="Conectar dispositivo">
      <form
        className="space-y-5"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          void handleCreate()
        }}
      >
        <p className="text-sm leading-6 text-ink-muted">
          Karenda genera un código de seis dígitos para vincular KOReader o InkDesk sin
          escribir tu correo ni tu contraseña.
        </p>
        {requestError ? <Notice tone="danger">{requestError}</Notice> : null}
        <TextField
          autoComplete="off"
          data-initial-focus
          error={labelError}
          hint="Por ejemplo, InkDesk o Kindle de estudio."
          id="device-label"
          label="Nombre del dispositivo"
          maxLength={120}
          onChange={(event) => {
            setLabelError(undefined)
            setLabel(event.target.value)
          }}
          value={label}
        />
        <SwitchField
          checked={includeStats}
          hint="Permite enviar páginas, tiempo, libros terminados y Anki."
          id="device-include-stats"
          label="Sincronizar estadísticas y hábitos"
          onChange={(event) => setIncludeStats(event.target.checked)}
        />
        <SheetFooter>
          <Button disabled={isCreating} onClick={onClose} variant="ghost">
            Cancelar
          </Button>
          <Button isLoading={isCreating} loadingLabel="Generando…" type="submit">
            Generar código
          </Button>
        </SheetFooter>
      </form>
    </Sheet>
  )
}

export function DeviceTokensPage() {
  const [tokens, setTokens] = useState<DeviceTokenMetadata[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [createdToken, setCreatedToken] = useState<CreatedDeviceToken | null>(null)
  const [pendingAction, setPendingAction] = useState<{
    kind: DeviceAction
    token: DeviceTokenMetadata
  } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [isActionLoading, setIsActionLoading] = useState(false)
  const revokedTokens = tokens.filter((token) => getDeviceStatus(token) === 'revoked')
  const currentTokens = tokens.filter((token) => getDeviceStatus(token) !== 'revoked')

  const loadTokens = async () => {
    setIsLoading(true)
    setLoadError(null)

    try {
      setTokens(await listDeviceTokens())
      setIsLoaded(true)
    } catch (error) {
      setLoadError(getErrorMessage(error, 'No se pudieron cargar los dispositivos.'))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadTokens(), 0)
    return () => window.clearTimeout(timeoutId)
  }, [])

  const handleConfirmAction = async () => {
    if (!pendingAction) return

    const { kind, token } = pendingAction
    setIsActionLoading(true)
    setActionError(null)
    setMessage(null)

    try {
      if (kind === 'revoke') {
        await revokeDeviceToken(token.id)
        setMessage(`${token.label} ya no puede conectarse a Karenda.`)
      } else if (kind === 'enable_event_status') {
        await enableDeviceEventStatus(token.id)
        setMessage(`${token.label} ya puede cambiar el estado de tus eventos.`)
      } else if (kind === 'disable_event_status') {
        await disableDeviceEventStatus(token.id)
        setMessage(`${token.label} ya no puede cambiar el estado de tus eventos.`)
      } else {
        const scopes: DeviceTokenScope[] =
          kind === 'enable_stats'
            ? Array.from(new Set<DeviceTokenScope>([...token.scopes, 'write:habit_logs']))
            : token.scopes
        setCreatedToken(await regenerateDeviceToken(token.id, token.label, scopes))
      }

      setPendingAction(null)
      await loadTokens()
    } catch (error) {
      setActionError(getErrorMessage(error, 'No se pudo completar la operación.'))
    } finally {
      setIsActionLoading(false)
    }
  }

  const renderRows = (rows: DeviceTokenMetadata[]) => (
    <ul className="divide-y divide-border">
      {rows.map((token) => (
        <DeviceRow
          key={token.id}
          onSelectAction={(kind) => {
            setActionError(null)
            setPendingAction({ kind, token })
          }}
          token={token}
        />
      ))}
    </ul>
  )

  const renderList = () => {
    if (!isLoaded && isLoading) return <SkeletonRows label="Cargando dispositivos" />

    if (!isLoaded) {
      return (
        <EmptyState
          action={
            <Button onClick={() => void loadTokens()} variant="secondary">
              Intentar nuevamente
            </Button>
          }
          description={loadError ?? 'Vuelve a intentarlo en un momento.'}
          title="No pudimos cargar tus dispositivos"
        />
      )
    }

    return currentTokens.length > 0 ? (
      renderRows(currentTokens)
    ) : (
      <EmptyState
        action={
          <Button icon="plus" onClick={() => setIsConnecting(true)}>
            Conectar dispositivo
          </Button>
        }
        description="Lleva tu calendario a un Kindle con KOReader sin usar tu contraseña."
        title="No tienes dispositivos conectados"
      />
    )
  }

  const dialog = pendingAction ? ACTION_DIALOGS[pendingAction.kind] : null

  return (
    <section aria-labelledby="device-tokens-title" className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        actions={
          <Button
            aria-label="Conectar dispositivo"
            icon="plus"
            onClick={() => setIsConnecting(true)}
          >
            Conectar<span className="-ml-1 max-sm:hidden"> dispositivo</span>
          </Button>
        }
        description="KOReader e InkDesk muestran tu calendario sin compartir tu sesión de Karenda."
        title="Dispositivos"
        titleId="device-tokens-title"
      />

      {isLoaded && loadError ? <Notice tone="danger">{loadError}</Notice> : null}
      {message ? <Notice tone="success">{message}</Notice> : null}

      {createdToken ? (
        <aside
          aria-labelledby="device-token-secret-title"
          className="rounded-panel bg-warning-soft p-5"
        >
          <h2 className="text-base font-semibold text-ink" id="device-token-secret-title">
            Token listo para KOReader
          </h2>
          <p className="mb-4 mt-1 max-w-[65ch] text-sm leading-6 text-ink">
            Guárdalo ahora en la configuración del plugin: Karenda no volverá a mostrarlo.
          </p>
          <CopyField
            copiedMessage="Token copiado al portapapeles."
            copyLabel="Copiar token"
            key={createdToken.token}
            value={createdToken.token}
          />
          <Button
            className="-ml-4 mt-1"
            onClick={() => setCreatedToken(null)}
            variant="ghost"
          >
            Ocultar token
          </Button>
        </aside>
      ) : null}

      <div className="overflow-hidden rounded-panel border border-border bg-surface">
        {renderList()}
      </div>

      {revokedTokens.length > 0 ? (
        <Disclosure
          description="Ya no pueden conectarse a tu cuenta."
          title={`Dispositivos revocados (${revokedTokens.length})`}
        >
          <div className="border-t border-border">{renderRows(revokedTokens)}</div>
        </Disclosure>
      ) : null}

      <PhoneCalendarSyncPanel />

      {isConnecting ? (
        <ConnectDeviceSheet
          onClose={() => setIsConnecting(false)}
          onCreated={() => {
            setCreatedToken(null)
            setMessage(null)
            void loadTokens()
          }}
        />
      ) : null}
      <ConfirmDialog
        confirmLabel={dialog?.confirmLabel}
        description={dialog?.description ?? ''}
        error={actionError}
        isLoading={isActionLoading}
        loadingLabel={dialog?.loadingLabel}
        onCancel={() => {
          if (!isActionLoading) {
            setActionError(null)
            setPendingAction(null)
          }
        }}
        onConfirm={handleConfirmAction}
        open={pendingAction !== null}
        title={dialog?.title ?? ''}
        tone={dialog?.tone}
      />
    </section>
  )
}
