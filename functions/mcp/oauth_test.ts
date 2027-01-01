import {
  buildOAuthMetadata,
  buildProtectedResourceMetadata,
  originAllowed,
  originHeaders,
  type McpOAuthConfig,
} from "./oauth.ts";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

function assertEquals(actual: string | null, expected: string | null): void {
  if (actual !== expected) throw new Error("Expected " + expected + ", got " + actual + ".");
}

const config: McpOAuthConfig = {
  functionOrigin: "https://project.supabase.co",
  endpointBase: "https://project.supabase.co/functions/v1/karenda-mcp",
  issuer: "https://karenda.example",
  resource: "https://project.supabase.co/functions/v1/karenda-mcp/mcp",
  protectedResourceMetadataUrl: "https://project.supabase.co/functions/v1/karenda-mcp/.well-known/oauth-protected-resource/mcp",
  authorizationMetadataUrl: "https://karenda.example/.well-known/oauth-authorization-server",
  consentUrl: "https://karenda.example/mcp/consent",
  webOrigin: "https://karenda.example",
  encryptionKey: "unused-in-this-test",
};

Deno.test("OAuth CORS returns headers for registered and variable-port loopback origins", () => {
  const loopback = new Request("https://project.supabase.co/functions/v1/karenda-mcp/mcp", {
    headers: { Origin: "http://127.0.0.1:56872" },
  });
  assert(originAllowed(loopback, config), "The dynamic loopback origin should be allowed.");
  assertEquals(originHeaders(loopback, config).get("Access-Control-Allow-Origin"), "http://127.0.0.1:56872");

  const registered = new Request("https://project.supabase.co/functions/v1/karenda-mcp/mcp", {
    headers: { Origin: "https://karenda.example" },
  });
  assertEquals(originHeaders(registered, config).get("Access-Control-Allow-Origin"), "https://karenda.example");

  const untrusted = new Request("https://project.supabase.co/functions/v1/karenda-mcp/mcp", {
    headers: { Origin: "https://attacker.example" },
  });
  assert(!originAllowed(untrusted, config), "An untrusted browser origin should be rejected.");
  assertEquals(originHeaders(untrusted, config).get("Access-Control-Allow-Origin"), null);
});

Deno.test("OAuth metadata names the web origin as issuer and the function as endpoint", () => {
  const metadata = buildOAuthMetadata(config);
  const resource = buildProtectedResourceMetadata(config);
  assertEquals(metadata.issuer as string, "https://karenda.example");
  assertEquals(
    metadata.token_endpoint as string,
    "https://project.supabase.co/functions/v1/karenda-mcp/oauth/token",
  );
  assertEquals(JSON.stringify(resource.authorization_servers), JSON.stringify([metadata.issuer]));
});

Deno.test("the metadata published with the web matches the deployed function", async () => {
  const toml = await Deno.readTextFile(new URL("../../supabase/config.toml", import.meta.url));
  const projectId = toml.match(/^project_id = "(.+)"/m)?.[1];
  const webOrigin = toml.match(/^site_url = "(.+)"/m)?.[1];
  assert(Boolean(projectId && webOrigin), "config.toml should declare the project and the web origin.");
  const published = JSON.parse(await Deno.readTextFile(
    new URL("../../public/.well-known/oauth-authorization-server", import.meta.url),
  ));
  const expected = buildOAuthMetadata({
    ...config,
    endpointBase: `https://${projectId}.supabase.co/functions/v1/karenda-mcp`,
    issuer: webOrigin!,
  });
  assertEquals(JSON.stringify(published), JSON.stringify(expected));
});
