# Matriz De Trazabilidad

## Migración De Backend Y Hosting (Spec 009)

| Requisito | Implementación / evidencia | Estado |
| --- | --- | --- |
| MIG-CA-01 Inventario por entorno | Spec 009 y producción HTTP observada; inventario administrativo completo pendiente | Parcial |
| MIG-CA-02 Respaldo privado con datos | Dump completo con SHA-256 en carpeta local con ACL restringida; restaurado en PostgreSQL 17 local con recuentos iguales; InsForge no reportó archivos de Storage | Automatizado |
| MIG-CA-03 Restauración íntegra | `supabase/migrations/`; ensayo local 17/17; carga en Supabase con 611 filas en 19 tablas iguales al origen y sin huérfanos | Verificado |
| MIG-CA-04 Aislamiento RLS multiusuario | Ensayo local y proyecto Supabase con dos cuentas y anon: lecturas y mutaciones cruzadas denegadas | Verificado |
| MIG-CA-05 Canvas y scheduler único | Trazabilidad fuente registra funciones desplegadas y cron `0 * * * *`; piloto real, no solapamiento e inventario administrativo de staging pendientes | Parcial |
| MIG-CA-06 Borradores IA | Funciones portadas a `functions/_shared/backend.ts` con `deno check`; clave de OpenRouter y prueba real pendientes | Parcial |
| MIG-CA-07 OAuth propio MCP Karenda | `functions/mcp/oauth_test.ts` y `grant_session_test.ts`; Claude conectado en producción el 2026-12-31: lectura, creación y eliminación de un evento de prueba | Verificado |
| MIG-CA-08 Android y KOReader | Capacitor usa URL compilada y KOReader conserva caché local; actualizaciones compatibles y dispositivo real pendientes | Pendiente |
| MIG-CA-09 Cuotas y pausa Free | Organización Supabase Free y proyecto a $0 verificados; consumo real no medido; riesgo de pausa documentado | Parcial |
| MIG-CA-10 Corte y reversa | Borrador en `docs/backend-migration-cutover-draft.md`; secuencia pendiente de ensayo y sin autorización para DNS/tráfico real | Pendiente |

Esta matriz relaciona cada requisito de `specs/001-web-mvp.md`,
`specs/002-ai-event-capture.md` y `specs/003-habits-and-recurring-tasks.md`
con su implementación y verificación. `Automatizado` significa que existe una
prueba local ejecutada; `Estático` significa que se verificó mediante código,
migración, CLI o documentación; `Pendiente` requiere un entorno o autorización
que todavía no está disponible; `Planificado` todavía no tiene implementación.

## Requisitos Funcionales

| Requisito | Implementación | Verificación | Estado |
| --- | --- | --- | --- |
| RF-01 | `authService`, `sessionStore`, `AuthPage`, `lib/insforge/client` | `authService.test.ts`, `sessionStore.test.ts`; login y recarga autenticados verificados en navegador local | Automatizado + navegador |
| RF-02 | `routes.tsx`, `ProtectedRoute`, `ProtectedLayout`, `AuthPage` | `public-routes.spec.ts`, `sessionStore.test.ts`, `errors.test.ts`; recorrido E2E autenticado pendiente | Parcial |
| RF-03 | Servicios con `owner_id`, migración y RLS | Tests de servicios; políticas InsForge verificadas por CLI; prueba runtime de hábitos con dos cuentas aprobada | Parcial |
| RF-04 | `SubjectForm`, `subjectService`, validación | `SubjectForm.test.tsx`, `validation.test.ts`, `domainServices.test.ts` | Automatizado |
| RF-05 | `SubjectForm`, `catalogStore`, `subjectService` | `SubjectForm.test.tsx`, `catalogStore.test.ts`, `domainServices.test.ts` | Automatizado |
| RF-06 | Errores de asociación, triggers y eliminación protegida | `errors.test.ts`, `catalogStore.test.ts`, migración revisada | Automatizado + estático |
| RF-07 | `PersonalGroupForm`, `personalGroupService` | `PersonalGroupForm.test.tsx`, `validation.test.ts`, `domainServices.test.ts` | Automatizado |
| RF-08 | `PersonalGroupsPage`, `catalogStore`, `personalGroupService` | `PersonalGroupForm.test.tsx`, `catalogStore.test.ts` | Automatizado |
| RF-09 | Errores de asociación, triggers y eliminación protegida | `errors.test.ts`, `catalogStore.test.ts`, migración revisada | Automatizado + estático |
| RF-10 | `EventForm`, `eventService` y relaciones académicas | `EventForm.test.tsx`, `validation.test.ts`, `domainServices.test.ts` | Automatizado |
| RF-11 | `EventForm`, `eventService` y relaciones personales | `EventForm.test.tsx`, `validation.test.ts` | Automatizado |
| RF-11.1 | `CalendarPage` y selector de tipo en `EventForm` | `EventForm.test.tsx`, typecheck y build | Automatizado + estático |
| RF-11.2 | `CalendarGrid` y `CompactMonth` entregan la fecha y hora elegidas al formulario | `CalendarPage.test.tsx`, `CompactMonth.test.tsx` | Automatizado |
| RF-12 | Fechas de duración, todo el día y mapper FullCalendar | `EventForm.test.tsx`, `dateUtils.test.ts`, `calendarEventMapper.test.ts` | Automatizado |
| RF-13 | Validación de rangos inclusivos | `validation.test.ts`, `EventForm.test.tsx` | Automatizado |
| RF-14 | Edición completa y validación combinada | `eventService.ts`, `domainServices.test.ts`, `EventForm.test.tsx` | Automatizado |
| RF-15 | `EventDetail`, `ConfirmDialog`, `calendarStore` | Confirmación en `EventDetail.test.tsx`; prueba de servicio real pendiente | Parcial |
| RF-16 | Estados explícitos y parches de estado que conservan fechas y modo all-day | `eventPatchSchema`, `eventService`, `validation.test.ts`, `domainServices.test.ts`, `calendarEventMapper.test.ts`, `EventDetail.test.tsx`, `calendarStore.test.ts` | Automatizado |
| RF-16.1 | Casilla de estado en cada fila de Agenda y Mes móvil | `AgendaView.test.tsx`, `app-flows.spec.ts` | Automatizado |
| RF-17 | `CalendarPage` y navegación de Agenda | `CalendarPage.test.tsx`, `AgendaView.test.tsx`; navegación E2E autenticada pendiente | Parcial |
| RF-17.1 | `CalendarPage` y fecha inicial de `AgendaView` | typecheck, build y revisión de UI | Automatizado + estático |
| RF-18 | `AgendaView` y `listUpcomingEvents` | `AgendaView.test.tsx`, `domainServices.test.ts` | Automatizado |
| RF-18.1 | `AgendaView` y `getAgendaDays` comienzan por hoy y reúnen eventos, hábitos y tareas por fecha | `AgendaView.test.tsx`, `dayGroups.test.ts` | Automatizado |
| RF-19 | FullCalendar `dayGridMonth` y `CompactMonth` en móvil | `app-flows.spec.ts` con datos simulados | Automatizado |
| RF-20 | FullCalendar `timeGridWeek` y `listEvents` | `app-flows.spec.ts` con datos simulados, incluidos los eventos de todo el día sin término en el primer día visible | Automatizado |
| RF-21 | FullCalendar `timeGridDay` y `listEvents` | `app-flows.spec.ts` con datos simulados y `domainServices.test.ts`, incluidos los eventos de todo el día sin término | Automatizado |
| RF-22 | `eventFilters` y barra de búsqueda | `eventFilters.test.ts`, `CalendarPage.test.tsx` | Automatizado |
| RF-23 | Filtros por categoría y rango | `eventFilters.test.ts`, `CalendarFiltersPanel.test.tsx`, `CalendarPage.test.tsx` | Automatizado |
| RF-23.1 | `filterDisplayItems` aplica los filtros a hábitos y tareas proyectados | `eventFilters.test.ts` | Automatizado |
| RF-24 | `clearFilters` y estado compartido | `CalendarPage.test.tsx`, `calendarStore.test.ts` | Automatizado |
| RF-25 | `NoteEditor`, `noteService`, `noteStore` | `NoteEditor.test.tsx`, `noteStore.test.ts`, `validation.test.ts`, `domainServices.test.ts` | Automatizado |
| RF-26 | `MarkdownRenderer` y vista previa | `MarkdownRenderer.test.tsx`, `NoteEditor.test.tsx` | Automatizado |
| RF-27 | `rehype-sanitize` y enlaces seguros | `MarkdownRenderer.test.tsx` | Automatizado |
| RF-28 | `AppError`, estados de stores y feedback de formularios | `errors.test.ts`, tests de stores y componentes | Automatizado |
| RF-29 | `EventForm`, `eventService`, validación y migración de plazo/condición de atraso | `EventForm.test.tsx`, `validation.test.ts`, `domainServices.test.ts` | Automatizado |
| RF-30 | Cálculo de fecha límite y `EventDetail` | `lateSubmission.test.ts`, `EventDetail.test.tsx` | Automatizado |
| RF-31 | Proyección snapshot y mapeo Lua de metadatos opcionales | `snapshot_mapper_spec.lua`, verificación de función Edge | Pendiente: no hay runtime Deno/Lua disponible y la migración no está aplicada |
| KR-CA-050 | Filtro de eventos de `karenda-koreader-snapshot` para eventos de todo el día sin término | `functions/_shared/koreader_snapshot_test.ts`; función publicada en Supabase el 2027-01-01 | Automatizado; Kindle pendiente |

