import type { Page, Route } from '@playwright/test'
import { matchesOrFilter } from '../../../src/test/postgrestFilter.ts'

/**
 * In-memory stand-in for Supabase, so signed-in screens can be exercised without
 * a real account. Every request to the hosted project is intercepted.
 */
type Row = Record<string, unknown>

export const MOCK_CONSENT_REQUEST_ID = '11111111-1111-4111-8111-111111111111'
export const MOCK_NOW = new Date('2026-11-18T10:20:00-03:00')
const OWNER = '11111111-1111-4111-8111-111111111111'
const CREATED = '2026-08-30T12:00:00+00:00'

const id = (group: number, index: number) =>
  `${String(group).padStart(8, '0')}-0000-4000-8000-${String(index).padStart(12, '0')}`
const base = (rowId: string): Row => ({
  id: rowId,
  owner_id: OWNER,
  created_at: CREATED,
  updated_at: CREATED,
})

const CALCULUS = id(1, 1)
const DATABASES = id(1, 2)
const PHYSICS = id(1, 3)
const WORKSHOP = id(1, 4)
const SPORT = id(2, 1)
const FAMILY = id(2, 2)

let eventIndex = 0
function event(
  title: string,
  start: string,
  end: string | null,
  relation: { subject?: string; group?: string } = {},
  extra: Row = {},
): Row {
  eventIndex += 1
  return {
    ...base(id(3, eventIndex)),
    kind: relation.subject ? 'academic' : 'personal',
    title,
    subject_id: relation.subject ?? null,
    personal_group_id: relation.group ?? null,
    start_at: start,
    end_at: end,
    is_all_day: !start.includes('T'),
    status: 'pending',
    location: null,
    description: null,
    late_submission_days: null,
    late_submission_penalty_description: null,
    academic_activity_type: null,
    ...extra,
  }
}

const daily = { unit: 'day', interval: 1, weekdays: [], dayOfMonth: null, anchorDate: null }
const weekly = (weekdays: number[]) => ({ ...daily, unit: 'week', weekdays })

function habit(index: number, name: string, color: string, extra: Row = {}): Row {
  return {
    ...base(id(4, index)),
    name,
    description: null,
    color,
    subject_id: null,
    personal_group_id: null,
    tracking_type: 'boolean',
    unit: null,
    goal_value: 1,
    evaluation_mode: 'scheduled_occurrence',
    quota_period: null,
    miss_policy: 'mark_missed',
    schedule: daily,
    start_date: '2026-10-01',
    end_date: null,
    lifecycle_status: 'active',
    stats_enabled: true,
    note_policy: 'both',
    calendar_enabled: false,
    calendar_schedule: null,
    ...extra,
  }
}

