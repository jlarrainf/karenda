export interface BackendFunctionError {
  error: string
  message: string
  statusCode: number
}

function readText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

/**
 * Flattens the Supabase Functions errors into the shape that Karenda services
 * already understand: HTTP status, stable code and user-facing message.
 */
export async function toBackendFunctionError(error: unknown): Promise<BackendFunctionError> {
  const context = (error as { context?: unknown } | null)?.context

  if (!(context instanceof Response)) {
    // No HTTP response reached the client, so this is a connectivity failure.
    return { error: 'NETWORK_ERROR', message: 'network failure', statusCode: 0 }
  }

  const payload: unknown = await context.clone().json().catch(() => null)
  const body = typeof payload === 'object' && payload !== null
    ? payload as Record<string, unknown>
    : {}

  return {
    error: readText(body.error_code) ?? readText(body.error) ?? readText(body.code) ?? '',
    message: readText(body.message) ?? readText(body.error_description) ?? '',
    statusCode: context.status,
  }
}
