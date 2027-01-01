import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  icon?: IconName
  isLoading?: boolean
  loadingLabel?: string
  variant?: ButtonVariant
}

const variantClassNames: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-surface hover:bg-brand-strong active:bg-brand-strong',
  secondary:
    'border border-border-strong bg-surface text-ink hover:border-ink-subtle hover:bg-surface-subtle active:bg-surface-strong',
  ghost:
    'text-ink-muted hover:bg-surface-strong hover:text-ink active:bg-surface-strong',
  danger: 'bg-danger text-surface hover:bg-danger/90 active:bg-danger/90',
  'danger-ghost': 'text-danger hover:bg-danger-soft active:bg-danger-soft',
}

export function Button({
  children,
  className,
  disabled,
  icon,
  isLoading = false,
  loadingLabel = 'Guardando…',
  type = 'button',
  variant = 'primary',
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      {...buttonProps}
      aria-busy={isLoading || undefined}
      className={[
        'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control px-4 text-sm font-medium transition-colors duration-state disabled:cursor-not-allowed disabled:opacity-60',
        variantClassNames[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={disabled || isLoading}
      type={type}
    >
      {isLoading ? (
        <span aria-live="polite">{loadingLabel}</span>
      ) : (
        <>
          {icon ? <Icon className="-ml-0.5 size-[1.125rem]" name={icon} /> : null}
          {children}
        </>
      )}
    </button>
  )
}
