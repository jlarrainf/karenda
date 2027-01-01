type Row = Record<string, unknown>

function matchesCondition(row: Row, condition: string): boolean {
  const [, column = '', operator, expected = ''] =
    /^(\w+)\.(\w+)\.(.+)$/.exec(condition) ?? []
  const actual = row[column]

  // As in SQL, comparing with a null is never true.
  if (actual === null || actual === undefined) return false
  if (operator === 'eq') return String(actual) === expected

  const difference = Date.parse(String(actual)) - Date.parse(expected)
  if (operator === 'gte') return difference >= 0
  if (operator === 'gt') return difference > 0
  if (operator === 'lt') return difference < 0
  throw new Error(`Unsupported filter: ${condition}`)
}

/**
 * Applies the value of a PostgREST `or` filter to a row, so tests can check
 * which rows a query returns. Supports dates, `eq` and one level of `and(...)`.
 */
export function matchesOrFilter(row: Row, filter: string): boolean {
  const alternatives = filter.replace(/^\((.*)\)$/, '$1').match(/[^,(]+(?:\([^()]*\))?/g)

  return (alternatives ?? []).some((alternative) => {
    const group = /^and\((.*)\)$/.exec(alternative)?.[1]
    return (group?.split(',') ?? [alternative]).every((condition) =>
      matchesCondition(row, condition),
    )
  })
}
