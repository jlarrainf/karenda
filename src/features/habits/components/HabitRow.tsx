import { useState } from 'react'
import { ActionMenu } from '../../../components/ui/ActionMenu.tsx'
import { Button } from '../../../components/ui/Button.tsx'
import { CheckTile } from '../../../components/ui/CheckTile.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import type { HabitLogInput } from '../../../services/habitValidation.ts'
import type { Habit, HabitOccurrenceResult } from '../../../types/domain.ts'
import { getHabitMenuItems, type HabitActions } from '../utils/habitActions.ts'
import {
  formatHabitValue,
  HABIT_STATUS_LABELS,
  HABIT_STATUS_MARKS,
} from '../utils/habitStatus.ts'

interface HabitRowProps {
  actions: HabitActions
  habit: Habit
  isSaving: boolean
  occurrence: HabitOccurrenceResult
  onLog: (input: HabitLogInput) => void
  onRemoveLog: (logId: string) => void
  relationName: string | null
  removableLogId: string | null
}

export function HabitRow({
  actions,
  habit,
  isSaving,
  occurrence,
  onLog,
  onRemoveLog,
  relationName,
  removableLogId,
}: HabitRowProps) {
  const [draftValue, setDraftValue] = useState<string | null>(null)
  const isMeasurable = habit.trackingType !== 'boolean'
  const isCompleted = occurrence.status === 'completed'
  const isSkipped = occurrence.status === 'skipped'
  const color = habit.color ?? NEUTRAL_ITEM_COLOR
  const value = draftValue ?? (occurrence.value ? String(occurrence.value) : '')
  const details = [
    isMeasurable ? null : habit.description,
    relationName,
    occurrence.status === 'pending' ? null : HABIT_STATUS_LABELS[occurrence.status],
  ].filter(Boolean)

  const log = (status: HabitLogInput['status'], nextValue: number) => {
    setDraftValue(null)
    onLog({
      externalId: null,
      habitId: habit.id,
      localDate: occurrence.localDate,
      source: 'manual',
      status,
      value: nextValue,
    })
  }

  return (
    <li className="px-2 py-2.5 sm:px-3">
      <div className="flex items-center gap-1 sm:gap-2">
        <CheckTile
          isOutlined
          color={color}
          disabled={isSaving || (isCompleted && !removableLogId)}
          label={
            isCompleted
              ? removableLogId
                ? `Quitar el registro de ${habit.name}`
                : `${habit.name}: completado desde KOReader`
              : `Completar ${habit.name}`
          }
          mark={HABIT_STATUS_MARKS[occurrence.status]}
          onClick={() =>
            isCompleted && removableLogId
              ? onRemoveLog(removableLogId)
              : log('completed', isMeasurable ? occurrence.goalValue : 1)
          }
        />
        <div className="min-w-0 flex-1 py-1">
          <h3
            className={`break-words text-[0.9375rem] font-medium leading-6 ${isCompleted || isSkipped ? 'text-ink-muted' : 'text-ink'}`}
          >
            {habit.name}
          </h3>
          {details.length > 0 ? (
            <p className="line-clamp-2 text-[0.8125rem] leading-5 text-ink-muted">
              {details.join(', ')}
            </p>
          ) : null}
        </div>
        {isSkipped && removableLogId ? (
          <Button
            aria-label={`Deshacer la omisión de ${habit.name}`}
            className="px-3"
            disabled={isSaving}
            onClick={() => onRemoveLog(removableLogId)}
            variant="ghost"
          >
            Deshacer
          </Button>
        ) : !isCompleted && !isSkipped ? (
          <Button
            aria-label={`Omitir ${habit.name}`}
            className="px-3"
            disabled={isSaving}
            onClick={() => log('skipped', 0)}
            variant="ghost"
          >
            Omitir
          </Button>
        ) : null}
        <ActionMenu
          items={getHabitMenuItems(habit, actions)}
          label={`Acciones de ${habit.name}`}
        />
      </div>
      {isMeasurable && !isSkipped ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-1 pl-12 pr-2 sm:pl-[3.25rem]">
          <div className="min-w-40 flex-1">
            <p className="text-[0.8125rem] leading-5 tabular-nums text-ink">
              {formatHabitValue({ ...habit, unit: null }, occurrence.value)} de{' '}
              {formatHabitValue(habit, occurrence.goalValue)}
            </p>
            <div
              aria-hidden="true"
              className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-strong"
            >
              <div
                className="h-full origin-left rounded-full transition-transform duration-state"
                style={{
                  backgroundColor: color,
                  transform: `scaleX(${Math.min(1, occurrence.value / occurrence.goalValue)})`,
                }}
              />
            </div>
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (value && Number(value) >= 0) log('completed', Number(value))
            }}
          >
            <input
              aria-label={`Avance de ${habit.name} en ${habit.unit ?? 'unidades'}`}
              className="field-control w-20 tabular-nums"
              inputMode="decimal"
              min="0"
              onChange={(event) => setDraftValue(event.target.value)}
              placeholder="0"
              step="any"
              type="number"
              value={value}
            />
            <Button
              aria-label={`Registrar avance de ${habit.name}`}
              disabled={
                isSaving || draftValue === null || !value || Number(value) < 0
              }
              type="submit"
              variant="secondary"
            >
              Registrar
            </Button>
          </form>
        </div>
      ) : null}
    </li>
  )
}
