import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../../components/ui/Button.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { StatusLabel } from '../../../components/ui/StatusLabel.tsx'
import { getCurrentAccessToken, getMcpBaseUrl } from '../../../lib/backend/client.ts'
import { formatDateTime } from '../../../lib/dates/dateLabels.ts'
import { groupMcpScopes, MCP_SCOPES } from '../mcpScopes.ts'

interface ConsentRequest {
  request_id: string
  client_name: string
  redirect_host: string
  requested_scopes: string[]
  expires_at: string
}

async function sendConsentRequest(
  endpoint: string,
  body: Record<string, unknown>,
): Promise<{ redirect_url?: string }> {
  const accessToken = await getCurrentAccessToken()
  if (!accessToken) {
    throw new Error('La sesión de Karenda venció. Inicia sesión nuevamente para continuar.')
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })
  const result: unknown = await response.json().catch(() => null)
  if (!response.ok || typeof result !== 'object' || result === null) {
    const description = typeof result === 'object' && result !== null && 'error_description' in result
      ? (result as { error_description?: unknown }).error_description
      : null
    throw new Error(typeof description === 'string'
      ? description
      : 'No se pudo completar la autorización. Vuelve a cargar la solicitud.')
  }
  return result as { redirect_url?: string }
}

export function McpConsentPage() {
  const [searchParams] = useSearchParams()
  const requestId = searchParams.get('request_id') ?? ''
  const baseUrl = getMcpBaseUrl()
  const [request, setRequest] = useState<ConsentRequest | null>(null)
  const [selectedScopes, setSelectedScopes] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isActive = true
    async function loadConsentRequest() {
      if (!baseUrl || !/^[0-9a-f-]{36}$/i.test(requestId)) {
        setError('La solicitud de conexión no es válida o está incompleta.')
        setIsLoading(false)
        return
      }
      const accessToken = await getCurrentAccessToken()
      if (!accessToken) {
        setError('La sesión de Karenda venció. Inicia sesión nuevamente para continuar.')
        setIsLoading(false)
        return
      }
      try {
        const response = await fetch(`${baseUrl}/oauth/consent?request_id=${encodeURIComponent(requestId)}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        })
        const result: unknown = await response.json().catch(() => null)
        if (!response.ok || typeof result !== 'object' || result === null) {
          throw new Error('La solicitud venció o ya no está disponible. Vuelve a conectar desde tu herramienta MCP.')
        }
        const consent = result as ConsentRequest
        if (isActive) {
          setRequest(consent)
          setSelectedScopes(consent.requested_scopes.filter((scope) => {
            const definition = MCP_SCOPES.find((item) => item.scope === scope)
            return definition !== undefined && !definition.elevated
          }))
        }
      } catch (loadError) {
        if (isActive) setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la solicitud de conexión.')
      } finally {
        if (isActive) setIsLoading(false)
      }
    }
    void loadConsentRequest()
    return () => { isActive = false }
  }, [baseUrl, requestId])

  const scopeGroups = groupMcpScopes(request?.requested_scopes ?? [])
  const visibleScopes = scopeGroups.flatMap((group) => group.scopes)
  const isBusy = isSubmitting || redirecting
  const selectedVisibleScopeCount = visibleScopes.filter((definition) => selectedScopes.includes(definition.scope)).length
  const allVisibleScopesSelected = visibleScopes.length > 0 && selectedVisibleScopeCount === visibleScopes.length
  const hasSelectedScope = selectedVisibleScopeCount > 0

  const toggleScope = (scope: string) => {
    setSelectedScopes((current) => current.includes(scope)
      ? current.filter((item) => item !== scope)
      : [...current, scope])
  }

  const toggleAllScopes = () => {
    setSelectedScopes(allVisibleScopesSelected ? [] : visibleScopes.map((definition) => definition.scope))
  }

  const decide = async (decision: 'approve' | 'deny') => {
    if (!baseUrl || !request || isSubmitting) return
    setError(null)
    setIsSubmitting(true)
    try {
      const result = await sendConsentRequest(`${baseUrl}/oauth/consent`, {
        request_id: request.request_id,
        decision,
        approved_scopes: decision === 'approve' ? selectedScopes : [],
      })
      if (!result.redirect_url) throw new Error('Karenda no entregó la dirección de retorno. Vuelve a intentar la conexión.')
      setRedirecting(true)
      window.location.assign(result.redirect_url)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'No se pudo completar la autorización.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section aria-labelledby="mcp-consent-title" className="mx-auto max-w-2xl">
      <h1 className="text-title font-semibold leading-9 text-ink" id="mcp-consent-title">
        {request ? `${request.client_name} quiere usar tu Karenda` : 'Autorizar un asistente'}
      </h1>
      <p className="mt-2 max-w-[65ch] text-sm leading-6 text-ink-muted">
        Elige qué podrá hacer con tu cuenta. No recibirá tu contraseña y puedes quitarle el
        acceso cuando quieras desde Asistentes.
      </p>

      {isLoading ? (
        <div className="mt-6 rounded-panel border border-border bg-surface">
          <SkeletonRows label="Cargando la solicitud" />
        </div>
      ) : null}

      {!isLoading && error ? (
        <Notice
          action={
            request ? undefined : (
              <Link
                className="inline-flex min-h-9 items-center font-medium underline underline-offset-2"
                to="/login"
              >
                Iniciar sesión en Karenda
              </Link>
            )
          }
          className="mt-6"
          tone="danger"
        >
          {error}
        </Notice>
      ) : null}

      {!isLoading && request ? (
        <>
          <dl className="mt-6 grid gap-x-6 gap-y-3 text-sm leading-6 sm:grid-cols-2">
            <div>
              <dt className="text-ink-muted">Volverás a</dt>
              <dd className="break-all font-medium text-ink">{request.redirect_host}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Solicitud válida hasta</dt>
              <dd className="font-medium text-ink">{formatDateTime(request.expires_at)}</dd>
            </div>
          </dl>

          <fieldset className="mt-6" disabled={isBusy}>
            <legend className="text-lg font-semibold text-ink">Permisos</legend>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p aria-live="polite" className="text-sm leading-6 text-ink-muted">
                {`${selectedVisibleScopeCount} de ${visibleScopes.length} permisos seleccionados.`}
              </p>
              <Button
                aria-label={
                  allVisibleScopesSelected
                    ? 'Quitar selección de todos los permisos'
                    : 'Seleccionar todos los permisos'
                }
                disabled={visibleScopes.length === 0}
                onClick={toggleAllScopes}
                variant="secondary"
              >
                {allVisibleScopesSelected ? 'Quitar selección' : 'Seleccionar todos'}
              </Button>
            </div>

            <div className="mt-3 divide-y divide-border rounded-panel border border-border bg-surface">
              {scopeGroups.map((group) => (
                <div className="px-4 py-3 sm:px-5" key={group.area}>
                  <h2 className="pt-1 text-sm font-semibold text-ink">{group.area}</h2>
                  {group.scopes.map((definition) => (
                    <label
                      className="flex min-h-11 cursor-pointer items-start gap-3.5 py-2"
                      key={definition.scope}
                    >
                      <input
                        checked={selectedScopes.includes(definition.scope)}
                        className="mt-0.5 size-5 shrink-0 accent-brand"
                        onChange={() => toggleScope(definition.scope)}
                        type="checkbox"
                        value={definition.scope}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium leading-6 text-ink">
                          {definition.label}
                          {definition.elevated ? (
                            <StatusLabel tone="warning">Permiso sensible</StatusLabel>
                          ) : null}
                        </span>
                        <span className="block text-sm leading-5 text-ink-muted">
                          {definition.description}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm leading-6 text-ink-muted">
              Los permisos sensibles cambian o borran datos y empiezan desactivados.
            </p>
            {!hasSelectedScope ? (
              <p className="mt-1 text-sm leading-6 text-danger">
                Selecciona al menos un permiso para autorizar la conexión.
              </p>
            ) : null}
          </fieldset>

          {redirecting ? (
            <Notice className="mt-4">{`Volviendo a ${request.client_name}…`}</Notice>
          ) : null}

          <div className="mt-6 grid gap-3 sm:flex sm:justify-end">
            <Button
              className="max-sm:order-last"
              disabled={isBusy}
              onClick={() => void decide('deny')}
              variant="secondary"
            >
              Cancelar
            </Button>
            <Button
              disabled={!hasSelectedScope || redirecting}
              isLoading={isSubmitting}
              loadingLabel="Guardando permiso…"
              onClick={() => void decide('approve')}
            >
              Autorizar Karenda
            </Button>
          </div>
        </>
      ) : null}
    </section>
  )
}
