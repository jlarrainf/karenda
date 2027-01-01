import { useCallback, useSyncExternalStore } from 'react'

export const COMPACT_LAYOUT_QUERY = '(max-width: 767px)'

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mediaQuery = window.matchMedia?.(query)
      mediaQuery?.addEventListener('change', onChange)
      return () => mediaQuery?.removeEventListener('change', onChange)
    },
    [query],
  )

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  )
}
