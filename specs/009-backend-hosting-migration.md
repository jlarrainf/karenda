# Migración De Backend Y Hosting A Planes Gratuitos

## Objetivo Y Alcance

Migrar Karenda desde InsForge Cloud a un proyecto Supabase Free exclusivo y
publicar la SPA en Cloudflare Pages Free. La solución será administrada y no
dependerá de Jilfern, de otro servidor propio ni de planes pagados. Esta spec
no autoriza cambiar DNS, reemplazar la producción, eliminar InsForge ni
contratar servicios.

La aplicación conservará calendario, eventos, asignaturas, grupos personales,
notas, hábitos, registros e historial de reglas, recurrencias, Canvas UC,
borradores con IA, MCP OAuth de Karenda, Android y KOReader. El MCP
administrativo de Supabase no reemplaza el OAuth ni las herramientas de Karenda.
No se rediseña la interfaz.

## Estado Inicial Y Entornos

- Producción observada el 24-11-2026: `https://karenda.insforge.site/` y
  `/mcp/consent` responden 200; la metadata OAuth y la metadata de recurso
  protegido MCP responden 200; el endpoint MCP sin token responde 401 con
  challenge. Esto no demuestra un login OAuth completo ni una consulta
  autenticada. El encabezado HTTP observado indica Vercel para la web actual;
  el backend público de producción usa InsForge.
- Staging MCP documentado en
  `https://5zz5dxgt-h6d.function2.insforge.app/karenda-mcp/mcp` está en la rama
  aislada `karenda-mcp-release` y no contiene datos de dominio. Su OAuth
  autenticado y los flujos con datos siguen pendientes según
  `docs/mcp-clients.md`. No se usará como origen de datos de producción.
- La trazabilidad Git registra Canvas en producción con las funciones
  `karenda-canvas-connection` y `karenda-canvas-sync`, sus tablas y el cron
  `0 * * * *`; el piloto con una cuenta Canvas UC real sigue pendiente. Para
  MCP, la trazabilidad registra que Codex completó OAuth y consultó perfil,
  grupos, eventos y hábitos autenticados en producción. La prueba repetida en
  esta tarea fue solo HTTP público; escritura real de grupos y gates multiusuario
  aún aparecen pendientes en la trazabilidad.
- Destino creado para esta migración: proyecto Supabase exclusivo `karenda`,
  región `sa-east-1`, ID `hxwcxbjmrwosqydjargj`, organización Free, estado
  `ACTIVE_HEALTHY`, sin tablas a la inspección inicial. Es staging hasta
  completar la migración, restauración y validación; no sirve tráfico real.
- Cloudflare Pages publica la web en `https://karenda.pages.dev` desde el
  31-12-2026.

El historial Git contiene definiciones de tablas del dominio, hábitos,
dispositivos, Canvas y OAuth. `migrations/` también conserva una migración MCP
OAuth de septiembre junto a la versión integrada de octubre que vuelve a
declarar las mismas tablas. No aplicar todo el directorio en orden sin
contrastar el historial real de migraciones de producción.

## Contrato De Datos Y Seguridad

1. El inventario incluye todos los esquemas, filas y secuencias de usuario:
   eventos y catálogos, notas, hábitos, registros, historial de frecuencias,
   tareas recurrentes y ocurrencias, vínculos de Canvas y revisiones, tokens
   de dispositivos, concesiones OAuth MCP, controles de idempotencia, límites
   de tasa e historial operativo que tenga valor funcional. La lista estática
   del repositorio no reemplaza el inventario live.
2. La restauración preservará UUID de usuarios y filas siempre que la
   importación soportada de Auth lo permita. Si debe mapear usuarios, se
   registrará una correspondencia uno-a-uno privada y verificada y se
   migrarán todas las claves foráneas, propietarios, relaciones y permisos.
   No se importarán contraseñas en claro ni sesiones activas. Contraseñas,
   proveedores externos, sesiones, permisos OAuth o tokens que no sean
   transferibles requerirán restablecer contraseña, volver a iniciar sesión,
   reautorizar Canvas o reconectar el dispositivo según corresponda.
