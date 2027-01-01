import { getReadableTextColor } from '../../lib/color/color.ts'
import { Icon, type IconName } from './Icon.tsx'

export type CheckTileMark = 'check' | 'miss' | 'partial' | 'skip' | null

interface CheckTileProps {
  className?: string
  color?: string
  /** Shows the color before the item is completed, as the calendar does. */
  isOutlined?: boolean
  disabled?: boolean
  label: string
  mark: CheckTileMark
  onClick: () => void
}

const markIcons: Record<Exclude<CheckTileMark, null>, IconName> = {
  check: 'check',
  miss: 'close',
  partial: 'minus',
  skip: 'skip',
}

export function CheckTile({
  className,
  color = '#2F625A',
  disabled = false,
  isOutlined = false,
  label,
  mark,
  onClick,
}: CheckTileProps) {
  const isChecked = mark === 'check'

  return (
    <button
      aria-label={label}
      aria-pressed={isChecked}
      className={[
        'group grid size-11 shrink-0 place-items-center rounded-control disabled:cursor-not-allowed disabled:opacity-60',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      <span
        aria-hidden="true"
        className={[
          'grid size-6 place-items-center rounded-tile border-2 transition-colors duration-state',
          isChecked
            ? ''
            : 'border-border-strong bg-surface text-ink-muted group-hover:border-ink-subtle group-hover:bg-surface-subtle',
        ].join(' ')}
        style={
          isChecked
            ? {
                backgroundColor: color,
                borderColor: color,
                color: getReadableTextColor(color),
              }
            : isOutlined && !mark
              ? { borderColor: color }
              : undefined
        }
      >
        {mark ? <Icon className="size-4 [stroke-width:2.6]" name={markIcons[mark]} /> : null}
      </span>
    </button>
  )
}