## Requisitos De Creación Asistida Con IA

| Requisito | Implementación | Verificación | Estado |
| --- | --- | --- | --- |
| RF-IA-01 | `karenda-ai-event-drafts`, validación de bearer y `getCurrentUser` | Inspección de la función desplegada | Estático |
| RF-IA-02 | Contrato de prompt en `aiEventService` y función | `aiEventService.test.ts` | Automatizado |
| RF-IA-03 | Catálogo cargado server-side con cliente autenticado | Inspección de función y RLS del SDK | Estático |
| RF-IA-04 | Fallback secuencial de OpenRouter | Inspección del orden de modelos en la función | Estático |
| RF-IA-05 | Validación de respuesta y banderas de revisión | `aiEventService.test.ts`, `validation.test.ts` | Automatizado |
| RF-IA-05.1 | Modo guiado, preguntas serializables y respuestas | `aiEventService.test.ts`, `AiEventPromptPanel.test.tsx`, inspección de función | Automatizado + estático |
| RF-IA-06 | `AiEventPromptPanel` y reutilización de `EventForm` | `AiEventPromptPanel.test.tsx` | Automatizado |
| RF-IA-07 | Confirmación y guardado a través de `calendarStore` | `CalendarPage.test.tsx`, `AiEventPromptPanel.test.tsx` | Automatizado |
| RF-IA-08 | Validación existente de `eventInputSchema` | `validation.test.ts`, `AiEventPromptPanel.test.tsx` | Automatizado |
| RF-IA-09 | Resultado total/parcial del guardado múltiple | `AiEventPromptPanel.test.tsx` | Automatizado |
| RF-IA-10 | `OPENROUTER_API_KEY` solo en función server-side | Secreto InsForge, búsqueda estática y bundle de producción | Automatizado + estático |
| RF-IA-11 | Función sin escrituras de prompt/respuesta | Inspección de función desplegada | Estático |
| RF-IA-12 | `CalendarPage` crea grupos confirmados y asocia eventos | `CalendarPage.test.tsx`, `validation.test.ts` | Automatizado |
| RF-IA-13 | `CalendarPage` crea asignaturas confirmadas y asocia eventos | `CalendarPage.test.tsx`, `validation.test.ts` | Automatizado |

## Criterios De Aceptación De Creación Asistida

| Criterio | Verificación actual | Estado |
| --- | --- | --- |
| CA-IA-01 a CA-IA-06 | `aiEventService.test.ts`, `validation.test.ts`, `AiEventPromptPanel.test.tsx`, `CalendarPage.test.tsx`; inspección de función | Automatizado + estático |
| CA-IA-07 | Búsqueda estática del secreto y bundle de producción | Automatizado |
| CA-IA-08 | `npm test`, lint, typecheck, build y documentación | Automatizado |
| CA-IA-09 | Flujo guiado, `Otro`, propuestas de catálogo y segunda generación | `AiEventPromptPanel.test.tsx`, `aiEventService.test.ts`, typecheck y build | Automatizado + estático |

## Creación Asistida De Hábitos Con IA

