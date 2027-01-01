# Tareas: Migración A Supabase Y Cloudflare Pages

Base: `origin/main` en `b019523`, worktree
`C:\Users\juani\Desktop\Programacion\karenda-wt-backend-migration`, rama
`feature/009-backend-migration-supabase-cloudflare`. Destino de integración:
`main` vía PR. No depende del trabajo local sin commit en
`fix/karenda-koreader-markdown-rendering`; se debe conciliar ese trabajo antes
de la implementación de clientes que modifique los mismos archivos.

## Fase 0: Inspección Y Preparación

- [x] **MIG-T01:** Inspeccionar reglas, colaboración, ramas y producción. Base
  limpia `b019523`; sin lock activo en el checkout fuente.
- [x] **MIG-T02:** Crear rama y worktree aislado. Checkout fuente con cambios
  sin commit preservado; destino de staging Supabase exclusivo creado por
  $0 en región `sa-east-1`, proyecto `hxwcxbjmrwosqydjargj`.
- [x] **MIG-T03:** Definir contrato, criterios de aceptación y límites de
  seguridad en `specs/009-backend-hosting-migration.md`.
- [ ] **MIG-T04:** Inventariar producción y staging usando herramientas
  administrativas de InsForge, incluyendo schedulers, funciones, claves,
  secretos por nombre, ramas, usuarios, cuotas y Storage. Contrastar la
  historia aplicada: Git contiene migraciones MCP OAuth duplicadas de
  septiembre y octubre y no se deben ejecutar ambas a ciegas.

## Fase 1: Respaldo Privado De Producción

- [x] **MIG-T05:** Obtener vía segura la credencial administrativa de InsForge
  con permiso de exportar base de datos y Auth. No solicitar ni copiarla al
  repositorio o al chat.
- [x] **MIG-T06:** Exportar fuera de InsForge el esquema completo y datos de
  todas las tablas, secuencias, funciones, triggers, grants, RLS, usuarios,
  identidades y metadatos transferibles; verificar que el dump puede leerse y
  restaurarse. Registrar recuentos por tabla y hashes del artefacto.
- [x] **MIG-T07:** Determinar qué credenciales, grants, contraseñas, roles,
  UUID e identidades se pueden transferir. Crear un mapeo privado si Auth no
  conserva IDs. No incluir sesiones ni contraseñas en claro.
- [x] **MIG-T08:** Inventariar buckets/objetos reales. Si hay datos, exportar
  objetos y metadatos en archivos separados y comprobar tamaños, cantidad,
  claves y propietarios.
- [x] **MIG-T09:** Registrar acceso, ACL, espacio libre y verificación del
  respaldo en la carpeta privada elegida por el usuario.

## Fase 2: Backend Supabase

- [ ] **MIG-T10:** Migrar migraciones SQL y tipos en orden, adaptando
  extensiones, roles, auth, triggers y funciones a Supabase; documentar
  compatibilidad por objeto.
- [ ] **MIG-T11:** Crear RLS por entidad y probar propietario/usuario cruzado,
  anon, CRUD, cambios de `owner_id`, integridad de relaciones y vistas/RPC.
- [ ] **MIG-T12:** Portar Canvas UC, sus revisiones y el scheduler administrado.
  Implementar lease/lock y evitar dos ejecuciones por conexión; documentar y
  probar el apagado ordenado del scheduler fuente.
- [ ] **MIG-T13:** Portar generación server-side de borradores IA de eventos y
  hábitos; configurar secretos sin imprimir ni versionar valores.
- [ ] **MIG-T14:** Portar el OAuth de producto de Karenda y herramientas MCP,
  incluidos PKCE, consentimientos, grants, rotación, revocación, idempotencia,
  rate limits y scopes. No usar el MCP administrativo de Supabase como
  implementación.
- [ ] **MIG-T15:** Restaurar respaldo en el proyecto aislado; comparar
  recuentos, IDs, relaciones, permisos, datos de Canvas y estado de dispositivos.
