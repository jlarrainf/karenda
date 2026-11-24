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

- [ ] **MIG-T05:** Obtener vía segura la credencial administrativa de InsForge
  con permiso de exportar base de datos y Auth. No solicitar ni copiarla al
  repositorio o al chat.
- [ ] **MIG-T06:** Exportar fuera de InsForge el esquema completo y datos de
  todas las tablas, secuencias, funciones, triggers, grants, RLS, usuarios,
  identidades y metadatos transferibles; verificar que el dump puede leerse y
  restaurarse. Registrar recuentos por tabla y hashes del artefacto.
- [ ] **MIG-T07:** Determinar qué credenciales, grants, contraseñas, roles,
  UUID e identidades se pueden transferir. Crear un mapeo privado si Auth no
  conserva IDs. No incluir sesiones ni contraseñas en claro.
- [ ] **MIG-T08:** Inventariar buckets/objetos reales. Si hay datos, exportar
  objetos y metadatos en archivos separados y comprobar tamaños, cantidad,
  claves y propietarios.
- [ ] **MIG-T09:** Registrar acceso, ACL, espacio libre y verificación del
  respaldo en la carpeta privada elegida por el usuario. El respaldo completo
  sigue bloqueado hasta completar MIG-T05.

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
