import { describe, expect, it } from 'vitest'
import { getMarkdownExcerpt } from './markdownExcerpt.ts'

describe('getMarkdownExcerpt', () => {
  it('keeps the readable text and drops the Markdown syntax', () => {
    expect(
      getMarkdownExcerpt(
        '# Índices\n\nUn índice **B+** mantiene [claves](https://example.com) ordenadas.\n\n```sql\nSELECT 1;\n```\n',
      ),
    ).toBe('Un índice B+ mantiene claves ordenadas.')
    expect(getMarkdownExcerpt('## Solo un título')).toBe('Solo un título')
  })

  it('drops formulas and markup, and limits the length', () => {
    expect(getMarkdownExcerpt('$$\\int x$$\n\n- Converge si $p \\ge 1$')).toBe(
      'Converge si p ≥ 1',
    )
    expect(getMarkdownExcerpt('<b>Hola</b>')).toBe('Hola')
    expect(getMarkdownExcerpt('palabra '.repeat(40)).endsWith('…')).toBe(true)
  })
})
