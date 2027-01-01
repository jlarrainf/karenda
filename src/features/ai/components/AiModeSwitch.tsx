export type AiMode = 'guided' | 'quick'

interface AiModeSwitchProps {
  descriptions: Record<AiMode, string>
  disabled?: boolean
  mode: AiMode
  onToggle: () => void
}

export function AiModeSwitch({
  descriptions,
  disabled = false,
  mode,
  onToggle,
}: AiModeSwitchProps) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
      <div>
        <p className="text-sm font-medium text-ink">
          {mode === 'guided' ? 'Creación guiada' : 'Creación rápida'}
        </p>
        <p className="text-[0.8125rem] leading-5 text-ink-muted">{descriptions[mode]}</p>
      </div>
      <button
        aria-checked={mode === 'guided'}
        aria-label={`Cambiar entre creación rápida y guiada (actual: ${mode === 'guided' ? 'Guiada' : 'Rápida'})`}
        className="grid min-h-11 shrink-0 grid-cols-2 items-center gap-0.5 rounded-control bg-surface-strong/70 p-0.5 text-sm font-medium"
        disabled={disabled}
        onClick={onToggle}
        role="switch"
        type="button"
      >
        {(['quick', 'guided'] as const).map((option) => (
          <span
            className={`grid h-10 place-items-center rounded-[8px] px-3 transition-colors duration-state ${
              mode === option ? 'bg-surface text-ink shadow-raised' : 'text-ink-muted'
            }`}
            key={option}
          >
            {option === 'quick' ? 'Rápida' : 'Guiada'}
          </span>
        ))}
      </button>
    </div>
  )
}
