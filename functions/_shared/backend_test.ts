import { allowedOrigins, backendSecretKey, functionUrl } from "./backend.ts";
import { routePath } from "../karenda-mcp.ts";

function withEnv(values: Record<string, string>, run: () => void): void {
  const previous = Object.keys(values).map((name) => [name, Deno.env.get(name)] as const);
  for (const [name, value] of Object.entries(values)) Deno.env.set(name, value);
  try {
    run();
  } finally {
    for (const [name, value] of previous) {
      if (value === undefined) Deno.env.delete(name);
      else Deno.env.set(name, value);
    }
  }
}

function assertEquals(actual: unknown, expected: unknown): void {
  if (actual !== expected) throw new Error(`Expected ${String(expected)}, received ${String(actual)}.`);
}

Deno.test("named secret keys take precedence over the legacy key", () => {
  withEnv({
    SUPABASE_SECRET_KEYS: JSON.stringify({ default: "sb_secret_named" }),
    SUPABASE_SERVICE_ROLE_KEY: "legacy",
  }, () => assertEquals(backendSecretKey(), "sb_secret_named"));
  withEnv({ SUPABASE_SECRET_KEYS: "not json", SUPABASE_SERVICE_ROLE_KEY: "legacy" }, () => assertEquals(backendSecretKey(), "legacy"));
});

Deno.test("only the published web origin and local development are allowed", () => {
  withEnv({ KARENDA_WEB_ORIGIN: "https://karenda.example/", SUPABASE_URL: "https://project.supabase.co/" }, () => {
    assertEquals(allowedOrigins().has("https://karenda.example"), true);
    assertEquals(allowedOrigins().has("https://evil.example"), false);
    assertEquals(functionUrl("karenda-mcp"), "https://project.supabase.co/functions/v1/karenda-mcp");
  });
});

Deno.test("MCP routes ignore the prefixes added by the platform", () => {
  for (const prefix of ["", "/karenda-mcp", "/functions/v1/karenda-mcp"]) {
    assertEquals(routePath(`https://project.supabase.co${prefix}/oauth/token`), "/oauth/token");
    assertEquals(routePath(`https://project.supabase.co${prefix}/mcp`), "/mcp");
  }
  assertEquals(routePath("https://project.supabase.co/karenda-mcp"), "/");
});