export function createSampleTables(): Record<string, Row[]> {
  eventIndex = 0
  const habits = [
    habit(1, 'Leer 20 páginas', '#5B6CC4', { tracking_type: 'count', unit: 'páginas', goal_value: 20 }),
    habit(2, 'Repasar apuntes', '#2F8F7A', { schedule: weekly([1, 2, 3, 4, 5]) }),
    habit(3, 'Entrenar', '#C96A3B', {
      personal_group_id: SPORT,
      schedule: weekly([1, 3, 5]),
      calendar_enabled: true,
      calendar_schedule: { mode: 'rule', weekdays: [], dates: [] },
    }),
  ]
  const logs: Row[] = []
  for (let day = 1; day <= 17; day += 1) {
    const localDate = `2026-11-${String(day).padStart(2, '0')}`
    if (day % 6 !== 0) {
      logs.push({
        ...base(id(5, logs.length + 1)),
        habit_id: habits[0]!.id,
        local_date: localDate,
        value: day % 5 === 0 ? 12 : 20,
        status: day % 5 === 0 ? 'partial' : 'completed',
        source: 'manual',
        external_id: null,
        koreader_link_id: null,
      })
    }
    if (day % 4 !== 0) {
      logs.push({
        ...base(id(5, logs.length + 1)),
        habit_id: habits[1]!.id,
        local_date: localDate,
        value: 1,
        status: 'completed',
        source: 'manual',
        external_id: null,
        koreader_link_id: null,
      })
    }
  }

  return {
    subjects: [
      { ...base(CALCULUS), name: 'Cálculo II', code: 'MAT1620', abbreviation: 'CALC', color: '#4F6BD8' },
      { ...base(DATABASES), name: 'Bases de datos', code: 'IIC2413', abbreviation: 'BD', color: '#2F8F7A' },
      { ...base(PHYSICS), name: 'Dinámica', code: 'FIS1513', abbreviation: 'DIN', color: '#C2553D' },
      { ...base(WORKSHOP), name: 'Taller de proyecto integrador', code: 'IIC2154', abbreviation: 'TALLER', color: '#8A5AC2' },
    ],
    personal_groups: [
      { ...base(SPORT), name: 'Deporte', color: '#C96A3B' },
      { ...base(FAMILY), name: 'Familia', color: '#B5487B' },
    ],
    events: [
      event('Control 4 de integrales', '2026-11-03T13:30:00+00:00', '2026-11-03T14:50:00+00:00', { subject: CALCULUS }, { status: 'completed' }),
      event('Tarea 2: modelo relacional', '2026-11-09', '2026-11-13', { subject: DATABASES }, { status: 'completed' }),
      event('Informe de laboratorio 3', '2026-11-16', null, { subject: PHYSICS }, { academic_activity_type: 'submission' }),
      event('Tarea 3: consultas e índices', '2026-11-12', '2026-11-20', { subject: DATABASES }, {
        description: 'Entregar el informe en PDF y el script SQL.\n\nhttps://example.com/enunciado',
        late_submission_days: 2,
        late_submission_penalty_description: '1 punto por día',
        academic_activity_type: 'assignment',
      }),
      event('Clase de repaso', '2026-11-18T14:00:00+00:00', '2026-11-18T15:20:00+00:00', { subject: CALCULUS }, { location: 'Sala B14' }),
      event('Reunión del equipo de proyecto', '2026-11-18T19:00:00+00:00', '2026-11-18T20:00:00+00:00', { subject: WORKSHOP }, { location: 'Biblioteca, sala 3' }),
      event('Partido de básquetbol', '2026-11-18T23:00:00+00:00', '2026-11-19T00:30:00+00:00', { group: SPORT }, { location: 'Gimnasio municipal' }),
      event('Interrogación 2', '2026-11-20T20:30:00+00:00', '2026-11-20T22:30:00+00:00', { subject: CALCULUS }, { academic_activity_type: 'test', location: 'Auditorio 1' }),
      event('Cumpleaños de la abuela', '2026-11-21', null, { group: FAMILY }),
      event('Presentación de avance', '2026-11-24T17:00:00+00:00', '2026-11-24T18:00:00+00:00', { subject: WORKSHOP }),
      event('Hora al dentista', '2026-11-26T12:00:00+00:00', '2026-11-26T12:45:00+00:00'),
      event('Entrega final del informe', '2026-11-27', null, { subject: WORKSHOP }),
      event('Examen de Dinámica', '2026-12-02T16:30:00+00:00', '2026-12-02T18:30:00+00:00', { subject: PHYSICS }, { academic_activity_type: 'exam' }),
    ],
    notes: [
      { ...base(id(6, 1)), target_type: 'subject', target_id: CALCULUS, title: 'Integrales impropias', content_markdown: '## Convergencia\n\nUna integral impropia converge si el límite existe:\n\n$$\\int_1^\\infty \\frac{1}{x^p}\\,dx$$\n\n- Converge si $p > 1$\n- Diverge si $p \\le 1$\n', updated_at: '2026-11-17T20:00:00+00:00' },
      { ...base(id(6, 2)), target_type: 'subject', target_id: DATABASES, title: 'Índices B+ y planes de consulta', content_markdown: '# Índices\n\nUn índice **B+** mantiene las claves ordenadas.\n\n```sql\nEXPLAIN SELECT * FROM curso;\n```\n', updated_at: '2026-11-15T20:00:00+00:00' },
      { ...base(id(6, 3)), target_type: 'personal_group', target_id: SPORT, title: 'Rutina de piernas', content_markdown: '1. Sentadillas\n2. Estocadas\n', updated_at: '2026-11-10T20:00:00+00:00' },
    ],
    habits,
    habit_schedule_versions: habits.map((row, index) => ({
      ...base(id(7, index + 1)),
      habit_id: row.id,
      schedule: row.schedule,
      evaluation_mode: row.evaluation_mode,
      goal_value: row.goal_value,
      quota_period: row.quota_period,
      miss_policy: row.miss_policy,
      effective_from: row.start_date,
      effective_to: null,
    })),
    habit_logs: logs,
    habit_notes: [
      { ...base(id(8, 1)), habit_id: habits[0]!.id, entry_date: '2026-11-17', title: 'Capítulo 7', content_markdown: 'Terminé el capítulo sobre concurrencia.' },
    ],
    recurring_tasks: [
      {
        ...base(id(9, 1)),
        title: 'Pagar el arriendo',
        description: null,
        color: '#8A6D3B',
        subject_id: null,
        personal_group_id: null,
        schedule: { ...daily, unit: 'month', dayOfMonth: 5 },
        start_date: '2026-09-05',
        end_date: null,
        next_due_date: '2026-12-05',
        due_time: null,
        duration_minutes: null,
        status: 'active',
        calendar_enabled: true,
      },
      {
        ...base(id(9, 2)),
        title: 'Respaldar el computador',
        description: 'Disco externo del escritorio.',
        color: '#4A7FA5',
        subject_id: null,
        personal_group_id: null,
        schedule: weekly([3]),
        start_date: '2026-10-07',
        end_date: null,
        next_due_date: '2026-11-18',
        due_time: '20:00:00',
        duration_minutes: 30,
        status: 'active',
        calendar_enabled: true,
      },
    ],
    recurring_task_occurrences: [],
    recurring_task_schedule_versions: [
      { ...base(id(10, 1)), recurring_task_id: id(9, 1), schedule: { ...daily, unit: 'month', dayOfMonth: 5 }, effective_from: '2026-09-05', effective_to: null },
      { ...base(id(10, 2)), recurring_task_id: id(9, 2), schedule: weekly([3]), effective_from: '2026-10-07', effective_to: null },
    ],
    canvas_course_links: [],
    canvas_review_items: [],
    canvas_sync_runs: [],
    canvas_item_links: [],
  }
}

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'or', 'columns', 'on_conflict'])

