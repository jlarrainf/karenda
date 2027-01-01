import { createClient as createSupabaseClient } from "npm:@supabase/supabase-js@2.121.0";
import { toBackendFunctionError } from "../../src/lib/backend/functionError.ts";

const LOCAL_ORIGINS = [
  // Capacitor serves the Android bundle from this origin.
  "https://localhost",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

/** Headers that the web client sends on every function call. */
export const CLIENT_HEADERS = "Authorization, Content-Type, apikey, x-client-info";

/** Reads the new named keys first; the legacy JWT keys are retired in 2027. */
function readApiKey(namedKeysVariable: string, legacyVariable: string): string {
  try {
    const namedKeys: unknown = JSON.parse(Deno.env.get(namedKeysVariable) ?? "null");
    const defaultKey = (namedKeys as Record<string, unknown> | null)?.default;
    if (typeof defaultKey === "string" && defaultKey) return defaultKey;
  } catch {
    // A malformed dictionary falls back to the legacy variable.
  }
  return Deno.env.get(legacyVariable) ?? "";
}

export function backendUrl(): string {
  return (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
}

export function backendSecretKey(): string {
  return readApiKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
}

function backendPublishableKey(): string {
  return readApiKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
}

export function functionUrl(name: string): string {
  return `${backendUrl()}/functions/v1/${name}`;
}

/** Origin of the published web app, used for CORS, links and MCP consent. */
export function webOrigin(): string {
  return (Deno.env.get("KARENDA_WEB_ORIGIN") ?? "").trim().replace(/\/$/, "");
}

export function allowedOrigins(): Set<string> {
  return new Set([webOrigin(), ...LOCAL_ORIGINS]);
}

const statelessAuth = {
  autoRefreshToken: false,
  detectSessionInUrl: false,
  persistSession: false,
} as const;

/** Anonymous client used only to exchange and renew Auth sessions. */
export function createAuthClient() {
  return createSupabaseClient(backendUrl(), backendPublishableKey(), { auth: statelessAuth });
}

/** Client bound to one person; every query runs under their RLS policies. */
export function createClient({ accessToken }: { accessToken: string }) {
  const client = createSupabaseClient(backendUrl(), backendPublishableKey(), {
    auth: statelessAuth,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });

  return {
    auth: {
      async getCurrentUser() {
        const { data, error } = await client.auth.getUser(accessToken);
        const user = data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
        return { data: { user }, error };
      },
    },
    database: {
      from: (table: string) => client.from(table),
      rpc: (name: string, parameters?: Record<string, unknown>) => client.rpc(name, parameters),
    },
    functions: {
      async invoke(name: string, options: { method?: "GET" | "POST"; body?: Record<string, unknown> } = {}) {
        const { data, error } = await client.functions.invoke(name, options);
        return error
          ? { data: null, error: await toBackendFunctionError(error) }
          : { data, error: null };
      },
    },
  };
}

/** Privileged client: it bypasses RLS, so callers must filter by owner. */
export function createAdminClient() {
  const client = createSupabaseClient(backendUrl(), backendSecretKey(), { auth: statelessAuth });

  return {
    auth: client.auth,
    database: {
      from: (table: string) => client.from(table),
      rpc: (name: string, parameters?: Record<string, unknown>) => client.rpc(name, parameters),
    },
  };
}