| Requisito | Implementación | Verificación | Estado |
| --- | --- | --- | --- |
| RF-H-29 a RF-H-32 | `karenda-ai-habit-drafts`, `errors.ts`, `aiHabitService` | `aiHabitService.test.ts`, `errors.test.ts`, revisión de función | Automatizado + estático |
| RF-H-33 a RF-H-35 | `AiHabitPromptPanel`, `HabitForm`, `habitService` | `aiHabitService.test.ts`, validación y búsqueda estática de secretos | Automatizado + estático |
| CA-H-16 a CA-H-19 | Panel de borradores y manejo compartido de `429` | Tests unitarios; E2E autenticado pendiente | Automatizado + parcial |
| RF-H-36 a RF-H-41 | Switch rápido/guiado, contrato de preguntas, normalización cuantitativa y filtros colapsables | `aiHabitService.test.ts`, typecheck, build y revisión de UI | Automatizado + estático |
| CA-H-20 a CA-H-23 | “Estudiar 1 hora”, preguntas guiadas, cambio de modo y conservación de filtros | `aiHabitService.test.ts`, typecheck y build; E2E autenticado pendiente | Automatizado + parcial |

## Requisitos No Funcionales

| Requisito | Verificación actual | Estado |
| --- | --- | --- |
| RNF-01 | TypeScript, React, Vite y build local | Automatizado |
| RNF-02 | Configuración de FullCalendar en `CalendarPage` | Estático |
| RNF-03 | React Markdown, GFM y sanitización | Tests de Markdown | Automatizado |
| RNF-04 | SDK de InsForge como capa de persistencia | Revisión de arquitectura y código | Estático |
| RNF-05 | Zustand como caché, sin base local de producción | Revisión de stores y dependencias | Estático |
| RNF-06 | No existen rutas backend ni autenticación alternativa | Revisión del árbol y `package.json` | Estático |
| RNF-07 | UUID y contratos en `types/domain.ts` y migración | Revisión de tipos y esquema | Estático |
| RNF-08 | Conversión ISO y límites locales | `dateUtils.test.ts`, `domainServices.test.ts` | Automatizado |
| RNF-09 | Fechas all-day sin desplazamiento visible | `dateUtils.test.ts`, `EventForm.test.tsx` | Automatizado |
| RNF-10 | Nulos, relaciones, estados y destinos explícitos | Tipos, validación y migración | Estático |
| RNF-11 | RLS y privilegios por rol | CLI: políticas, RLS habilitado y sin privilegios `anon`; runtime entre cuentas pendiente | Parcial |
| RNF-12 | Código, nombres y comentarios en inglés | Lint y revisión de código | Automatizado + estático |
| RNF-13 | UI y errores visibles en español | Tests de componentes y E2E público | Automatizado |
| RNF-14 | Mappers conservan títulos, descripciones y Markdown | Servicios y `MarkdownRenderer.test.tsx` | Automatizado |
| RNF-15 | Color acompañado de texto y estado | Mapper, Agenda y detalle | Automatizado + estático |
| RNF-16 | Layout responsive, navegación principal persistente, drawer móvil y E2E desktop/mobile público | `ProtectedLayout.test.tsx`, Playwright público; recorrido autenticado pendiente | Parcial |
| RNF-17 | Foco, teclado, nombres accesibles y estados textuales | `ProtectedLayout.test.tsx`, revisión UI y CSS global | Parcial |
| RNF-18 | `ProtectedLayout`, jerarquía de fecha, vistas, búsqueda y filtros | `ProtectedLayout.test.tsx`, `CalendarPage.test.tsx`, `app-flows.spec.ts`, `ui-design.md` | Automatizado |
| RNF-19 | Sanitización Markdown | `MarkdownRenderer.test.tsx` | Automatizado |
| RNF-20 | Cobertura trazable y checks de calidad | Esta matriz, `npm test`, lint, typecheck, build e Impeccable | Parcial |

## Criterios De Aceptación

| Criterio | Verificación actual | Estado |
| --- | --- | --- |
| CA-01 | Auth local, persistencia de sesión en `sessionStorage`, `ProtectedRoute` y redirección pública | `authService.test.ts`, `sessionStore.test.ts`, `public-routes.spec.ts`; flujo autenticado y recarga verificados en navegador local | Automatizado + navegador |
| CA-01.1 | Registro cerrado según `VITE_SIGNUP_ENABLED` | `AuthPage.test.tsx` | Automatizado |
| CA-02 | Formularios, stores y servicios de catálogo | Automatizado |
| CA-03 | Errores y triggers de asociaciones | Automatizado + estático |
| CA-04 | Formularios y detalle de eventos; crear, completar y eliminar en `app-flows.spec.ts` | Automatizado |
| CA-04.1 | Acción única y selector de tipo dentro del formulario, en `EventForm.test.tsx` y `app-flows.spec.ts` | Automatizado |
| CA-04.2 | Crear desde un día u hora libre, en `CalendarPage.test.tsx` y `CompactMonth.test.tsx` | Automatizado |
| CA-05 | Validaciones, fechas locales y mapper | Automatizado |
| CA-06 | Estados en detalle, Agenda y calendario; CA-21 conserva los datos temporales al completar eventos all-day o multidiarios | `validation.test.ts`, `domainServices.test.ts`, `EventDetail.test.tsx`, `calendarStore.test.ts` | Automatizado |
| CA-07 | Componentes y Agenda; recorrido autenticado pendiente | Parcial |
| CA-08 | Agrupación, orden y estados de Agenda | Automatizado |
| CA-08.1 | Agenda comienza por hoy aunque no tenga eventos, en `AgendaView.test.tsx` | Automatizado |
| CA-09 | Búsqueda, filtros y limpieza | Automatizado |
| CA-10 | CRUD de notas en stores, servicios y componentes | Automatizado |
| CA-11 | Markdown extendido y sanitización | Automatizado |
| CA-12 | Errores de validación, carga, guardado y eliminación | Automatizado |
| CA-13 | Políticas estáticas verificadas; dos cuentas runtime pendientes | Parcial |
| CA-14 | InsForge SDK y no backend alternativo | Estático |
| CA-15 | Navegación primaria, foco, menú móvil, tamaños táctiles y ajuste al ancho | `ProtectedLayout.test.tsx`; `app-flows.spec.ts` recorre nueve pantallas en escritorio y móvil con datos simulados | Automatizado |
| CA-16 | Matriz y checks locales; faltan RLS y E2E autenticado de producción | Parcial |
| CA-17 | Revisión de alcance; no hay compartir ni plugin | Estático |

