import type { ReactNode } from 'react'

type NoticeTone = 'danger' | 'info' | 'success' | 'warning'

interface NoticeProps {
  action?: ReactNode
  children: ReactNode
  className?: string
  tone?: NoticeTone
}

const toneClassNames: Record<NoticeTone, string> = {
  danger: 'bg-danger-soft text-danger',
  info: 'bg-brand-soft text-brand-strong',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
}

export function Notice({ action, children, className, tone = 'info' }: NoticeProps) {
  return (
    <div
      aria-live={tone === 'danger' ? 'assertive' : 'polite'}
      className={[
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-control px-4 py-3 text-sm leading-6',
        toneClassNames[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      <div className="min-w-0 flex-1 break-words">{children}</div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}
