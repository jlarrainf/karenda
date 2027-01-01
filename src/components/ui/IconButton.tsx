import type { ButtonHTMLAttributes, Ref } from 'react'
import { Icon, type IconName } from './Icon.tsx'

interface IconButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label' | 'children'
> {
  icon: IconName
  label: string
  ref?: Ref<HTMLButtonElement>
  variant?: 'ghost' | 'outline' | 'primary'
}

const variantClassNames = {
  ghost: 'text-ink-muted hover:bg-surface-strong hover:text-ink',
  outline:
    'border border-border-strong bg-surface text-ink hover:border-ink-subtle hover:bg-surface-subtle',
  primary: 'bg-brand text-surface hover:bg-brand-strong',
} as const

export function IconButton({
  className,
  icon,
  label,
  ref,
  title,
  type = 'button',
  variant = 'ghost',
  ...buttonProps
}: IconButtonProps) {
  return (
    <button
      {...buttonProps}
      aria-label={label}
      className={[
        'grid size-11 shrink-0 place-items-center rounded-control transition-colors duration-state disabled:cursor-not-allowed disabled:opacity-60',
        variantClassNames[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      ref={ref}
      title={title ?? label}
      type={type}
    >
      <Icon name={icon} />
    </button>
  )
}
