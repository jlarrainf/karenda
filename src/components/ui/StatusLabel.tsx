type StatusTone = 'danger' | 'neutral' | 'success' | 'warning'

const toneClassNames: Record<StatusTone, string> = {
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-surface-strong text-ink-muted',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
}

/** Names a state in words; the color only reinforces it. */
export function StatusLabel({ children, tone }: { children: string; tone: StatusTone }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-tile px-2 py-0.5 text-xs font-medium leading-5 ${toneClassNames[tone]}`}
    >
      {children}
    </span>
  )
}
