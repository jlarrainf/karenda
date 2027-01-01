import { useCallback, useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { CopyField } from '../../../components/ui/CopyField.tsx'
import { Disclosure } from '../../../components/ui/Disclosure.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { PageHeader } from '../../../components/ui/PageHeader.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { StatusLabel } from '../../../components/ui/StatusLabel.tsx'
import { getCurrentAccessToken, getMcpBaseUrl } from '../../../lib/backend/client.ts'
import { formatDateTime } from '../../../lib/dates/dateLabels.ts'
import { groupMcpScopes } from '../mcpScopes.ts'

interface McpGrant {
  clientName: string
  grantedAt: string
  id: string
  lastUsedAt: string | null
  revokedAt: string | null
  scopes: string[]
}

async function authorizedFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = await getCurrentAccessToken()
  if (!accessToken) {
    throw new Error('La sesión de Karenda venció. Inicia sesión nuevamente.')
  }

  return await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })
}

async function readApiError(response: Response): Promise<string> {
  const payload: unknown = await response.json().catch(() => null)
  return typeof payload === 'object' &&
    payload !== null &&
    'error_description' in payload &&
    typeof payload.error_description === 'string'
    ? payload.error_description
    : 'No se pudo completar la solicitud. Vuelve a intentarlo.'
}

function getRevokedMessage(count: number): string {
  if (count === 0) return 'La conexión ya estaba revocada.'
  return count === 1 ? 'Se revocó 1 conexión.' : `Se revocaron ${count} conexiones.`
}

function GrantRow({ grant, onRevoke }: { grant: McpGrant; onRevoke?: () => void }) {
  return (
    <li className="px-4 py-5 sm:px-5">
      <article aria-labelledby={`mcp-client-${grant.id}`}>
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3
                className="break-words text-base font-medium leading-6 text-ink"
                id={`mcp-client-${grant.id}`}
              >
                {grant.clientName}
              </h3>
              <StatusLabel tone={grant.revokedAt ? 'neutral' : 'success'}>
                {grant.revokedAt ? 'Revocada' : 'Activa'}
              </StatusLabel>
            </div>
            <p className="mt-0.5 text-sm leading-6 text-ink-muted">
              {grant.revokedAt
                ? `Revocada ${formatDateTime(grant.revokedAt)}.`
                : grant.lastUsedAt
                  ? `Último uso ${formatDateTime(grant.lastUsedAt)}.`
                  : 'Todavía no se ha usado.'}{' '}
              Autorizada {formatDateTime(grant.grantedAt)}.
            </p>
          </div>
          {onRevoke ? (
            <Button
              className="-mr-2 -mt-2 shrink-0 px-3"
              onClick={onRevoke}
              variant="danger-ghost"
            >
              Revocar acceso
            </Button>
          ) : null}
        </div>
        <h4 className="sr-only">Permisos concedidos</h4>
        <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm leading-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
          {groupMcpScopes(grant.scopes).map((group) => (
            <div className="max-sm:mb-1 sm:contents" key={group.area}>
              <dt className="font-medium text-ink">{group.area}</dt>
              <dd className="text-ink-muted">
                {group.scopes.map((definition) => definition.action).join(', ')}
              </dd>
            </div>
          ))}
        </dl>
      </article>
    </li>
  )
}