- [ ] **MIG-T16:** Probar Storage aparte si el inventario de producción
  encuentra objetos. Si no encuentra nada, guardar evidencia explícita.

## Fase 3: Web Y Clientes

- [ ] **MIG-T17:** Migrar servicios y autenticación del SDK InsForge a
  Supabase; no cambiar presentación ni textos españoles fuera de los mensajes
  requeridos por una reautorización.
- [ ] **MIG-T18:** Configurar Cloudflare Pages y publicar solo a preview; no
  enlazar dominio de producción ni cambiar DNS.
- [ ] **MIG-T19:** Verificar flujos web, Canvas y OAuth Karenda hasta consulta
  MCP autenticada de usuario; registrar flujos que requieren nueva sesión o
  consentimiento.
- [ ] **MIG-T20:** Migrar y firmar Android sobre `applicationId` y certificado
  existentes, incrementar `versionCode` y probar update in-place conservando
  almacenamiento cuando el dispositivo esté disponible.
- [ ] **MIG-T21:** Publicar paquete de prueba KOReader; migrar las URLs antiguas
  guardadas con actualización idempotente y comprobar que snapshot/caché y
  configuración persisten en el Kindle objetivo.

## Fase 4: Plan Gratis, Corte Y Recuperación

- [ ] **MIG-T22:** Medir cuotas reales de base, Storage, egress, Auth y Edge
  Functions; comprobar límites Cloudflare Pages; decidir viabilidad documentada
  sin pings artificiales ni coste.
- [ ] **MIG-T23:** Configurar backup externo periódico de Free, probar restore
  reciente y documentar recuperación de una pausa por inactividad.
- [ ] **MIG-T24:** Ensayar el corte: congelar escrituras, detener scheduler
  fuente, tomar backup y delta final, restaurar/verificar, desplegar Pages
  preview y activar un único scheduler destino.
- [ ] **MIG-T25:** Ensayar rollback sin pérdida: capturar cambios posteriores al
  corte, conciliarlos con la autoridad elegida antes de cambiar clientes; no
  volver a una base vieja mientras existan escrituras sin replicar. Mantener un
  camino de recuperación autoritativo en Supabase.
- [ ] **MIG-T26:** Producir runbook de aprobación y corte final, incluyendo
  variables por entorno, cambio de endpoints, sincronización de delta, pausa
  del scheduler antiguo, validación de clientes y reversa.
- [ ] **MIG-T27:** Mantener InsForge y sus datos disponibles hasta una
  aprobación explícita posterior y hasta verificar el período de observación.

## Evidencia Ejecutada

- 2026-11-24, fuente `origin/main` `b019523`: sin modificaciones; trabajo
  local paralelo conservado en su checkout.
- 2026-11-24, producción HTTP: web y consentimiento 200, metadata OAuth y
  recurso protegido 200, MCP anónimo 401 con challenge. No se completó login
  ni consulta autenticada.
- 2026-11-24, Supabase Free: organización plan `free`; cotización de proyecto
  `$0/month`; proyecto destino `ACTIVE_HEALTHY`; `public` vacío.
- 2026-11-24, código: no se encontró llamada a Storage API en `src/` o
  `functions/`; el estado real de buckets/objetos está pendiente.
- 2026-11-24, backup: creada
  `%LOCALAPPDATA%\Karenda\private-backups` con ACL de usuario actual y SYSTEM;
  no contiene aún el dump. BitLocker requiere privilegios de administrador para
  comprobar el cifrado; por ahora la protección confirmada es la ACL local.
- 2026-12-31, origen: InsForge responde 503, no admite restaurar el proyecto y
  anuncia su cierre para el 31-03-2027. Solo quedaba descargar el respaldo.