## Seguimiento De Hábitos Y Tareas Recurrentes

La funcionalidad está definida en specs/003-habits-and-recurring-tasks.md.
La implementación local está en `main` y las migraciones de hábitos ya fueron
promovidas al proyecto principal `karenda`; la prueba RLS entre cuentas quedó
verificada en las siete tablas. El E2E autenticado sigue pendiente por falta de
credenciales de prueba.

### Requisitos Funcionales

| Requisito | Implementación prevista | Verificación prevista | Estado |
| --- | --- | --- | --- |
| RF-H-01 a RF-H-02 | Ruta /habits, ProtectedLayout y navegación primaria | Typecheck, tests locales; E2E responsive pendiente | Parcial |
| RF-H-03 a RF-H-06 | HabitForm, habitValidation y habitService | Tests de formulario y Zod | Automatizado |
| RF-H-07 a RF-H-11 | HabitRow, habitEvaluation y habitStore | Tests del evaluador y formulario; registrar y deshacer en `app-flows.spec.ts` | Automatizado |
| RF-H-07.1 | `HabitTodayView` y `getRemovableLogId` | `HabitTodayView.test.tsx`, `habitStatus.test.ts` | Automatizado |
| RF-H-12 a RF-H-15 | Ciclo de vida, reglas versionadas y estadísticas | Tests puros y revisión de código | Automatizado + estático |
| RF-H-16 a RF-H-17 | HabitNotesPanel, HabitNotesLibrary, habitService y Markdown seguro | Test contextual de carga, render seguro y eliminación; E2E pendiente | Parcial |
| RF-H-18 a RF-H-20 | CalendarDisplayItem y proyección FullCalendar/Agenda | Tests de rango, visibilidad y solo lectura | Automatizado + parcial |
| RF-H-21 a RF-H-24 | RecurringTaskForm, recurring_task_schedule_versions, habitService y recurringTaskStore | Tests de servicio, store y formulario; RLS runtime aprobada; E2E pendiente | Automatizado + parcial |
| RF-H-25 a RF-H-28 | Filtros, feedback, RLS y ausencia de permisos de notificación | Tests locales, migración revisada y RLS runtime; E2E pendiente | Parcial |
| RF-H-42 a RF-H-43 | Sincronización de la fecha local al entrar en `Hoy` y `HabitListSkeleton` para la carga inicial y los cambios de fecha | Tests del store, typecheck, lint, build y revisión de accesibilidad | Automatizado + estático |
| RF-H-44 | Orden de acciones del encabezado compartido entre web y Android | Test de componente, typecheck, lint y build | Automatizado + estático |

### Requisitos No Funcionales

| Requisito | Implementación prevista | Verificación prevista | Estado |
| --- | --- | --- | --- |
| RNF-H-01 a RNF-H-03 | React/Vite/Zustand, servicios puros y validaciones | Typecheck, lint y Vitest | Automatizado |
| RNF-H-04 a RNF-H-07 | Fechas civiles, proyección explícita, fuentes e idempotencia | Tests de fechas, contratos y migración revisada | Automatizado + estático |
| RNF-H-08 a RNF-H-09 | Componentes accesibles y matriz actualizada | Auditoría estática y Testing Library; E2E pendiente | Parcial |

### Criterios De Aceptación

| Criterio | Verificación prevista | Estado |
| --- | --- | --- |
| CA-H-01 a CA-H-03 | Formulario, relaciones, recurrencias y tres tipos de seguimiento | Tests de formulario/validación y typecheck | Automatizado |
| CA-H-04 a CA-H-08 | Evaluador puro, historial, pausas y versiones de regla | Tests de recurrencia/evaluación y revisión de flujo | Automatizado + parcial |
| CA-H-09 a CA-H-11 | Estadísticas, notas y proyección de calendario | Tests de motor/proyección; UI autenticada pendiente | Automatizado + parcial |
| CA-H-12 a CA-H-13 | Flujos de tareas, filtros, errores y responsive | Tests locales, lint y build; E2E pendiente | Parcial |
| CA-H-14 a CA-H-15 | Integración RLS, revisión de snapshot v1 y alcance web-only | SQL revisado, snapshot sin cambios y RLS runtime en siete tablas; E2E pendiente | Parcial |
| CA-H-24 | Fecha local actual al abrir `Hoy` y esqueleto visible mientras cargan hábitos/ocurrencias | Tests del store, typecheck, lint, build y revisión de accesibilidad; E2E autenticado pendiente | Automatizado + parcial |
| CA-H-25 | Orden `Nuevo hábito` y `Agregar con IA` en ambas plataformas | Test de componente, typecheck, lint y build; E2E autenticado pendiente | Automatizado + parcial |

### Brechas Y Riesgos A Vigilar

- Definir durante la migración si las reglas versionadas usarán columnas
  explícitas, un payload discriminado validado o una combinación de ambos.
- Evitar que la proyección de cuotas sin días fijos sugiera una obligación diaria
  falsa; la UI deberá distinguir meta de periodo y ocurrencia programada.
- Mantener HabitNote separado de notes mientras el snapshot v1 de KOReader solo
  admita notas de asignaturas y grupos personales.
- Probar meses con menos días, cambios de zona horaria, pausas y correcciones
  históricas antes de construir gráficas.
- No planificar todavía una escritura desde KOReader hasta fijar un contrato
  posterior de scope, vinculación e idempotencia.
- La migración se validó en una rama aislada limpia y se promovió al proyecto
  principal mediante dry-run sin conflictos y merge transaccional; el segundo
  paso `20260902130000` activa RLS en la tabla de versiones de tareas que quedó
  fuera del primer paso.

- La ingesta inicial quedó especificada en
  specs/004-koreader-habit-log-ingestion.md; su evolución implementada para
  estadísticas y hábitos está en la spec 005. El snapshot v1 no se modifica.

## Coordinación De Estadísticas KOReader–Hábitos

La implementación de `specs/005-koreader-stats-habit-coordination.md` queda
trazada así:

