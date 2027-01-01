import {
  closeGrantSession,
  EMPTY_GRANT_SESSION,
  type GrantSession,
  type GrantSessionProvider,
  GrantSessionRejectedError,
  resolveGrantAccessToken,
  sealGrantSession,
  type StoredGrantSession,
} from "./grant_session.ts";

const encryptionKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(7))).replace("=", "");
const now = Date.parse("2026-12-31T12:00:00.000Z");
const minutesFromNow = (minutes: number) => new Date(now + minutes * 60_000).toISOString();

function session(accessToken: string, refreshToken: string, minutes: number): GrantSession {
  return { accessToken, refreshToken, expiresAt: minutesFromNow(minutes) };
}

function createProvider(renewed: GrantSession | Error) {
  const calls = { closed: [] as string[], renewed: [] as string[] };
  const provider: GrantSessionProvider = {
    open: () => Promise.reject(new Error("Unexpected call.")),
    renew(refreshToken) {
      calls.renewed.push(refreshToken);
      return renewed instanceof Error ? Promise.reject(renewed) : Promise.resolve(renewed);
    },
    close(accessToken) {
      calls.closed.push(accessToken);
      return Promise.resolve();
    },
  };
  return { calls, provider };
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("The operation should have failed.");
}

Deno.test("a stored grant session never contains readable tokens", async () => {
  const stored = await sealGrantSession(session("access-one", "refresh-one", 60), encryptionKey);
  const serialized = JSON.stringify(stored);
  assert(!serialized.includes("access-one") && !serialized.includes("refresh-one"), "A token was stored in clear text.");
});

Deno.test("a valid grant session is reused without contacting the Auth server", async () => {
  const stored = await sealGrantSession(session("access-one", "refresh-one", 30), encryptionKey);
  const { calls, provider } = createProvider(new Error("Unexpected renewal."));
  const token = await resolveGrantAccessToken(stored, encryptionKey, () => Promise.reject(new Error("Unexpected save.")), provider, now);
  assert(token === "access-one" && calls.renewed.length === 0, "A valid session was renewed.");
});

Deno.test("an expiring grant session is renewed and its rotated tokens are saved", async () => {
  const stored = await sealGrantSession(session("access-one", "refresh-one", 0.5), encryptionKey);
  const { calls, provider } = createProvider(session("access-two", "refresh-two", 60));
  let saved: StoredGrantSession | null = null;
  const token = await resolveGrantAccessToken(stored, encryptionKey, (next) => {
    saved = next;
    return Promise.resolve();
  }, provider, now);
  assert(token === "access-two" && calls.renewed[0] === "refresh-one", "The session was not renewed.");
  assert(saved, "The rotated tokens were not saved.");
  const next = await resolveGrantAccessToken(saved, encryptionKey, () => Promise.resolve(), provider, now + 59.5 * 60_000);
  assert(next === "access-two" && calls.renewed[1] === "refresh-two", "The rotated refresh token was lost.");
});

Deno.test("a rejected renewal and an erased session both require a new authorization", async () => {
  const stored = await sealGrantSession(session("access-one", "refresh-one", -10), encryptionKey);
  const { provider } = createProvider(new GrantSessionRejectedError());
  const save = () => Promise.resolve();
  assert(await rejection(resolveGrantAccessToken(stored, encryptionKey, save, provider, now)) instanceof GrantSessionRejectedError, "The rejection was hidden.");
  assert(await rejection(resolveGrantAccessToken(EMPTY_GRANT_SESSION, encryptionKey, save, provider, now)) instanceof GrantSessionRejectedError, "An erased session was accepted.");
});

Deno.test("an outage while renewing is not mistaken for a rejected session", async () => {
  const stored = await sealGrantSession(session("access-one", "refresh-one", -10), encryptionKey);
  const { provider } = createProvider(new Error("Service unavailable."));
  const error = await rejection(resolveGrantAccessToken(stored, encryptionKey, () => Promise.resolve(), provider, now));
  assert(!(error instanceof GrantSessionRejectedError), "An outage would have revoked the grant.");
});

Deno.test("closing a grant session never fails the revocation", async () => {
  const { calls, provider } = createProvider(session("access-two", "refresh-two", 60));
  const expired = await sealGrantSession(session("access-one", "refresh-one", -999_999), encryptionKey);
  await closeGrantSession(expired, encryptionKey, provider);
  assert(calls.closed[0] === "access-two", "The renewed session stayed open.");
  await closeGrantSession(EMPTY_GRANT_SESSION, encryptionKey, provider);
  assert(calls.closed.length === 1, "A missing session was closed.");
});
