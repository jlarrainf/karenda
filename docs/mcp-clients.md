# Conectar Karenda MCP a un harness

## Producción

El servidor MCP está en el proyecto Supabase de Karenda. El endpoint Streamable
HTTP para todos los clientes es:

~~~text
https://hxwcxbjmrwosqydjargj.supabase.co/functions/v1/karenda-mcp/mcp
~~~

El consentimiento se muestra en `https://karenda.pages.dev/mcp/consent`.

El emisor OAuth es el origen web, `https://karenda.pages.dev`. Supabase no
permite servir la ruta estándar de metadata en la raíz de su dominio, así que la
publica Cloudflare Pages desde `public/.well-known/oauth-authorization-server`.
Los endpoints que anuncia siguen en la Edge Function. Una prueba de
`npm run test:functions` falla si el archivo no coincide con la función o con
`supabase/config.toml`.

El entorno anterior de InsForge está cerrado: toda conexión hecha con él debe
agregarse y autorizarse de nuevo.

## Claude (web, escritorio y móvil)

Agrega un conector personalizado con el endpoint de producción e inicia sesión
en Karenda cuando se abra la pantalla de permisos.

## Codex CLI y Codex IDE

Codex CLI y el IDE comparten configuración. Añade el endpoint del entorno que
corresponda:

~~~powershell
codex mcp add karenda --url https://hxwcxbjmrwosqydjargj.supabase.co/functions/v1/karenda-mcp/mcp
codex mcp list
codex mcp login karenda
~~~

El comando de login abre el navegador para OAuth y consentimiento. Revisa los
permisos antes de autorizar.

## Claude Code

~~~powershell
claude mcp add --transport http karenda https://hxwcxbjmrwosqydjargj.supabase.co/functions/v1/karenda-mcp/mcp
claude mcp list
~~~

Después, ejecuta `/mcp` y completa el login OAuth en el navegador.

## OpenCode

~~~powershell
opencode mcp add karenda --url https://hxwcxbjmrwosqydjargj.supabase.co/functions/v1/karenda-mcp/mcp
opencode mcp list
opencode mcp auth karenda
~~~

La autenticación remota usa OAuth y abre el navegador para consentir en Karenda.

## Configuración del servidor por entorno

Configura estos valores en los secretos/variables de la Edge Function de cada
entorno, nunca en el harness ni en el bundle del navegador:

- `MCP_SESSION_ENCRYPTION_KEY`: secreto aleatorio de 32 bytes en base64url sin
  relleno, estable mientras existan concesiones OAuth. Si se rota, hay que
  volver a autorizar las conexiones existentes.
- `KARENDA_WEB_ORIGIN`: origen exacto de la aplicación web. Es el emisor OAuth y
  el origen de la pantalla de consentimiento; cambiarlo obliga a actualizar la
  metadata publicada y a reautorizar los clientes.

Supabase proporciona `SUPABASE_URL` y las claves del proyecto a cada función.

## Permisos y desconexión

Elige solo los scopes que necesites. Los permisos de escritura empiezan
desactivados en la pantalla de consentimiento. Karenda no comparte la
contraseña ni el token de sesión web con el harness. Puedes revocar una
conexión desde **Organización y conexiones → Conexiones MCP**; para quitar una
conexión local, usa el comando de eliminación de servidor del harness.

Cada herramienta que modifica datos requiere un UUID `idempotencyKey` nuevo
para cada operación lógica. Karenda guarda el resultado hasta 30 días, devuelve
la respuesta guardada cuando se repite la misma operación y rechaza reutilizar
la clave con argumentos distintos. No reintentes una escritura cuya respuesta
quedó en curso sin consultar antes su estado.

## Construir y desplegar la Edge Function

El empaquetador escribe un archivo por función en `supabase/functions/`, que no
se guarda en Git.

~~~powershell
npm run build:functions
npx supabase functions deploy karenda-mcp --use-api
~~~

La web se publica con la carpeta `dist` ya compilada. Ejecuta el comando desde
una carpeta fuera del repositorio: dentro, Cloudflare interpreta `functions/`
como código de Pages y la publicación falla.

~~~powershell
npx wrangler pages deploy <ruta al repositorio>/dist --project-name karenda --branch main
~~~

## Documentación oficial de clientes

- [Codex: MCP en Codex](https://developers.openai.com/codex/mcp)
- [Claude Code: MCP](https://code.claude.com/docs/en/mcp)
- [OpenCode: MCP servers](https://opencode.ai/v2/docs/mcp-servers)