| Requisito | Implementación | Verificación | Estado |
| --- | --- | --- | --- |
| RF-SH-01 métricas diarias | `statistics_collector.lua`, `anki_stats_adapter.lua` | Specs Lua con runtime KOReader | Local |
| RF-SH-02 vínculos y creación explícita | Migración, RPC `setup_koreader_habit_links`, `KoreaderStatsSetupPanel` y validación de fecha local en `karenda-koreader-habit-links` | `karendaKoreaderHabitLinksValidation.test.ts`, typecheck y tests UI; prueba autenticada pendiente | Local/parcial |
| RF-SH-03 ingesta protegida e idempotente | `karenda-koreader-habit-sync.ts`, scope `write:habit_logs`, `koreader_link_id`; `20260922032151_qualify-device-pairing-code-update.sql` califica `device_pairing_codes.id` en la RPC de canje | Migración registrada como aplicada en el proyecto padre y versionada aquí; no se reaplicó; integración autenticada pendiente | Local/parcial |
| RF-SH-04 día/mes/año y precedencia | `koreaderStats.ts`, `habitEvaluation.ts`, `HabitsPage.tsx` | Vitest | Automatizado |
| RF-SH-05 backfill, corrección y offline | `stats_sync_service.lua`, `stats_sync_store.lua` | Specs Lua y Kindle real pendiente | Local/parcial |
| RNF-SH-01 privacidad y no modificación de snapshot | Token solo en Authorization; archivos aislados del snapshot/SimpleUI | Revisión estática | Automatizado + estático |

La migración y las nuevas funciones Edge no se declaran desplegadas hasta que
InsForge confirme la aplicación en una rama y la prueba autenticada.

## Gaps De Cierre

- Mantener la prueba RLS runtime como smoke de regresión cuando cambie el
  esquema de hábitos.
- Completar el flujo E2E autenticado con creación, búsqueda, filtros y notas.
- Evidencia actual de navegador: el login público pasa en escritorio y móvil;
  los escenarios autenticados se omiten sin credenciales de prueba y el
  redirect protegido se omite cuando InsForge no está disponible en el entorno.
- Completar el smoke test autenticado de producción; el frontend ya está
  publicado en `https://5zz5dxgt.insforge.site` y el smoke test público pasa en
  escritorio y móvil.
- Resolver la revisión de credenciales documentadas antes de considerar el MVP
  listo para publicar; la clave de usuario expuesta previamente ya fue retirada
  de `agents.md` y `tasks.md`, pero debe rotarse desde InsForge.

## Aplicación Android

| Requisito | Implementación | Verificación | Estado |
| --- | --- | --- | --- |
| RF-A-01 | Capacitor y assets del build local | `npm run android:build` y APK debug generado | Automatizado |
| RF-A-02 a RF-A-03 | Cliente InsForge compartido y rutas protegidas existentes | Typecheck, tests web; smoke autenticado Android pendiente | Parcial |
| RF-A-04 | Estado de conectividad y feedback de mutaciones | Test de componente; dispositivo sin red pendiente | Parcial |
| RF-A-05 a RF-A-06 | Adaptador de botón Atrás y apertura externa | Smoke de navegación Android | Planificado |
| RF-A-07 | Configuración pública y secretos fuera del código | Revisión estática del bundle; auditoría final pendiente | Parcial |
| RF-A-08 | Sesión nativa persistida mediante `capacitor-secure-storage-plugin` (Android Keystore/SharedPreferences cifradas) | Typecheck, build Android y revisión de plugin | Automatizado + estático |
| RF-A-09 | Encabezado compacto con ocultación al desplazarse y cubierta sólida de barra de estado | Test de visibilidad del layout; smoke Android pendiente | Parcial |
| RF-A-10 | Cajón móvil bajo el área segura, cubierta sólida y solo rutas secundarias | Test del cajón; smoke Android pendiente | Parcial |
| RF-A-11 | Flujo IA de eventos rápido/guiado, preguntas, `Otro` y propuestas de catálogo | `AiEventPromptPanel.test.tsx`, `aiEventService.test.ts`, typecheck y build Android | Automatizado + estático |
| RF-A-12 | Ruta Canvas, bandeja de revisión y sincronización manual del calendario dentro de los assets Capacitor | `CanvasPage.test.tsx`, `CalendarPage.test.tsx`, `verify-android-canvas.mjs`, `npm run android:build` y APK debug | Automatizado + build Android |
| RF-A-13 | Recuperación explícita de sesión no comprobable y retorno a la ruta protegida | `ProtectedRoute.test.tsx`, `sessionStore.test.ts`, typecheck y build Android | Automatizado + build Android |
| RNF-A-01 a RNF-A-03 | `capacitor.config.ts`, `webDir` local y `android/` | Lint, typecheck, build y `cap doctor` | Automatizado |
| RNF-A-04 a RNF-A-06 | HTTPS, `SystemBars` con variables CSS de insets, `applicationId` provisional y firma fuera del repositorio | Lint, build Android y auditoría de release pendiente | Parcial |
| CA-A-01 | Shell Android con assets locales | APK debug generado; instalación pendiente | Parcial |
| CA-A-02 a CA-A-04 | InsForge y estado offline | Tests web; emulador/teléfono y RLS pendiente | Parcial |
| CA-A-05 a CA-A-07 | Áreas seguras mediante `SystemBars`, navegación y configuración nativa; APK release pendiente | Test de layout y build; smoke físico, análisis de secretos e instalación pendientes | Parcial |
| CA-A-08 | Encabezado sensible al desplazamiento y fondo sólido de barra de estado | Tests de layout; smoke físico pendiente | Parcial |
| CA-A-09 | Cajón móvil respeta la barra de estado y evita repetir navegación principal | Test del layout; smoke físico pendiente | Parcial |
| CA-A-10 | Preparación y confirmación de eventos asistidos desde Android | Tests de servicio/panel, build web y sincronización de Capacitor | Automatizado + parcial |
| CA-A-11 | Paridad Canvas en APK local, incluyendo revisión, color de ramo y acción manual del calendario | `CanvasPage.test.tsx`, `CalendarPage.test.tsx`, `verify-android-canvas.mjs` y build Gradle | Automatizado + build Android |
| CA-A-12 | Botón de inicio de sesión nuevamente, limpieza de sesión local y retorno al destino protegido | `ProtectedRoute.test.tsx`, `sessionStore.test.tsx` y build Android | Automatizado + build Android |

## Estado De Eventos Desde InkDesk

