# Karenda Web

## Objetivo

Karenda Web es una aplicación para gestionar un calendario académico
(controles, pruebas y entregas universitarias) junto con eventos personales.

La visión futura incluye un plugin para KOReader en un Kindle con jailbreak.
El plugin creará una página en el home de SimpleUI para mostrar el calendario,
por lo que los datos y contratos de la aplicación deben facilitar esa
integración posterior.

## Stack Y Responsabilidades

- Frontend: framework web moderno, definido durante la fase de especificación.
- Backend centralizado objetivo: Supabase administra exclusivamente la base de
  datos, autenticación, lógica de backend y almacenamiento necesario.
- Cloudflare Pages Free sirve la SPA estática. No se añade backend propio ni
  dependencia de Jilfern. Producción sigue en InsForge hasta un corte aprobado.
- La aplicación web no debe introducir un backend, una base de datos local de
  producción ni un sistema de autenticación alternativo.

## Regla De Idioma

- Todo el código debe estar escrito en inglés: variables, funciones, lógica y
  comentarios.
- Todo lo visible para el usuario debe estar estrictamente en español: UI,
  mensajes y logs.

## Regla Para Agentes

Antes de iniciar cualquier tarea, el agente debe leer este archivo,
`docs/constitution.md` y `docs/git-workflow.md`. Si hay otra sesión o agente
trabajando en el mismo proyecto, también debe leer
`docs/agent-collaboration.md`. Después debe identificar la spec, los criterios
de aceptación, las tareas y la verificación relacionados.
Toda decisión y cambio debe respetar estos documentos.

## Flujo Spec-Anchored

- No implementar comportamiento que no esté definido en la spec correspondiente.
- Si cambia el comportamiento, el modelo, un contrato o la interfaz, actualizar
  la spec y la trazabilidad en el mismo cambio.
- Antes de modificar UI, actualizar primero `docs/ui-design.md` con las
  decisiones de UI/UX requeridas por la constitución.
- Cada requisito verificable debe tener tests apropiados y toda tarea terminada
  debe dejar evidencia de la verificación ejecutada.
- No marcar tareas como completadas solo porque se haya escrito código.

## Trabajo Con Ramas

`docs/git-workflow.md` es el procedimiento obligatorio para trabajar con Git y
GitHub. En cada tarea el agente debe:

- Inspeccionar antes de editar `git status --short --branch`, la rama actual,
  las ramas relacionadas, los remotos y la relación con `origin/main`.
- Reutilizar una rama existente cuando su propósito y alcance coincidan; no
  crear una rama nueva por rutina.
- Preservar cambios locales ajenos y nunca usar `reset --hard`, `clean`,
  `checkout --` ni `push --force` para ocultar o reemplazar trabajo.
- Mantener `main` estable: el trabajo normal ocurre en ramas de tarea y llega a
  `main` mediante un Pull Request con verificaciones exitosas.
- En una carpeta compartida, solo un agente puede escribir, cambiar de rama,
  preparar commits o mutar el contexto de InsForge; para dos agentes escritores
  se deben usar worktrees separados.
- Los worktrees aíslan archivos, pero no sincronizan ramas: cada tarea debe
  registrar base, destino, dependencias y estado, y actualizarse desde el
  destino integrado antes de combinarla. Sigue los criterios de convergencia y
  verificación de `docs/git-workflow.md` y `docs/agent-collaboration.md`.
- Una tarea solo se declara integrada cuando el cambio revisado está confirmado
  en su rama, incorporado al destino previsto y verificado sobre el resultado
  combinado. Un cambio local sin commit no se incluye ni se considera integrado.
- Cada cambio de backend debe registrar la relación entre la rama Git y la
  rama InsForge. No crear ramas InsForge por sesión ni superar su cuota;
  reutilizar una rama coincidente o cerrar una rama ya auditada con respaldo.
- Antes de cada commit o push revisar el diff real, buscar secretos, ejecutar
  las verificaciones pertinentes y confirmar el upstream. Después de publicar,
  comprobar que el remoto contiene el commit esperado.
- No resolver conflictos eligiendo automáticamente un lado completo. Revisar
  cada conflicto contra la spec, la constitución y los tests; detenerse si la
  intención no puede determinarse con seguridad.

No duplicar estas instrucciones en otro archivo raíz: `AGENTS.md` es el archivo
canónico de instrucciones del proyecto.

## Infraestructura Objetivo

- Supabase es la autoridad para Auth, PostgreSQL, RLS, funciones server-side
  y Storage de producción. Antes de usar su API, aplicar la skill `supabase`
  y verificar la documentación vigente.
- Cloudflare Pages Free sirve la SPA estática; no duplica lógica ni
  persistencia de backend.
- Credenciales de Supabase se guardan en el gestor de secretos o en archivos
  locales ignorados. `service_role`, tokens OAuth y secretos de IA nunca
  entran al bundle web o Android.
- InsForge es el origen durante la migración. No alterar, eliminar ni
  desconectar el proyecto fuente sin aprobación explícita posterior.

## Respaldo Del Sistema Fuente

El proyecto InsForge es solo el origen durante esta migración. La credencial
administrativa se obtiene del gestor de secretos o del propietario y nunca se
escribe en archivos versionados, logs o conversaciones. Las operaciones de
lectura/exportación deben usar el flujo oficial de InsForge; no cambiar ramas,
configuración, secretos ni datos del proyecto origen antes de tener un respaldo
privado verificado.
