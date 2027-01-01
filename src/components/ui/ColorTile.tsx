import { getReadableTextColor } from '../../lib/color/color.ts'

interface ColorTileProps {
  className?: string
  color: string
  text?: string
}

/** The rounded square that identifies a subject or personal group. */
export function ColorTile({ className = 'h-10 min-w-10', color, text }: ColorTileProps) {
  const isLongText = (text?.length ?? 0) > 4

  return (
    <span
      aria-hidden="true"
      className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-tile font-semibold tracking-tight ${isLongText ? 'px-0.5 text-[0.625rem]' : 'px-1.5 text-xs'} ${className}`}
      style={{ backgroundColor: color, color: getReadableTextColor(color) }}
    >
      {text?.slice(0, 6)}
    </span>
  )
}

export function ColorDot({ className = 'size-2.5', color }: ColorTileProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 rounded-[3px] ${className}`}
      style={{ backgroundColor: color }}
    />
  )
}
