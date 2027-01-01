import type { IconName } from '../ui/Icon.tsx'

export interface NavigationItem {
  icon: IconName
  label: string
  to: string
}

export const primaryNavigation: NavigationItem[] = [
  { icon: 'calendar', label: 'Calendario', to: '/calendar' },
  { icon: 'habit', label: 'Hábitos', to: '/habits' },
  { icon: 'note', label: 'Notas', to: '/notes' },
]

export const secondaryNavigation: { items: NavigationItem[]; label: string }[] = [
  {
    items: [
      { icon: 'subject', label: 'Asignaturas', to: '/subjects' },
      { icon: 'group', label: 'Grupos personales', to: '/personal-groups' },
    ],
    label: 'Organización',
  },
  {
    items: [
      { icon: 'assistant', label: 'Asistentes', to: '/mcp/connections' },
      { icon: 'device', label: 'Dispositivos', to: '/devices' },
      { icon: 'canvas', label: 'Canvas', to: '/canvas' },
    ],
    label: 'Conexiones',
  },
]