**Relación de ramas y despliegue:** el cambio Git `273911f` de
`fix/karenda-koreader-event-status`, basado en
`origin/codex/release-all-changes` (`1b796b4232bc6401b2ec37a3e08a9c3f622456ef`),
se integró mediante `b8e763a` en `codex/release-all-changes`. La política de
integración de worktrees se incorporó desde `docs/worktree-integration-policy`
mediante `9e56680`. Se reutilizó la rama InsForge existente `karenda-mcp`
(`schema-only`); no se creó, reinició ni fusionó una rama InsForge ni se desplegó
a producción. La migración `20260926120000_add-event-status-device-scope.sql`
se aplicó explícitamente en esa rama. `karenda-koreader-device-tokens` se
actualizó y `karenda-koreader-event-status` se creó; ambas aparecen activas.
Karenda Web quedó en estado `READY` en `https://5zz5dxgt-tkp.insforge.site`
(despliegue `b2216141-8cea-4cea-9519-3f77da494e4c`).

El merge de `karenda-mcp` no se reutiliza para producción: el dry-run actual
detecta conflictos en `system.secrets`, `edge_function.karenda-mcp` y el
historial de migraciones, que avanzó después del T0 de la rama. Para mantener
esas configuraciones y las migraciones recientes, se creó la migración
forward-only `20261002232503_add-device-event-status-scope.sql` a partir del
cambio ya validado en staging. La aplicación en el proyecto padre queda
pendiente de esta publicación.

Comprobaciones ejecutadas en la tarea: Deno 2.9.6 typecheck de ambas funciones, npm run lint, npm run typecheck, build Vite y cinco pruebas de DeviceTokensPage pasan. Sobre la rama combinada `9e56680` vuelven a pasar lint, typecheck, build, Deno y la suite completa (55 archivos, 195 pruebas). GitHub CI terminó en verde para push y pull_request del PR #15 con HEAD `ffd33b4`. El preview web staging responde 200; la función de `karenda-mcp` responde OPTIONS 204 y POST sin autenticación 401. El endpoint del proyecto principal `https://5zz5dxgt.function2.insforge.app/karenda-koreader-event-status` responde 404 sin credenciales y permanece sin despliegue, tal como exige el límite de producción. La migración está aplicada y ambas funciones están activas en `karenda-mcp`; la web staging está READY en https://5zz5dxgt-tkp.insforge.site. Durante la E2E previa, token sin permiso dio 403; bearer inválido 401; cuerpo/estado/UUID inválidos 400; evento ajeno o inexistente 404. El popup físico cambió un evento sintético propio pending → completed → pending y Karenda Web mostró cada estado. El evento de otro dueño siguió pending. Se retiró write:event_status al terminar: el token físico quedó activo con read:snapshot, y el token auxiliar fue revocado. ADB confirma NUHD220386 conectado y los paquetes debug/staging instalados; no se leyeron tokens. La consulta actual de snapshot omite eventos de día completo con end_at IS NULL; el evento E2E se configuró como horario para validar este cambio, sin ampliar el alcance a esa regla. Producción permanece sin cambios.

| Requisito | Implementación | Verificación | Estado |
| --- | --- | --- | --- |
| KR-REQ-042 | Scope opcional, acciones web para dispositivos activos, función Edge con estado allowlist y filtro de propietario, actualización confirmada en InkDesk | Suite Dispositivos, suite combinada (55 archivos/195 pruebas), lint/typecheck/build, Deno, migración/despliegue staging, rechazos 401/403/400/404, popup físico pending → completed → pending y confirmación de ambos estados en Karenda Web | E2E en `karenda-mcp`; integrado en `codex/release-all-changes` (`b8e763a`) y verificado en `9e56680`; migración de producción versionada, pendiente de aplicar |

## Sincronización Canvas UC

| Requisito | Implementación | Verificación | Estado |
| --- | --- | --- | --- |
| RF-C-01 a RF-C-02 | `karenda-canvas-connection`, AES-GCM, secretos server-side y allowlist por UUID | Funciones activas en producción, llamadas anónimas `401`, cero credenciales iniciales y tabla privada | Desplegado |
| RF-C-03 a RF-C-08 | `karenda-canvas-sync`, tareas/discusiones/eventos, planificador resumido y contenido Canvas, tablas de vínculos, candidatos ±7 días y `CanvasPage` | `reconciliation.test.ts`, `CanvasPage.test.tsx`, migraciones aplicadas en producción | Desplegado + automatizado; smoke real pendiente |
| RF-C-09 a RF-C-11 | Comparación base/local/remoto, conflictos y completitud monotónica | Tests unitarios de reconciliación y estado; piloto real pendiente | Automatizado + parcial |
| RF-C-12 a RF-C-15 | Sanitización, filtro de indicaciones académicas, esquema IA estricto, hashes, propuestas y avisos de retiro | `canvasContent.test.ts`, tests de HTML malicioso, salida IA inválida y deduplicación | Automatizado + estático |
| RF-C-16 a RF-C-20 | Ejecuciones idempotentes, `429`, vencimiento, desconexión y programador horario | Índice exclusivo, funciones activas y schedule `0 * * * *` en producción | Desplegado |
| RF-C-21 | Categoría editable, procedencia y enlace Canvas en `EventDetail` | `EventDetail.test.tsx`, typecheck y build | Automatizado |
| RF-C-22 | Estado de cursos Canvas en asignaturas, desvinculación reversible y confirmación | `SubjectsPage.test.tsx`, `SubjectForm.test.tsx`, migración/RPC RLS | Desplegado + automatizado |
| RF-C-23 | Acción de sincronización Canvas en el encabezado del calendario | `CalendarPage.test.tsx`, build y E2E público | Desplegado + automatizado |
| RF-C-24 | Recursos secundarios bloqueados producen ejecución parcial; colecciones ausentes no generan avisos | `karenda-canvas-sync`, `canvasWarnings.test.ts`, despliegue de función y tests de regresión del frontend | Automatizado + desplegado; smoke real pendiente |
| RF-C-25 | Texto HTML remoto se normaliza a Unicode bien formado antes de JSON/IA | `canvasText.test.ts`, función Canvas | Desplegado + automatizado; smoke real pendiente |
| RF-C-26 | Anuncios resuelven ramo por curso, filtran indicaciones académicas y extraen fecha, hora, duración, sala y abreviación | `canvasAssessment.test.ts`, `canvasContent.test.ts`, `karenda-canvas-sync`, migración `20260905100000` | Desplegado en producción; piloto real pendiente |
| RF-C-27 | Bandeja muestra categoría, código, rango temporal y color del ramo | `CanvasPage.test.tsx`, `CanvasPage` | Desplegado en producción; piloto real pendiente |
| RF-C-28 | Ventana histórica configurable por conexión entre 7 y 365 días, con cursor incremental reiniciado al cambiarla | `CanvasPage.test.tsx`, migración y función `set_lookback` | Automatizado + desplegado |
| RF-C-29 | Avisos sanitizados de recursos bloqueados visibles en el historial aunque la bandeja no tenga propuestas | `CanvasPage.test.tsx`, conteos de `karenda-canvas-sync` | Automatizado + desplegado |
| RF-C-30 | Sesión móvil renovable antes de consultar Canvas y mensaje diferenciado de sesión frente a red | `authService.test.ts`, cliente InsForge y build Android | Automatizado + build Android |
| RF-C-31 | Allowlist CORS de las funciones Canvas incluye el origen fijo `https://localhost` de Capacitor | `verify-android-canvas.mjs`, preflight HTTP de las tres funciones y despliegue | Automatizado + desplegado |
| CA-C-01 a CA-C-21 | Flujo Canvas desplegado, ventana histórica, avisos parciales, sesión Android y CORS para WebView | Suite local y CI, lint, typecheck, build web/Android, migraciones y RLS desplegadas, preflight y smoke público/anónimo; E2E autenticado y piloto real pendientes | Parcial |

