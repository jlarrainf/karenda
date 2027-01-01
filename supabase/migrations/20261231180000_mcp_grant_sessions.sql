-- Each MCP grant owns a renewable Supabase Auth session (specs 007 and 009).
-- The previous columns kept only the short-lived access token of the web session.

ALTER TABLE public.mcp_oauth_grants
  DROP CONSTRAINT mcp_oauth_grants_insforge_access_token_ciphertext_check,
  DROP CONSTRAINT mcp_oauth_grants_insforge_access_token_iv_check,
  DROP CONSTRAINT mcp_oauth_grants_insforge_expiry_check,
  DROP COLUMN insforge_access_token_ciphertext,
  DROP COLUMN insforge_access_token_iv,
  DROP COLUMN insforge_access_expires_at,
  ADD COLUMN session_access_token_ciphertext text,
  ADD COLUMN session_access_token_iv text,
  ADD COLUMN session_refresh_token_ciphertext text,
  ADD COLUMN session_refresh_token_iv text,
  ADD COLUMN session_expires_at timestamp with time zone;

-- Active grants hold a complete session; revoked grants must not keep secrets.
ALTER TABLE public.mcp_oauth_grants
  ADD CONSTRAINT mcp_oauth_grants_session_state_check CHECK (
    CASE WHEN revoked_at IS NULL THEN
      num_nulls(
        session_access_token_ciphertext, session_access_token_iv,
        session_refresh_token_ciphertext, session_refresh_token_iv,
        session_expires_at
      ) = 0
    ELSE
      num_nonnulls(
        session_access_token_ciphertext, session_access_token_iv,
        session_refresh_token_ciphertext, session_refresh_token_iv,
        session_expires_at
      ) = 0
    END
  ),
  ADD CONSTRAINT mcp_oauth_grants_session_size_check CHECK (
    length(session_access_token_ciphertext) <= 8192
    AND length(session_refresh_token_ciphertext) <= 8192
    AND length(session_access_token_iv) <= 64
    AND length(session_refresh_token_iv) <= 64
  );
