import type { CheckTileMark } from '../../../components/ui/CheckTile.tsx'
import type {
  Habit,
  HabitLog,
  HabitOccurrenceResult,
  HabitOccurrenceStatus,
} from '../../../types/domain.ts'

export const HABIT_STATUS_LABELS: Record<HabitOccurrenceStatus, string> = {
  completed: 'Completado',
  missed: 'Incumplido',
  partial: 'Parcial',
  pending: 'Pendiente',
  skipped: 'Omitido',
}

export const HABIT_STATUS_MARKS: Record<HabitOccurrenceStatus, CheckTileMark> = {
  completed: 'check',
  missed: 'miss',
  partial: 'partial',
  pending: null,
  skipped: 'skip',
}

const RESOLVED_ORDER: Record<HabitOccurrenceStatus, number> = {
  pending: 0,
  partial: 0,
  missed: 1,
  completed: 1,
  skipped: 2,
}

const numberFormatter = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 })

export function formatHabitValue(habit: Habit, value: number): string {
  const total = numberFormatter.format(value)
  return habit.unit ? `${total} ${habit.unit}` : total
}

/** Keeps the given order and moves what still needs attention to the top. */
export function sortOccurrencesByAttention<
  Occurrence extends Pick<HabitOccurrenceResult, 'status'>,
>(occurrences: Occurrence[]): Occurrence[] {
  return [...occurrences].sort(
    (left, right) => RESOLVED_ORDER[left.status] - RESOLVED_ORDER[right.status],
  )
}

/** Only a manual record can be undone here; KOReader owns the ones it sends. */
export function getRemovableLogId(
  occurrence: HabitOccurrenceResult,
  logs: HabitLog[],
): string | null {
  const log = logs.find((item) => item.id === occurrence.logId)
  return log?.source === 'manual' ? log.id : null
}
