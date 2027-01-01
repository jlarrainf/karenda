import { ITEM_COLOR_OPTIONS, getReadableTextColor } from '../../lib/color/color.ts'
import { FieldMessages } from './FormField.tsx'
import { Icon } from './Icon.tsx'

interface ColorFieldProps {
  /** Adds a first option that stores no color. */
  allowsNone?: boolean
  error?: string
  hint?: string
  id: string
  label: string
  onChange: (color: string | null) => void
  value: string | null
}

const swatchClassName =
  'grid size-9 cursor-pointer place-items-center rounded-tile ring-offset-2 ring-offset-surface transition-shadow duration-state peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-focus'

export function ColorField({
  allowsNone = false,
  error,
  hint,
  id,
  label,
  onChange,
  value,
}: ColorFieldProps) {
  const normalizedValue = value?.toUpperCase() ?? null
  const isCustom =
    normalizedValue !== null &&
    !ITEM_COLOR_OPTIONS.some((option) => option.value === normalizedValue)

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2.5 pt-1">
        {allowsNone ? (
          <label title="Sin color">
            <input
              checked={normalizedValue === null}
              className="peer sr-only"
              name={id}
              onChange={() => onChange(null)}
              type="radio"
            />
            <span className="sr-only">Sin color</span>
            <span
              aria-hidden="true"
              className={`${swatchClassName} border border-dashed border-border-strong bg-surface text-ink-subtle`}
            >
              <Icon className="size-4" name="close" />
            </span>
          </label>
        ) : null}
        {ITEM_COLOR_OPTIONS.map((option) => (
          <label key={option.value} title={option.name}>
            <input
              checked={normalizedValue === option.value}
              className="peer sr-only"
              name={id}
              onChange={() => onChange(option.value)}
              type="radio"
            />
            <span className="sr-only">{option.name}</span>
            <span
              aria-hidden="true"
              className={swatchClassName}
              style={{
                backgroundColor: option.value,
                color: getReadableTextColor(option.value),
              }}
            >
              {normalizedValue === option.value ? (
                <Icon className="size-4 [stroke-width:2.6]" name="check" />
              ) : null}
            </span>
          </label>
        ))}
        <label
          className={`relative inline-flex h-9 cursor-pointer items-center gap-2 rounded-tile border border-border-strong px-3 text-[0.8125rem] font-medium text-ink-muted transition-colors duration-state focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus hover:border-ink-subtle hover:text-ink ${isCustom ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface' : ''}`}
        >
          {isCustom ? (
            <span
              aria-hidden="true"
              className="size-4 rounded-[4px]"
              style={{ backgroundColor: normalizedValue }}
            />
          ) : null}
          Otro color
          <input
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            id={id}
            onChange={(event) => onChange(event.target.value.toUpperCase())}
            type="color"
            value={normalizedValue?.toLowerCase() ?? '#5e6b65'}
          />
        </label>
      </div>
      <FieldMessages error={error} hint={hint} id={id} />
    </fieldset>
  )
}