## Integración MCP Multiharness

Spec rectora: specs/007-mcp-integration.md. La implementación de
`feature/007-mcp-server` se integró mediante PR #17 y se desplegó en producción
el 1 de octubre de 2026. El smoke de producción y el estado staging se registran
por separado; las verificaciones incompletas mantienen sus gates abiertos.

| Requisito | Implementación planificada | Verificación requerida | Estado |
| --- | --- | --- | --- |
| RF-MCP-01 | OAuth, PKCE, consentimiento web y grant vinculados a sesión InsForge | Metadata/challenge/CORS y consentimiento verificados en producción; Codex completó OAuth y verificó lecturas autenticadas de perfil, grupos, eventos y hábitos; escritura real pendiente de desplegar la corrección de grupos | Parcial |
| RF-MCP-02 a RF-MCP-04 | Validación de audiencia/grant/scope, token MCP opaco, cliente InsForge por usuario y filtros owner_id | Pruebas unitarias de PKCE/scopes/cifrado; RLS multiusuario e IDs cruzados pendientes | Parcial |
| RF-MCP-05 a RF-MCP-08 | Tools CRUD/status de eventos, confirmación de delete y rango/página acotados | Schemas registrados y ownership explícito; pruebas DB y concurrencia pendientes | Parcial |
| RF-MCP-09 a RF-MCP-10 | CRUD de asignaturas, grupos y notas con relaciones propias | Pruebas Deno locales cubren las columnas de creación/edición de grupos; integración con filas reales pendiente de desplegar la corrección | Parcial |
| RF-MCP-11 a RF-MCP-13 | CRUD de hábitos, registros, notas, versiones de frecuencia e historial estadístico; registros conservan el vínculo nullable de KOReader | functions/mcp/domain_test.ts, funciones compartidas de evaluación; lecturas con filas de staging y RLS pendientes | Parcial |
| RF-MCP-14 a RF-MCP-15 | Recurrencias, lifecycle, reglas y ocurrencias; se archiva, no se ofrece delete físico | Implementado localmente; pruebas de repetición e historial pendientes | Parcial |
| RF-MCP-16 a RF-MCP-17 | IA draft/save separadas y tools Canvas de lectura/sync/revisión | Implementado con confirmación; comportamiento de funciones upstream y cuentas piloto pendiente | Parcial |
| RF-MCP-18 | IDs y relaciones filtrados por propietario con cliente InsForge de usuario | Revisión estática; pruebas A/B pendientes | Parcial |
| RF-MCP-19 a RF-MCP-20 | Actualizaciones aceptan expectedUpdatedAt; las mutaciones exigen idempotencyKey y cachean respuesta por 30 días | Reintento, clave reutilizada con otra entrada y ejecución en curso cubiertos localmente; RPC aplicada a staging, E2E autenticado pendiente | Parcial |
| RF-MCP-21 a RF-MCP-23 | Refresh rotativo, revocación individual/global y pantallas de conexiones/consentimiento | Suite de lifecycle, teclado/lector y navegador pendientes | Parcial |
| RF-MCP-24 | Guía inicial en docs/mcp-clients.md, configuración local de Codex y servidor HTTP común | Codex OAuth, descubrimiento y lecturas autenticadas verificados; escritura de grupo corregida en la rama Git pero pendiente de integrar y desplegar; revocación y otros harnesses pendientes | Parcial |
| RF-MCP-25 a RF-MCP-26 | Errores sanitizados, límites de body/rango/página, validación Origin y rate limits por IP/grant/tool | HMAC de IP, buckets y RPC aplicados; metadata/challenge/CORS/DCR pasan smoke en producción y staging; revisión adversarial pendiente | Parcial |
| RF-MCP-27 | Contexto español, fecha local y zona indicada por el harness (por defecto America/Santiago) | Test de protocolo/scope pendiente | Parcial |
| RF-MCP-28 | Selección masiva explícita de scopes solicitados en la pantalla de consentimiento; autorización final separada | `McpConsentPage.test.tsx`, lint y build pasan; despliegue `aa3902df-7dde-481d-bd56-a12d39cfcf5b`; ambas rutas de consentimiento responden 200 y el bundle contiene las acciones de selección y retiro | Desplegado |
| CA-MCP-01 | SDK MCP 2.0.0 en Deno 2.9.6; rama limpia `karenda-mcp-release` creada desde el esquema actual; release integrada en `main` | 24 tests MCP locales, incluidas regresiones de grupos; metadata 200, challenge 401, CORS allow/deny y DCR 201 en producción; OAuth y lecturas autenticadas verificadas; escritura real pendiente de desplegar la corrección | Parcial |
| CA-MCP-02 | Configuración global y local de Codex hacia producción; guía de setup para los tres harnesses | Codex reconectó OAuth y las lecturas autenticadas respondieron; la escritura de grupo reveló una proyección inválida en producción. La corrección y el smoke de escritura aún están pendientes | Parcial |
| CA-MCP-03 | Inventario parcial de familias del dominio y exclusiones de conexión Canvas | Falta auditar cada acción visible de las specs 001-006 | Parcial |
| CA-MCP-04 a CA-MCP-05 | Migración OAuth aplicada y cobertura unitaria local | Usuarios A/B, emisión/rotación/revocación reales y RLS pendientes | Parcial |
| CA-MCP-06 a CA-MCP-08 | Schemas cerrados, separaciones draft/save, idempotencia durable, rate limits y errores genéricos | 24 tests MCP; bundle, RPC y función desplegados en staging y producción; auditoría de logs y revisión adversarial pendientes | Parcial |
| CA-MCP-09 a CA-MCP-11 | 179 pruebas web, 24 pruebas MCP, lint, typecheck y build; UI de consentimiento/revocación desplegada en staging y producción | Accesibilidad auditada, tres harnesses y rollback probado pendientes | Parcial |
| CA-MCP-12 | Selección total/parcial de scopes solicitados y autorización explícita separada | Prueba de interacción, lint y build pasan; deployment `aa3902df-7dde-481d-bd56-a12d39cfcf5b` en producción; `karenda.insforge.site/mcp/consent` y dominio InsForge responden 200 con ambas acciones en el bundle | Desplegado |

