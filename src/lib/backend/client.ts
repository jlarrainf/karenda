import { Capacitor } from '@capacitor/core'
import { createClient, type SupportedStorage } from '@supabase/supabase-js'
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin'
import { toBackendFunctionError, type BackendFunctionError } from './functionError.ts'

const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '')
const configuredPublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
const configuredMcpUrl = import.meta.env.VITE_KARENDA_MCP_URL?.trim().replace(/\/$/, '')

export type { User as BackendUser } from '@supabase/supabase-js'

export const AUTH_SESSION_STORAGE_KEY = 'karenda.auth.session'

export const isBackendConfigured = Boolean(configuredUrl && configuredPublishableKey)

/** Android keeps refresh tokens in the system keystore instead of web storage. */
const secureDeviceStorage: SupportedStorage = {
  async getItem(key) {
    try {
      return (await SecureStoragePlugin.get({ key })).value
    } catch {
      // The plugin rejects missing keys; that is a signed-out device.
      return null
    }
  },
  async setItem(key, value) {
    await SecureStoragePlugin.set({ key, value })
  },
  async removeItem(key) {
    try {
      await SecureStoragePlugin.remove({ key })
    } catch {
      // Missing keys are already cleared; keep sign-out resilient.
    }
  },
}

const supabase = createClient(
  // The configuration screen replaces the app before these placeholders are used.
  configuredUrl || 'https://unconfigured.invalid',
  configuredPublishableKey || 'unconfigured',
  {
    auth: {
      autoRefreshToken: isBackendConfigured,
      detectSessionInUrl: false,
      persistSession: true,
      storageKey: AUTH_SESSION_STORAGE_KEY,
      ...(Capacitor.isNativePlatform() ? { storage: secureDeviceStorage } : {}),
    },
  },
)

interface FunctionInvokeOptions {
  body?: Record<string, unknown>
  method?: 'GET' | 'POST'
}

interface FunctionInvokeResult<T> {
  data: T | null
  error: BackendFunctionError | null
}

async function invokeFunction<T>(
  name: string,
  options: FunctionInvokeOptions = {},
): Promise<FunctionInvokeResult<T>> {
  const { data, error } = await supabase.functions.invoke<T>(name, options)
  return error
    ? { data: null, error: await toBackendFunctionError(error) }
    : { data, error: null }
}

/** The only entry point to the backend provider for the web and Android apps. */
export const backend = {
  auth: supabase.auth,
  database: {
    from: (table: string) => supabase.from(table),
    rpc: (name: string, parameters?: Record<string, unknown>) => supabase.rpc(name, parameters),
  },
  functions: { invoke: invokeFunction },
}

/** Returns a valid access token, renewing the session first when it expired. */
export async function getCurrentAccessToken(): Promise<string | null> {
  const { data, error } = await supabase.auth.getSession()
  return error ? null : data.session?.access_token ?? null
}

/** Forgets the session on this device; MCP grants keep their own sessions. */
export async function clearPersistedAuthSession(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: 'local' })
  } catch {
    // The local session is removed before the network request is attempted.
  }
}

export function getMcpBaseUrl(): string | null {
  if (configuredMcpUrl) return configuredMcpUrl
  return configuredUrl ? `${configuredUrl}/functions/v1/karenda-mcp` : null
}