- 2026-12-31, respaldo (MIG-T05 a T09): dump completo descargado por la persona
  propietaria desde el panel, guardado fuera del repositorio con ACL de usuario
  actual y SYSTEM y con SHA-256 registrado. `gzip -t` correcto y final de dump
  completo. Contiene 3 cuentas, 78 eventos, 7 notas, 4 asignaturas, 1 grupo,
  1 hábito y 8 tokens de dispositivo. InsForge no reportó archivos de Storage.
- 2026-12-31, ensayo local en PostgreSQL 17 con esquema `auth` simulado y los
  permisos por defecto de Supabase: 17/17. Cubre línea base, migración de
  sesiones MCP, importación, recuentos, 45 claves foráneas, RLS en todas las
  tablas, anon sin acceso, aislamiento entre cuentas y `owner_id` inmutable.
  No sustituye la prueba sobre el proyecto Supabase real (MIG-T11 y T15).
- 2026-12-31, código (MIG-T10, T12, T13, T14 y T17 parciales): la app y las 12
  funciones usan Supabase a través de sus adaptadores. Vitest 233/233, Deno
  34/34, `tsc`, `deno check`, ESLint y compilación correctos; E2E público 4/4 y
  2 omitidas por requerir una cuenta. Sin desplegar: login real, funciones, MCP,
  Canvas e IA siguen sin verificar en Supabase.
- 2026-12-31, carga en Supabase (MIG-T11): las 2 migraciones aplicadas al
  proyecto `hxwcxbjmrwosqydjargj` (30 tablas, 49 políticas, ninguna tabla sin
  RLS) e importación en una transacción. 611 filas en 19 tablas, todas iguales
  al recuento esperado, y sin huérfanos en ninguna clave foránea. Con dos
  cuentas reales y anon, en una transacción revertida: lecturas, ediciones,
  borrados e inserciones cruzadas denegadas y `owner_id` inmutable.
- 2026-12-31, funciones: 12 desplegadas y 6 secretos configurados, sin
  `OPENROUTER_API_KEY`. Desde fuera, todas rechazan peticiones sin sesión y CORS
  solo admite `https://karenda.pages.dev`. En MCP: 401 con metadata del recurso,
  descubrimiento por `<issuer>/.well-known/...`, registro 201, redirección al
  consentimiento y código falso rechazado. El límite de peticiones usa la IP
  real del cliente. Los datos de esa prueba se borraron.
- 2026-12-31, web: la compilación de producción contra Supabase muestra el error
  correcto ante una clave falsa. Login con cuenta real sin probar.
- 2026-12-31, publicación autorizada por la persona propietaria: web en
  `https://karenda.pages.dev` (Cloudflare Pages, proyecto `karenda`) y registro
  de cuentas nuevas cerrado en Supabase (`disable_signup: true`). Desde un
  navegador, `/`, `/calendar` y `/mcp/consent` responden 200 y llevan al acceso,
  y una clave falsa muestra el error correcto. Cabeceras de seguridad activas.
- 2026-12-31, corrección del descubrimiento MCP: el SDK oficial 1.32.3 rechazaba
  la metadata OIDC de la función. Tras mover el emisor al origen web, el mismo
  SDK descubre, registra un cliente y llega al consentimiento. Funciones 36/36.
  Los datos de esa prueba se borraron.
- 2026-12-31, login real: la persona propietaria entró en la web publicada con
  su contraseña anterior; Supabase registra el acceso y una sesión activa.
- 2026-12-31, conexión de Claude: el conector autorizado por la persona
  propietaria leyó el perfil y los eventos, creó un evento de prueba y lo
  eliminó.
- 2026-12-31, rediseño de la web publicado en `https://karenda.pages.dev`: 275
  pruebas unitarias, tipos, lint y build correctos; 30 pruebas de navegador en
  escritorio y móvil, con datos simulados, correctas en local y contra el sitio
  publicado. Las 2 que requieren una cuenta se omitieron.
- 2026-12-31, pendiente: reconexión y programador de Canvas, clave de OpenRouter, URLs de
  Android y KOReader, y copias de seguridad externas periódicas.
