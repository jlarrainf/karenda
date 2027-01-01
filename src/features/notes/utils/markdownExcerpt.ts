const EXCERPT_LENGTH = 140
const HEADING_PATTERN = /^\s{0,3}#{1,6}\s.*$/gm
const MATH_SYMBOLS: Record<string, string> = {
  cdot: '·',
  geq: '≥',
  ge: '≥',
  infty: '∞',
  leq: '≤',
  le: '≤',
  neq: '≠',
  ne: '≠',
  times: '×',
}

function toPlainText(content: string): string {
  return content
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/\$\$[\s\S]*?(\$\$|$)/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/^\s*[|:-][|:\s-]*$/gm, ' ')
    .replace(/\\([a-zA-Z]+)/g, (_match, name: string) => MATH_SYMBOLS[name] ?? '')
    .replace(/[*_`~|$\\{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Plain first words of a note, without the Markdown syntax around them.
 * Headings are left out unless the note has nothing else.
 */
export function getMarkdownExcerpt(content: string): string {
  const text = toPlainText(content.replace(HEADING_PATTERN, '')) || toPlainText(content)

  return text.length > EXCERPT_LENGTH
    ? `${text.slice(0, EXCERPT_LENGTH).trimEnd()}…`
    : text
}