function matches(row: Row, params: URLSearchParams): boolean {
  const alternatives = params.get('or')
  if (alternatives && !matchesOrFilter(row, alternatives)) return false

  for (const [column, filter] of params) {
    if (RESERVED.has(column)) continue
    const separator = filter.indexOf('.')
    const operator = filter.slice(0, separator)
    const expected = filter.slice(separator + 1)
    const value = row[column] === null || row[column] === undefined ? '' : String(row[column])
    if (operator === 'eq' && value !== expected) return false
    if (operator === 'gte' && value < expected) return false
    if (operator === 'lte' && value > expected) return false
    if (operator === 'in' && !expected.slice(1, -1).split(',').map((item) => item.replace(/^"|"$/g, '')).includes(value)) return false
  }
  return true
}

function sort(rows: Row[], order: string | null): Row[] {
  if (!order) return rows
  const [column, direction] = order.split(',')[0]!.split('.')
  const factor = direction === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => factor * String(a[column!]).localeCompare(String(b[column!])))
}

export interface MockBackendOptions {
  empty?: boolean
  signedIn?: boolean
}

export async function mockBackend(page: Page, options: MockBackendOptions = {}) {
  const tables = createSampleTables()
  if (options.empty) for (const name of Object.keys(tables)) tables[name] = []
  const expiresAt = Math.floor(MOCK_NOW.getTime() / 1000) + 3600
  const user = {
    id: OWNER,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'estudiante@example.com',
    email_confirmed_at: CREATED,
    app_metadata: {},
    user_metadata: {},
    created_at: CREATED,
  }
  const token = [{ alg: 'none' }, { sub: OWNER, exp: expiresAt }, 'x']
    .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
    .join('.')
  const session = {
    access_token: token,
    refresh_token: 'mock-refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user,
  }
  let nextId = 1

  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({
      status,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' },
      body: body === undefined ? '' : JSON.stringify(body),
    })

  await page.clock.setFixedTime(MOCK_NOW)
  if (options.signedIn !== false) {
    await page.addInitScript((value) => {
      window.localStorage.setItem('karenda.auth.session', value)
    }, JSON.stringify(session))
  }

  await page.route(/https:\/\/[^/]+\.supabase\.co\/.*/, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()

    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': '*',
          'Access-Control-Allow-Methods': '*',
        },
      })
    }
    if (url.pathname.endsWith('/auth/v1/user')) return json(route, user)
    if (url.pathname.endsWith('/auth/v1/token')) return json(route, session)
    if (url.pathname.endsWith('/auth/v1/logout')) return route.fulfill({ status: 204 })
    if (url.pathname.endsWith('/karenda-canvas-connection')) {
      return json(route, { connection: null })
    }
    if (url.pathname.endsWith('/karenda-koreader-device-tokens')) {
      return json(route, {
        tokens: options.empty ? [] : [
          { id: id(11, 1), label: 'Kindle Paperwhite', scopes: ['read:snapshot', 'write:habit_logs'], created_at: CREATED, updated_at: CREATED, last_used_at: '2026-11-17T22:10:00+00:00', revoked_at: null, expires_at: null },
          { id: id(11, 2), label: 'Kindle antiguo', scopes: ['read:snapshot'], created_at: CREATED, updated_at: CREATED, last_used_at: null, revoked_at: '2026-10-01T00:00:00+00:00', expires_at: null },
        ],
      })
    }
    if (url.pathname.endsWith('/karenda-mcp/oauth/consent')) {
      return json(route, {
        client_name: 'Claude',
        expires_at: '2026-11-18T20:00:00+00:00',
        redirect_host: 'claude.ai',
        request_id: MOCK_CONSENT_REQUEST_ID,
        requested_scopes: [
          'profile:read', 'events:read', 'events:write', 'events:delete', 'notes:read',
          'notes:write', 'habits:read', 'habits:write', 'recurring:read', 'catalogs:read',
        ],
      })
    }
    if (url.pathname.includes('/karenda-mcp/oauth/grants')) {
      return json(route, {
        grants: options.empty ? [] : [
          { id: id(12, 1), clientName: 'Claude', scopes: ['events:read', 'events:write', 'notes:read'], grantedAt: '2026-11-10T12:00:00+00:00', lastUsedAt: '2026-11-18T09:00:00+00:00' },
        ],
      })
    }

    const table = url.pathname.match(/\/rest\/v1\/(\w+)$/)?.[1]
    if (!table || !(table in tables)) return json(route, { message: 'not mocked' }, 404)
    const wantsObject = (request.headers()['accept'] ?? '').includes('vnd.pgrst.object')
    const rows = tables[table]!
    const respond = (result: Row[], status = 200) => {
      if (!wantsObject) return json(route, result, status)
      return result.length === 1
        ? json(route, result[0], status)
        : json(route, { code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows' }, 406)
    }

    if (method === 'GET') {
      return respond(sort(rows.filter((row) => matches(row, url.searchParams)), url.searchParams.get('order')))
    }
    if (method === 'POST') {
      const payload = request.postDataJSON() as Row | Row[]
      const inserted = (Array.isArray(payload) ? payload : [payload]).map((row) => {
        const created = { ...base(id(99, nextId)), ...row }
        nextId += 1
        return created
      })
      rows.push(...inserted)
      return respond(inserted, 201)
    }
    if (method === 'PATCH') {
      const changes = request.postDataJSON() as Row
      const updated = rows.filter((row) => matches(row, url.searchParams))
      for (const row of updated) Object.assign(row, changes, { updated_at: MOCK_NOW.toISOString() })
      return respond(updated)
    }
    if (method === 'DELETE') {
      tables[table] = rows.filter((row) => !matches(row, url.searchParams))
      return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    return json(route, { message: 'not mocked' }, 405)
  })

  return { tables }
}
