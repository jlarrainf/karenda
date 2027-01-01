import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Icon, type IconName } from './Icon.tsx'
import { IconButton } from './IconButton.tsx'

export interface ActionMenuItem {
  icon?: IconName
  label: string
  onSelect: () => void
  tone?: 'danger' | 'default'
}

interface ActionMenuProps {
  disabled?: boolean
  items: ActionMenuItem[]
  label: string
  /** Replaces the default `⋯` button with a custom one. */
  trigger?: { children: ReactNode; className: string; style?: CSSProperties }
}

const MENU_WIDTH = 240
const MENU_ITEM_HEIGHT = 44

export function ActionMenu({ disabled = false, items, label, trigger }: ActionMenuProps) {
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const isOpen = position !== null

  const close = (restoreFocus = true) => {
    setPosition(null)
    if (restoreFocus) buttonRef.current?.focus()
  }

  const open = () => {
    const rect = buttonRef.current?.getBoundingClientRect()
    if (!rect) return

    const height = items.length * MENU_ITEM_HEIGHT + 16
    const opensUpward = rect.bottom + height + 8 > window.innerHeight && rect.top > height

    setPosition({
      left: Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)),
      top: opensUpward ? rect.top - height - 4 : rect.bottom + 4,
    })
  }

  useEffect(() => {
    if (!isOpen) return

    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) {
        setPosition(null)
      }
    }
    const handleReposition = () => setPosition(null)

    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('scroll', handleReposition, true)
    window.addEventListener('resize', handleReposition)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('scroll', handleReposition, true)
      window.removeEventListener('resize', handleReposition)
    }
  }, [isOpen])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const menuItems = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    )
    const currentIndex = menuItems.indexOf(document.activeElement as HTMLElement)

    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }

    if (event.key === 'Tab') {
      setPosition(null)
      return
    }

    const nextIndex = {
      ArrowDown: (currentIndex + 1) % menuItems.length,
      ArrowUp: (currentIndex - 1 + menuItems.length) % menuItems.length,
      End: menuItems.length - 1,
      Home: 0,
    }[event.key]

    if (nextIndex !== undefined) {
      event.preventDefault()
      menuItems[nextIndex]?.focus()
    }
  }

  if (items.length === 0) return null

  const triggerProps = {
    'aria-controls': isOpen ? menuId : undefined,
    'aria-expanded': isOpen,
    'aria-haspopup': 'menu',
    disabled,
    onClick: () => (isOpen ? close() : open()),
    ref: buttonRef,
  } as const

  return (
    <div className="shrink-0">
      {trigger ? (
        <button
          {...triggerProps}
          aria-label={label}
          className={trigger.className}
          style={trigger.style}
          title={label}
          type="button"
        >
          {trigger.children}
        </button>
      ) : (
        <IconButton {...triggerProps} icon="more" label={label} />
      )}
      {position ? (
        <div
          aria-label={label}
          className="popover-panel fixed z-50 rounded-xl border border-border bg-surface p-2 shadow-overlay"
          id={menuId}
          onKeyDown={handleKeyDown}
          ref={menuRef}
          role="menu"
          style={{ left: position.left, top: position.top, width: MENU_WIDTH }}
        >
          {items.map((item) => (
            <button
              className={[
                'flex min-h-11 w-full items-center gap-3 rounded-[8px] px-3 text-left text-sm font-medium outline-none transition-colors duration-state',
                item.tone === 'danger'
                  ? 'text-danger hover:bg-danger-soft focus-visible:bg-danger-soft'
                  : 'text-ink hover:bg-surface-subtle focus-visible:bg-surface-subtle',
              ].join(' ')}
              key={item.label}
              onClick={() => {
                close()
                item.onSelect()
              }}
              role="menuitem"
              tabIndex={-1}
              type="button"
            >
              {item.icon ? <Icon className="size-[1.125rem]" name={item.icon} /> : null}
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