export function McpConnectionsPage() {
  const baseUrl = getMcpBaseUrl()
  const [grants, setGrants] = useState<McpGrant[]>([])
  const [isLoading, setIsLoading] = useState(Boolean(baseUrl))
  const [isRevoking, setIsRevoking] = useState(false)
  const [pendingRevoke, setPendingRevoke] = useState<McpGrant | 'all' | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const activeGrants = grants.filter((grant) => !grant.revokedAt)
  const revokedGrants = grants.filter((grant) => grant.revokedAt)

  const loadGrants = useCallback(async () => {
    if (!baseUrl) return

    try {
      const response = await authorizedFetch(`${baseUrl}/oauth/grants`)
      if (!response.ok) throw new Error(await readApiError(response))
      const payload = (await response.json()) as { grants?: McpGrant[] }
      setGrants(Array.isArray(payload.grants) ? payload.grants : [])
      setLoadError(null)
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'No se pudieron cargar las conexiones.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [baseUrl])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadGrants(), 0)
    return () => window.clearTimeout(timer)
  }, [loadGrants])

  const handleRevoke = async () => {
    if (!baseUrl || !pendingRevoke) return
    setIsRevoking(true)
    setRevokeError(null)
    setMessage(null)

    try {
      const response = await authorizedFetch(`${baseUrl}/oauth/grants/revoke`, {
        body: JSON.stringify(
          pendingRevoke === 'all' ? { revoke_all: true } : { grant_id: pendingRevoke.id },
        ),
        method: 'POST',
      })
      if (!response.ok) throw new Error(await readApiError(response))
      const payload = (await response.json()) as { revoked_count?: number }
      setMessage(getRevokedMessage(payload.revoked_count ?? 0))
      setPendingRevoke(null)
      await loadGrants()
    } catch (error) {
      setRevokeError(
        error instanceof Error ? error.message : 'No se pudo revocar la conexión.',
      )
    } finally {
      setIsRevoking(false)
    }
  }

  const requestRevoke = (target: McpGrant | 'all') => {
    setRevokeError(null)
    setPendingRevoke(target)
  }

  const renderGrants = () => {
    if (isLoading) return <SkeletonRows label="Cargando conexiones" rows={2} />

    if (loadError) {
      return (
        <EmptyState
          action={
            <Button
              onClick={() => {
                setIsLoading(true)
                void loadGrants()
              }}
              variant="secondary"
            >
              Intentar nuevamente
            </Button>
          }
          description={loadError}
          title="No pudimos cargar tus conexiones"
        />
      )
    }

    return activeGrants.length > 0 ? (
      <ul className="divide-y divide-border">
        {activeGrants.map((grant) => (
          <GrantRow grant={grant} key={grant.id} onRevoke={() => requestRevoke(grant)} />
        ))}
      </ul>
    ) : (
      <EmptyState
        description="Cuando autorices un asistente, aquí verás qué puede hacer y podrás quitarle el acceso."
        title="Todavía no hay asistentes conectados"
      />
    )
  }

  return (
    <section
      aria-labelledby="mcp-connections-title"
      className="mx-auto max-w-4xl space-y-5"
    >
      <PageHeader
        description="Pídele a Claude, o a otro cliente compatible con MCP, que revise tu calendario, agregue eventos o registre hábitos."
        title="Asistentes"
        titleId="mcp-connections-title"
      />

      {message ? <Notice tone="success">{message}</Notice> : null}

      {baseUrl ? (
        <section
          aria-labelledby="mcp-address-title"
          className="rounded-panel border border-border bg-surface px-4 py-5 sm:px-5"
        >
          <h2 className="text-base font-semibold text-ink" id="mcp-address-title">
            Conectar un asistente
          </h2>
          <p className="mb-4 mt-1 max-w-[68ch] text-sm leading-6 text-ink-muted">
            En Claude, abre Configuración, entra a Conectores y agrega uno personalizado
            con esta dirección. Karenda te pedirá elegir los permisos.
          </p>
          <CopyField
            copiedMessage="Dirección copiada al portapapeles."
            copyLabel="Copiar dirección"
            value={`${baseUrl}/mcp`}
          />
        </section>
      ) : (
        <Notice tone="warning">
          Las conexiones con asistentes no están configuradas en este entorno.
        </Notice>
      )}

      {baseUrl ? (
        <section aria-labelledby="mcp-grants-title" className="space-y-2">
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink" id="mcp-grants-title">
              Conexiones activas
            </h2>
            {activeGrants.length > 1 ? (
              <Button onClick={() => requestRevoke('all')} variant="danger-ghost">
                Revocar todas
              </Button>
            ) : null}
          </div>
          <div className="overflow-hidden rounded-panel border border-border bg-surface">
            {renderGrants()}
          </div>
        </section>
      ) : null}

      {revokedGrants.length > 0 ? (
        <Disclosure
          description="Ya no tienen acceso a tu cuenta."
          title={`Conexiones revocadas (${revokedGrants.length})`}
        >
          <ul className="divide-y divide-border border-t border-border">
            {revokedGrants.map((grant) => (
              <GrantRow grant={grant} key={grant.id} />
            ))}
          </ul>
        </Disclosure>
      ) : null}

      <ConfirmDialog
        confirmLabel={pendingRevoke === 'all' ? 'Revocar todas' : 'Revocar acceso'}
        description={
          pendingRevoke === 'all'
            ? 'Los asistentes dejarán de acceder a tu cuenta de inmediato. Tendrás que autorizar cada uno otra vez.'
            : 'Dejará de acceder a Karenda de inmediato. Puedes volver a autorizarlo desde el mismo asistente.'
        }
        error={revokeError}
        isLoading={isRevoking}
        loadingLabel="Revocando…"
        onCancel={() => {
          if (!isRevoking) setPendingRevoke(null)
        }}
        onConfirm={handleRevoke}
        open={pendingRevoke !== null}
        title={
          pendingRevoke === 'all' || pendingRevoke === null
            ? '¿Revocar todas las conexiones?'
            : `¿Revocar el acceso de ${pendingRevoke.clientName}?`
        }
      />
    </section>
  )
}
