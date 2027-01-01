interface SegmentedOption<Value extends string> {
  label: string
  value: Value
}

interface SegmentedControlProps<Value extends string> {
  className?: string
  /** Use `current` when the options are sections of a page instead of a value. */
  kind?: 'current' | 'pressed'
  label: string
  onChange: (value: Value) => void
  options: readonly SegmentedOption<Value>[]
  stretch?: boolean
  value: Value
}

export function SegmentedControl<Value extends string>({
  className,
  kind = 'pressed',
  label,
  onChange,
  options,
  stretch = false,
  value,
}: SegmentedControlProps<Value>) {
  return (
    <div
      aria-label={label}
      className={[
        'scrollbar-none max-w-full gap-0.5 overflow-x-auto rounded-control bg-surface-strong/70 p-0.5',
        stretch ? 'flex w-full' : 'inline-flex',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      role="group"
    >
      {options.map((option) => {
        const isActive = option.value === value

        return (
          <button
            aria-current={kind === 'current' && isActive ? 'page' : undefined}
            aria-pressed={kind === 'pressed' ? isActive : undefined}
            className={[
              'min-h-10 whitespace-nowrap rounded-[8px] px-3.5 text-sm font-medium transition-colors duration-state',
              stretch ? 'flex-1' : '',
              isActive
                ? 'bg-surface text-ink shadow-raised'
                : 'text-ink-muted hover:text-ink',
            ].join(' ')}
            key={option.value}
            onClick={() => onChange(option.value)}
            type="button"
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