3. La importación conservará cifrado e IV de credenciales Canvas y tokens
   protegidos solo si la clave de cifrado y su versión se transfieren de forma
   segura. Si no, la conexión quedará desconectada y el usuario volverá a
   autorizar Canvas; nunca se tratará una credencial ilegible como válida.
4. Se preservarán propietarios, relaciones y semántica de borrado. Cada tabla
   expuesta tendrá privilegios mínimos, RLS habilitado y políticas verificadas
   para lectura, inserción, actualización y borrado propio, con denegación de
   acceso anónimo y entre cuentas.
5. Storage se inventariará aparte: buckets, políticas, objetos, metadatos,
   claves y propietarios. La revisión estática del código base no encontró uso
   de Storage API; solo un inventario de producción confirma si hay buckets u
   objetos que exportar.
6. El respaldo de producción completo se guarda cifrado o en una ubicación
   privada con ACL restringida, fuera de InsForge, del repositorio y del chat.
   Incluirá dump lógico con datos, roles/permisos necesarios, Auth exportable,
   manifiesto de recuentos/checksums y Storage por separado cuando exista. No
   se considera respaldo el esquema vacío ni una rama de staging.

### Portabilidad Por Tipo De Dato

| Elemento | Tratamiento previsto | Gate |
| --- | --- | --- |
| UUID, filas de dominio, historial, claves foráneas y `owner_id` | Exportar e importar preservando IDs y relaciones | Recuentos, FK, unicidad y mapeo de Auth verificados |
| Email, metadatos e identidad externa de Auth | Exportar solo campos transferibles y recrearlos con el UUID si el flujo soportado lo permite | Confirmar soporte de importación de Auth; no insertar a ciegas en tablas internas administradas |
| Hash de contraseña | No asumir portabilidad entre proveedores | Si el formato seguro no es compatible, requerir restablecimiento de contraseña |
| Sesiones y refresh tokens de usuario | No trasladar; pertenecen al proveedor anterior | Nuevo inicio de sesión en web y Android |
| Roles, grants, RLS, triggers, funciones y extensiones | Recrear desde SQL revisado para PostgreSQL/Supabase; no importar roles internos de plataforma | Revisar políticas y probar dos cuentas |
| Credenciales Canvas cifradas | Transferir ciphertext/IV junto con clave y versión solo por canal seguro | Si falta la clave, reautorizar Canvas |
| Device tokens de KOReader | Mantener hashes y propietarios; migrar la URL guardada mediante una actualización compatible | Probar el token existente contra destino sin limpiar caché |
| Grants y tokens MCP de Karenda | Mantener registros/auditoría cuando sea seguro; no asumir que el cambio de issuer conserva autorización | Reautorizar Codex en el endpoint nuevo y probar consulta real |
| Objetos de Storage | Copiar binarios y metadatos por separado | Inventario live de buckets y checksums de objetos |

## Contratos De Plataforma

- Supabase aloja Auth, PostgreSQL, RLS, funciones Edge y los trabajos
  programados. Cloudflare Pages sirve la SPA estática; no se añade otro backend
  ni una base local de producción.
- Canvas mantendrá sincronización/revisión y el horario funcional existente.
  Solo un programador podrá reclamar una conexión a la vez; el reclamo será
  atómico, con expiración recuperable, e idempotente. La transferencia apagará
  el programador InsForge antes de habilitar el de Supabase y medirá que nunca
  haya dos ejecuciones concurrentes por conexión.
- Las funciones de borradores con IA seguirán siendo server-side. Los secretos
  del proveedor no entrarán en el bundle web o Android.
