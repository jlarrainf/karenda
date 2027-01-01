export interface McpScopeDefinition {
  /** Short form, used after the name of its area. */
  action: string
  area: string
  description: string
  elevated?: boolean
  label: string
  scope: string
}

export const MCP_SCOPES: McpScopeDefinition[] = [
  {
    action: 'idioma, zona horaria y hora',
    area: 'Cuenta',
    description: 'Idioma, zona horaria y hora actual para interpretar fechas.',
    label: 'Contexto de cuenta',
    scope: 'profile:read',
  },
  {
    action: 'leer',
    area: 'Eventos',
    description: 'Consultar el calendario y los detalles de sus eventos.',
    label: 'Leer eventos',
    scope: 'events:read',
  },
  {
    action: 'crear y editar',
    area: 'Eventos',
    description:
      'Crear eventos, cambiar sus datos y marcarlos como completados o pendientes.',
    elevated: true,
    label: 'Crear y editar eventos',
    scope: 'events:write',
  },
  {
    action: 'eliminar',
    area: 'Eventos',
    description: 'Borrar eventos permanentemente del calendario.',
    elevated: true,
    label: 'Eliminar eventos',
    scope: 'events:delete',
  },
  {
    action: 'leer',
    area: 'Notas',
    description: 'Consultar el contenido de las notas vinculadas a asignaturas y grupos.',
    label: 'Leer notas',
    scope: 'notes:read',
  },
  {
    action: 'crear y editar',
    area: 'Notas',
    description: 'Crear notas y modificar su título, contenido o relación.',
    elevated: true,
    label: 'Crear y editar notas',
    scope: 'notes:write',
  },
  {
    action: 'eliminar',
    area: 'Notas',
    description: 'Borrar notas permanentemente.',
    elevated: true,
    label: 'Eliminar notas',
    scope: 'notes:delete',
  },
  {
    action: 'leer',
    area: 'Hábitos',
    description: 'Consultar hábitos, progreso, historial y notas.',
    label: 'Leer hábitos',
    scope: 'habits:read',
  },
  {
    action: 'crear, editar y registrar',
    area: 'Hábitos',
    description:
      'Crear, editar, pausar, reanudar y archivar hábitos; registrar progreso y notas.',
    elevated: true,
    label: 'Modificar hábitos',
    scope: 'habits:write',
  },
  {
    action: 'eliminar registros y notas',
    area: 'Hábitos',
    description: 'Borrar registros manuales o notas de hábitos.',
    elevated: true,
    label: 'Eliminar registros y notas',
    scope: 'habits:delete',
  },
  {
    action: 'leer',
    area: 'Tareas recurrentes',
    description: 'Consultar tareas, próximas ocurrencias e historial.',
    label: 'Leer tareas recurrentes',
    scope: 'recurring:read',
  },
  {
    action: 'crear, editar y completar',
    area: 'Tareas recurrentes',
    description: 'Crear y editar tareas, cambiar su estado y reprogramar ocurrencias.',
    elevated: true,
    label: 'Modificar tareas recurrentes',
    scope: 'recurring:write',
  },
  {
    action: 'leer',
    area: 'Asignaturas y grupos',
    description: 'Consultar asignaturas y grupos personales.',
    label: 'Leer asignaturas y grupos',
    scope: 'catalogs:read',
  },
  {
    action: 'crear y editar',
    area: 'Asignaturas y grupos',
    description: 'Crear y editar asignaturas y grupos personales.',
    elevated: true,
    label: 'Modificar asignaturas y grupos',
    scope: 'catalogs:write',
  },
  {
    action: 'eliminar',
    area: 'Asignaturas y grupos',
    description: 'Borrar elementos que no tengan datos asociados.',
    elevated: true,
    label: 'Eliminar asignaturas y grupos',
    scope: 'catalogs:delete',
  },
  {
    action: 'leer estado',
    area: 'Canvas',
    description: 'Consultar estado de conexión, sincronizaciones y propuestas.',
    label: 'Leer estado de Canvas',
    scope: 'canvas:read',
  },
  {
    action: 'sincronizar',
    area: 'Canvas',
    description: 'Iniciar sincronización y guardar resultados en Karenda.',
    elevated: true,
    label: 'Solicitar sincronización de Canvas',
    scope: 'canvas:sync',
  },
  {
    action: 'revisar propuestas',
    area: 'Canvas',
    description: 'Aplicar, vincular o ignorar propuestas dentro de Karenda.',
    elevated: true,
    label: 'Revisar propuestas de Canvas',
    scope: 'canvas:review',
  },
  {
    action: 'preparar borradores',
    area: 'Inteligencia artificial',
    description: 'Preparar sugerencias para que decidas si las guardas.',
    elevated: true,
    label: 'Solicitar borradores con IA',
    scope: 'ai:draft',
  },
]

export interface McpScopeGroup {
  area: string
  scopes: McpScopeDefinition[]
}

/** Known scopes grouped by area, in the order the app presents them. */
export function groupMcpScopes(scopes: string[]): McpScopeGroup[] {
  return MCP_SCOPES.filter((definition) => scopes.includes(definition.scope)).reduce<
    McpScopeGroup[]
  >((groups, definition) => {
    const group = groups.find((item) => item.area === definition.area)
    if (group) group.scopes.push(definition)
    else groups.push({ area: definition.area, scopes: [definition] })
    return groups
  }, [])
}
