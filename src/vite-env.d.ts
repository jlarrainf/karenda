interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string
  readonly VITE_KARENDA_MCP_URL?: string
  readonly VITE_SIGNUP_ENABLED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