- Karenda conservará su propio authorization server OAuth, consentimiento,
  PKCE, scopes, grants, rotación/revocación, límites y endpoints MCP. Se probará
  de extremo a extremo desde autorización del cliente hasta consulta con token
  autenticado y datos propios. El MCP de administración de Supabase es una
  herramienta de operación y no parte del producto.
- Las URLs de Android y KOReader se actualizarán mediante una versión
  compatible. KOReader deberá cambiar la URL guardada sin eliminar su caché;
  la actualización Android conservará datos de la app cuando se instale sobre
  el mismo `applicationId` y firma. Un nuevo login, autorización de Canvas o
  emparejamiento es una reautorización, no pérdida de dominio.

## Límites Del Plan Gratuito Y Decisión De Viabilidad

La revisión de límites vigente queda registrada en el plan. Supabase Free
incluye 500 MB de base por proyecto, 1 GB de Storage, 5 GB de egress, 50.000
MAU y 500.000 invocaciones de Edge Functions; no ofrece backups automáticos
descargables y puede pausar un proyecto tras siete días de actividad
insuficiente. Cloudflare Pages Free limita builds a uno concurrente y 500 al
mes, y activos a 20.000 ficheros de hasta 25 MiB. La viabilidad exige medir uso
real, instalar backups externos recurrentes y aceptar explícitamente el riesgo
de pausa/restauración manual; no se crearán pings artificiales para eludirlo.
La organización Supabase Free ya tenía otro proyecto activo antes de crear este
Karenda exclusivo. Ahora hay dos proyectos activos (Karenda y otro) y dos
inactivos. El límite Free es de dos proyectos activos. El
tamaño de DB se limita por proyecto, pero egress, Storage, MAU y Edge
invocations se agregan por organización; el uso del otro proyecto no se pudo medir
desde esta revisión. Las cuotas de builds de Pages son por cuenta Cloudflare y
su uso actual tampoco está conectado.
Fuentes revisadas el 24-11-2026: [precios y cuotas de Supabase](https://supabase.com/pricing),
[facturación por organización](https://supabase.com/docs/guides/platform/billing-on-supabase),
[pausa de proyectos Free](https://supabase.com/docs/guides/platform/free-project-pausing),
[backups](https://supabase.com/docs/guides/platform/backups) y
[límites de Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/).

## Decisiones De Implementación (31-12-2026)

InsForge anunció el cierre de su servicio alojado para el 31-03-2027 y ya no
permite restaurar el proyecto pausado: solo entrega un respaldo descargable. El
origen no puede volver a recibir escrituras, así que no hay delta final ni
rollback hacia InsForge; el respaldo privado es la única fuente de los datos.
La persona propietaria eligió Supabase como destino.

1. **Esquema.** `supabase/migrations/` parte de una sola línea base generada
   desde el dump de producción, en lugar de reejecutar `migrations/`. Revoca los
   permisos amplios que Supabase concede por defecto y vuelve a otorgar
   exactamente los de producción. `migrations/` queda como historia.
2. **Adaptador.** La web y las funciones hablan con Supabase a través de un
   módulo propio (`src/lib/backend/client.ts` y `functions/_shared/backend.ts`).
   El resto del código no importa el SDK del proveedor.
3. **Sesión web.** Supabase no ofrece la cookie de renovación que restauraba la
   sesión al abrir otra pestaña. La sesión web se guarda en `localStorage`, de
   modo que la pantalla de consentimiento MCP, que abre una pestaña nueva, la
   reconozca. Android conserva el almacenamiento seguro del sistema. Cerrar
   sesión afecta solo al dispositivo actual y no a las conexiones MCP.
4. **Funciones.** Cada función se empaqueta en un único archivo dentro de
   `supabase/functions/<nombre>/`, generado y no versionado. `verify_jwt` queda
   activo en las funciones que solo usa la web y desactivado en las que reciben
   tokens de dispositivo, OAuth de Karenda o el secreto del programador; esas
   funciones autentican por su cuenta.
5. **Claves.** Las funciones prefieren las claves nuevas (`SUPABASE_SECRET_KEYS`
   y `SUPABASE_PUBLISHABLE_KEYS`) y aceptan las heredadas solo como respaldo,
   porque Supabase las retira a comienzos de 2027.
6. **MCP.** Cada concesión usa su propia sesión renovable; ver la sección 5 de
   `specs/007-mcp-integration.md`.
   El emisor OAuth es el origen web y su metadata se publica con la web en
   `/.well-known/oauth-authorization-server`, porque Supabase responde 401 en la
   raíz de su dominio y los clientes MCP oficiales rechazan la alternativa OIDC.
7. **Datos no importados.** Clientes, concesiones y tokens MCP (cambia el
   emisor), códigos de vinculación caducados y la credencial de Canvas (cifrada
   con una clave que no se pudo recuperar). MCP y Canvas requieren reconexión.
8. **Registro de cuentas.** El correo integrado de Supabase no sirve para
   verificar cuentas de terceros. Mientras no exista un SMTP propio, las altas
   nuevas quedan cerradas en el destino; las cuentas importadas no se afectan.

## Criterios De Aceptación

- **CA-009-01:** El inventario documenta producción y staging por separado,
  incluyendo hosting, proyecto/branch de backend, funciones, horarios,
  secretos por nombre y rutas públicas; nunca incluye valores secretos.
- **CA-009-02:** Hay un respaldo privado validado del esquema y los datos de
  producción, con recuentos por tabla, relaciones, usuarios exportables,
  permisos/políticas y comprobación de integridad. Storage se exporta y valida
  separadamente si producción lo utiliza.
- **CA-009-03:** El destino aislado restaura todos los datos previstos; los
  recuentos, claves foráneas, propietario y relaciones coinciden o cada
  excepción queda explicada y aprobada. Ningún dato personal llega a GitHub o
  al chat.
- **CA-009-04:** Dos cuentas de prueba demuestran aislamiento RLS en todas las
  entidades expuestas y ausencia de acceso anónimo. La verificación incluye
  mutaciones y lecturas cruzadas, no solo inspección del esquema.
- **CA-009-05:** Canvas UC permite importar, sincronizar, revisar y resolver
  propuestas; los trabajos programados no se solapan y se mantiene un solo
  programador activo.
- **CA-009-06:** Los borradores con IA de eventos y hábitos funcionan con
  secretos server-side y conservan confirmación humana antes de guardar.
- **CA-009-07:** OAuth propio de Karenda completa autorización y una consulta
  MCP autenticada en el destino; scopes, propiedad de datos, revocación y
  errores quedan comprobados. El MCP administrativo Supabase no sustituye la
  prueba.
- **CA-009-08:** KOReader actualizado migra las URLs persistidas y conserva
  caché y configuración; una instalación Android existente recibe una
  actualización firmada compatible sin desinstalar ni borrar sus datos cuando
  la plataforma lo permita. Los pasos de reautorización se documentan.
- **CA-009-09:** Cuotas, consumo observado, límites, presupuesto $0 y riesgo
  de pausa se comprueban para los proyectos/organizaciones reales. Una
  suspensión de staging no podrá afectar producción.
- **CA-009-10:** Existe un corte ensayado: pausa de escrituras, último delta,
  conciliación, activación de un solo scheduler, smoke de todos los clientes y
  rollback que conserva escrituras posteriores al corte.
- **CA-009-11:** El reemplazo se valida en dominios de preview sin cambiar DNS,
  tráfico de producción ni eliminar InsForge. La entrada a producción queda
  como paso de aprobación explícita.

## Tareas Y Bloqueos

Ver `specs/009-backend-hosting-migration-tasks.md`. El respaldo de datos reales
se obtuvo el 31-12-2026 desde el panel de InsForge. No se copiarán
credenciales desde un `.env.local` de otro worktree sin autorización y sin una
transferencia de secretos segura.
