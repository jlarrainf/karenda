import { Button } from '../../../components/ui/Button.tsx'
import { ActionMenu } from '../../../components/ui/ActionMenu.tsx'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { Disclosure } from '../../../components/ui/Disclosure.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import type { HabitLogInput } from '../../../services/habitValidation.ts'
import type { Habit, HabitLog, HabitOccurrenceResult } from '../../../types/domain.ts'
import { getHabitMenuItems, type HabitActions } from '../utils/habitActions.ts'
import { describeSchedule } from '../utils/habitRecurrence.ts'
import { getRemovableLogId, sortOccurrencesByAttention } from '../utils/habitStatus.ts'
import { HabitRow } from './HabitRow.tsx'

interface HabitTodayViewProps {
  actions: HabitActions
  getRelationName: (habit: Habit) => string | null
  habits: Habit[]
  hasActiveFilters: boolean
  isLoading: boolean
  isSaving: boolean
  logs: HabitLog[]
  occurrences: HabitOccurrenceResult[]
  onClearFilters: () => void
  onCreate: () => void
  onLog: (input: HabitLogInput) => void
  onRemoveLog: (logId: string) => void
}

const LIFECYCLE_LABELS = { active: null, archived: 'Archivado', paused: 'Pausado' }

export function HabitTodayView({
  actions,
  getRelationName,
  habits,
  hasActiveFilters,
  isLoading,
  isSaving,
  logs,
  occurrences,
  onClearFilters,
  onCreate,
  onLog,
  onRemoveLog,
}: HabitTodayViewProps) {
  const rows = sortOccurrencesByAttention(occurrences).flatMap((occurrence) => {
    const habit = habits.find((item) => item.id === occurrence.habitId)
    return habit ? [{ habit, occurrence }] : []
  })
  const otherHabits = habits.filter(
    (habit) => !occurrences.some((occurrence) => occurrence.habitId === habit.id),
  )

  const renderRows = () => {
    if (isLoading) return <SkeletonRows label="Cargando hábitos" />

    if (rows.length > 0) {
      return (
        <ul className="divide-y divide-border">
          {rows.map(({ habit, occurrence }) => (
            <HabitRow
              actions={actions}
              habit={habit}
              isSaving={isSaving}
              key={occurrence.id}
              occurrence={occurrence}
              onLog={onLog}
              onRemoveLog={onRemoveLog}
              relationName={getRelationName(habit)}
              removableLogId={getRemovableLogId(occurrence, logs)}
            />
          ))}
        </ul>
      )
    }

    if (hasActiveFilters) {
      return (
        <EmptyState
          action={
            <Button onClick={onClearFilters} variant="secondary">
              Limpiar filtros
            </Button>
          }
          description="Ningún hábito de este día coincide con los filtros."
          title="Sin resultados"
        />
      )
    }

    return habits.length === 0 ? (
      <EmptyState
        action={
          <Button icon="plus" onClick={onCreate}>
            Nuevo hábito
          </Button>
        }
        description="Crea el primero para registrar tu avance día a día."
        title="Todavía no tienes hábitos"
      />
    ) : (
      <EmptyState
        description="Elige otro día de la semana o revisa tus otros hábitos más abajo."
        title="Nada programado para este día"
      />
    )
  }

  return (
    <>
      <div className="overflow-hidden rounded-panel border border-border bg-surface">
        {renderRows()}
      </div>
      {!isLoading && otherHabits.length > 0 ? (
        <Disclosure title={`Otros hábitos (${otherHabits.length})`}>
          <ul className="divide-y divide-border border-t border-border">
            {otherHabits.map((habit) => (
              <li
                className="flex items-center gap-3 py-2 pl-4 pr-2 sm:pl-5 sm:pr-3"
                key={habit.id}
              >
                <ColorDot className="size-3" color={habit.color ?? NEUTRAL_ITEM_COLOR} />
                <span className="min-w-0 flex-1 py-1">
                  <span className="block break-words text-[0.9375rem] font-medium leading-6 text-ink">
                    {habit.name}
                  </span>
                  <span className="block text-[0.8125rem] leading-5 text-ink-muted">
                    {LIFECYCLE_LABELS[habit.lifecycleStatus] ??
                      describeSchedule(habit.schedule)}
                  </span>
                </span>
                {habit.lifecycleStatus !== 'active' ? (
                  <Button
                    aria-label={`Reanudar ${habit.name}`}
                    className="px-3"
                    disabled={isSaving}
                    onClick={() => actions.onPauseToggle(habit)}
                    variant="ghost"
                  >
                    Reanudar
                  </Button>
                ) : null}
                <ActionMenu
                  items={getHabitMenuItems(habit, actions)}
                  label={`Acciones de ${habit.name}`}
                />
              </li>
            ))}
          </ul>
        </Disclosure>
      ) : null}
    </>
  )
}
