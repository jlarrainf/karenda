import type { ActionMenuItem } from '../../../components/ui/ActionMenu.tsx'
import type { Habit } from '../../../types/domain.ts'

export interface HabitActions {
  onArchive: (habit: Habit) => void
  onEdit: (habit: Habit) => void
  onNote: (habit: Habit) => void
  onPauseToggle: (habit: Habit) => void
  onScheduleChange: (habit: Habit) => void
}

export function getHabitMenuItems(habit: Habit, actions: HabitActions): ActionMenuItem[] {
  const isArchived = habit.lifecycleStatus === 'archived'

  return [
    ...(habit.notePolicy === 'none'
      ? []
      : [{ icon: 'note' as const, label: 'Notas', onSelect: () => actions.onNote(habit) }]),
    { icon: 'edit', label: 'Editar', onSelect: () => actions.onEdit(habit) },
    ...(isArchived
      ? []
      : [
          {
            icon: 'repeat' as const,
            label: 'Cambiar regla futura',
            onSelect: () => actions.onScheduleChange(habit),
          },
        ]),
    habit.lifecycleStatus === 'active'
      ? { icon: 'pause', label: 'Pausar', onSelect: () => actions.onPauseToggle(habit) }
      : { icon: 'play', label: 'Reanudar', onSelect: () => actions.onPauseToggle(habit) },
    ...(isArchived
      ? []
      : [
          {
            icon: 'archive' as const,
            label: 'Archivar',
            onSelect: () => actions.onArchive(habit),
          },
        ]),
  ]
}