Seguridad de ramas/datos: el trabajo se realizó en el worktree
`C:\\Users\\juani\\Desktop\\Programacion\\karenda-wt-mcp-plan` sobre
`feature/007-mcp-server`; la carpeta principal siguió en
`fix/karenda-koreader-markdown-rendering` y conservó su WIP. InsForge conserva
la rama antigua `karenda-mcp` (`7663ead2-52b2-43b3-852d-684f378d7790`), de tipo
`schema-only`, con cero filas de dominio y el primer despliegue. Su dry-run
contra producción detectó conflicto en
`system.migrations`; no se fusionó. La rama nueva `karenda-mcp-release`
(`0ffcef32-51b3-4d71-99d2-e4adc54c51b9`) parte del esquema actual de producción
y está asociada a `feature/007-mcp-server`. Las migraciones
`20261001000000_karenda-mcp-oauth.sql` y
`20261001001000_karenda-mcp-safety-controls.sql` están aplicadas allí; la
función `karenda-mcp` pasa el smoke anónimo, el preflight CORS allow/deny y el
registro DCR. El preview web con deployment
`756137ec-93ec-4e56-af1f-163636b306f6` responde 200 en `/` y `/mcp/consent`.
El E2E se detuvo al recibir 401 al crear una cuenta sintética; no se crearon
cuentas. La feature se integró en `main` mediante PR #17 (`9eab71bf`); las
migraciones `20261001000000_karenda-mcp-oauth.sql` y
`20261001001000_karenda-mcp-safety-controls.sql` se aplicaron también al
proyecto principal. La función de producción
`https://5zz5dxgt.function2.insforge.app/karenda-mcp/mcp` pasa metadata OAuth y
recurso 200, challenge 401, CORS permitido 204/origen externo 403 y DCR 201.
La web de consentimiento se publicó en el deployment
`f54c0480-451e-4ba2-9351-f8e302b0896c`; `/` y `/mcp/consent` responden 200.
Codex completó consentimiento y callback. Un refresh posterior devolvió
`invalid_grant` porque venció la sesión; se reautorizó con `codex mcp login`
y una sesión nueva descubrió el catálogo. Las lecturas autenticadas de perfil,
grupos, eventos y hábitos respondieron. La creación del grupo personal falló
porque el MCP solicitó `code` y `abbreviation`, columnas inexistentes en esa
tabla; no se crearon filas. La corrección tiene pruebas locales y su despliegue
en producción está pendiente. La rama antigua `karenda-mcp` se exportó fuera
del repositorio antes de considerar su reutilización: dump completo de base de
datos y código de las 12 funciones. Ocho funciones coinciden con producción;
el MCP, snapshot y gestión de tokens difieren, y `karenda-koreader-event-status`
solo aparece allí. Por esas diferencias no se reseteó ni borró la rama. La rama
`karenda-mcp-release` y su worktree asociado permanecen intactos. No se requiere
una rama InsForge nueva para este cambio de lógica cubierto por tests. Las
pruebas RLS A/B, otros harnesses, revisión adversarial y rollback siguen
pendientes. El esquema padre previo se exportó fuera del
repositorio a
`C:\\Users\\juani\\Desktop\\Programacion\\karenda-mcp-backups-20260923\\karenda-parent-schema.sql`
(SHA-256 `28040BD02CDDA3090F2A66C9120D8A19AB319DD7C593A0D89CE14651C0739B7B`).
Se conservaron sin staging tres migraciones untracked ajenas a esta rama.

## Sincronización Con El Calendario Android

La especificación `specs/008-phone-calendar-sync.md` define una copia local de
solo lectura mediante Android Calendar Provider. No requiere migración ni
función InsForge. Las tareas de esta fase se renumeraron como 182–187 para no
colisionar con la fase MCP ya integrada en `tasks.md`.

| Requisito | Implementación | Verificación | Estado |
| --- | --- | --- | --- |
| RF-PCS-01, RF-PCS-08 | Plugin Capacitor, aviso en Calendario solo dentro de Android y permiso solicitado tras acción explícita | Tests del panel y de `PhoneCalendarStrip`; lint y build Android de una versión anterior; permiso físico pendiente | Automatizado |
| RF-PCS-02 | Calendarios por categoría y títulos con etiqueta | Mapper, JUnit y APK instalado; visualización POCO pendiente | Automatizado + build |
| RF-PCS-03 a RF-PCS-05 | Lectura paginada, upsert, deduplicación y limpieza de copias administradas | Vitest y JUnit; proveedor Android no probado porque la sesión quedó en «Iniciando sesión…» | Automatizado; físico pendiente |
| RF-PCS-06 a RF-PCS-07 | Sincronización manual, tras cambios, al reanudar y cada quince minutos en primer plano | Tests de panel, servicio y store | Automatizado |
| RF-PCS-09 a RF-PCS-10 | Explicación de límites en español | Tests del panel | Automatizado |
| CA-PCS-01 a CA-PCS-10 | Contrato completo de la integración | Lint, typecheck, 60 archivos/223 pruebas Vitest en la rama combinada, JUnit y build Android | Automatizado + build; POCO/Watch Fit 5 Pro pendientes |

En el POCO F6, `adb install -r` se completó el 2 de octubre de 2026 y la
interfaz llegó al formulario de inicio de sesión, que quedó en carga. No se
concedieron `READ_CALENDAR` ni `WRITE_CALENDAR`; no se escribieron eventos ni
calendarios.
