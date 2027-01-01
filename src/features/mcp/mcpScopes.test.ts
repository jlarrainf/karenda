import { describe, expect, it } from 'vitest'
import { groupMcpScopes } from './mcpScopes.ts'

describe('groupMcpScopes', () => {
  it('groups known permissions by area and ignores unknown ones', () => {
    const groups = groupMcpScopes([
      'notes:read',
      'events:write',
      'events:read',
      'unknown:scope',
    ])

    expect(
      groups.map(({ area, scopes }) => [area, scopes.map(({ scope }) => scope)]),
    ).toEqual([
      ['Eventos', ['events:read', 'events:write']],
      ['Notas', ['notes:read']],
    ])
  })
})
