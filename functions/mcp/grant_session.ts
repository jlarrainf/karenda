import { createAdminClient, createAuthClient } from "../_shared/backend.ts";
import { decryptSecret, encryptSecret } from "./security.ts";

const RENEWAL_MARGIN_MS = 60 * 1000;

/** Encrypted Supabase session that belongs to exactly one MCP grant. */
export interface StoredGrantSession {
  session_access_token_ciphertext: string | null;
  session_access_token_iv: string | null;
  session_refresh_token_ciphertext: string | null;
  session_refresh_token_iv: string | null;
  session_expires_at: string | null;
}

export interface GrantSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

export const EMPTY_GRANT_SESSION: StoredGrantSession = {
  session_access_token_ciphertext: null,
  session_access_token_iv: null,
  session_refresh_token_ciphertext: null,
  session_refresh_token_iv: null,
  session_expires_at: null,
};

export const GRANT_SESSION_COLUMNS = Object.keys(EMPTY_GRANT_SESSION).join(", ");

/** The Auth server refused the session; retrying cannot make it valid again. */
export class GrantSessionRejectedError extends Error {}

export interface GrantSessionProvider {
  open(email: string, ownerId: string): Promise<GrantSession>;
  renew(refreshToken: string): Promise<GrantSession>;
  close(accessToken: string): Promise<void>;
}

interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
}

function toGrantSession(session: AuthSession): GrantSession {
  if (!session.expires_at) throw new Error("The Auth session has no expiry.");
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: new Date(session.expires_at * 1000).toISOString(),
  };
}

export function isRejectedSession(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  return status === 400 || status === 401 || status === 403;
}

export const supabaseGrantSessions: GrantSessionProvider = {
  async open(email, ownerId) {
    // The link is consumed here and never emailed, so consent opens a session
    // of its own instead of sharing the refresh token of the web session.
    const link = await createAdminClient().auth.admin.generateLink({ type: "magiclink", email });
    if (link.error) throw link.error;
    const { data, error } = await createAuthClient().auth.verifyOtp({
      token_hash: link.data.properties.hashed_token,
      type: "email",
    });
    if (error) throw error;
    if (!data.session || data.user?.id !== ownerId) {
      throw new Error("The Auth session does not belong to the grant owner.");
    }
    return toGrantSession(data.session);
  },

  async renew(refreshToken) {
    const { data, error } = await createAuthClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error) {
      if (isRejectedSession(error)) throw new GrantSessionRejectedError();
      throw error;
    }
    if (!data.session) throw new GrantSessionRejectedError();
    return toGrantSession(data.session);
  },

  async close(accessToken) {
    await createAdminClient().auth.admin.signOut(accessToken, "local");
  },
};

export async function sealGrantSession(
  session: GrantSession,
  encryptionKey: string,
): Promise<StoredGrantSession> {
  const [access, refresh] = await Promise.all([
    encryptSecret(session.accessToken, encryptionKey),
    encryptSecret(session.refreshToken, encryptionKey),
  ]);
  return {
    session_access_token_ciphertext: access.ciphertext,
    session_access_token_iv: access.iv,
    session_refresh_token_ciphertext: refresh.ciphertext,
    session_refresh_token_iv: refresh.iv,
    session_expires_at: session.expiresAt,
  };
}

function open(ciphertext: string | null, iv: string | null, encryptionKey: string): Promise<string> {
  if (!ciphertext || !iv) throw new GrantSessionRejectedError();
  return decryptSecret({ ciphertext, iv }, encryptionKey);
}

/**
 * Returns a usable access token for the grant, renewing and storing its session
 * when it is about to expire. Supabase accepts a just-rotated refresh token for
 * a few seconds, so parallel calls of one client renew safely.
 */
export async function resolveGrantAccessToken(
  stored: StoredGrantSession,
  encryptionKey: string,
  save: (session: StoredGrantSession) => Promise<void>,
  provider: GrantSessionProvider = supabaseGrantSessions,
  now: number = Date.now(),
): Promise<string> {
  if (stored.session_expires_at && Date.parse(stored.session_expires_at) - now > RENEWAL_MARGIN_MS) {
    return await open(stored.session_access_token_ciphertext, stored.session_access_token_iv, encryptionKey);
  }

  const refreshToken = await open(
    stored.session_refresh_token_ciphertext,
    stored.session_refresh_token_iv,
    encryptionKey,
  );
  const session = await provider.renew(refreshToken);
  await save(await sealGrantSession(session, encryptionKey));
  return session.accessToken;
}

/** Best effort: the grant is already unusable once its tokens are revoked. */
export async function closeGrantSession(
  stored: StoredGrantSession,
  encryptionKey: string,
  provider: GrantSessionProvider = supabaseGrantSessions,
): Promise<void> {
  try {
    const accessToken = await resolveGrantAccessToken(stored, encryptionKey, async () => {}, provider);
    await provider.close(accessToken);
  } catch {
    // An unreadable or already closed session leaves nothing to close.
  }
}
