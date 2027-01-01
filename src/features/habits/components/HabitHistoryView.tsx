import { ActionMenu, type ActionMenuItem } from '../../../components/ui/ActionMenu.tsx'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { Icon, type IconName } from '../../../components/ui/Icon.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { getReadableTextColor, NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import { formatDate, getDateParts } from '../../../lib/dates/dateLabels.ts'
import { shiftDateKey } from '../../../lib/dates/dateUtils.ts'
import type { HabitLogInput, HabitRange } from '../../../services/habitValidation.ts'
import type {
  Habit,
  HabitLog,
  HabitOccurrenceResult,
  HabitOccurrenceStatus,
} from '../../../types/domain.ts'
import { getRemovableLogId, HABIT_STATUS_LABELS } from '../utils/habitStatus.ts'

interface HabitHistoryViewProps {
  habits: Habit[]
  isLoading: boolean
  isSaving: boolean
  logs: HabitLog[]
  occurrences: HabitOccurrenceResult[]
  onLog: (input: HabitLogInput) => void
  onRemoveLog: (logId: string) => void
  range: HabitRange
}

const STATUS_ICONS: Record<HabitOccurrenceStatus, IconName | null> = {
  completed: 'check',
  missed: 'close',
  partial: 'minus',
  pending: null,
  skipped: 'skip',
}
const STATUS_CLASS_NAMES: Record<HabitOccurrenceStatus, string> = {
  completed: '',
  missed: 'bg-danger-soft text-danger',
  partial: 'bg-warning-soft text-warning',
  pending: 'bg-surface text-ink ring-1 ring-inset ring-border-strong',
  skipped: 'bg-surface-strong text-ink-muted',
}
const LEGEND: HabitOccurrenceStatus[] = [
  'completed',
  'partial',
  'skipped',
  'missed',
  'pending',
]
const WEEKDAY_INITIALS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

function getRangeDates({ endDate, startDate }: HabitRange): string[] {
  const dates: string[] = []
  for (
    let date = startDate;
    date <= endDate && dates.length < 31;
    date = shiftDateKey(date, 1)
  ) {
    dates.push(date)
  }
  return dates
}

function getWeekdayColumn(dateKey: string): number {
  return ((new Date(`${dateKey}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
}

function StatusMark({ status }: { status: HabitOccurrenceStatus }) {
  const icon = STATUS_ICONS[status]
  return icon ? (
    <Icon className="size-3.5 [stroke-width:2.6]" name={icon} />
  ) : (
    <span className="size-3.5" />
  )
}

export function HabitHistoryView({
  habits,
  isLoading,
  isSaving,
  logs,
  occurrences,
  onLog,
  onRemoveLog,
  range,
}: HabitHistoryViewProps) {
  const dates = getRangeDates(range)

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-panel border border-border bg-surface">
        <SkeletonRows label="Cargando historial" />
      </div>
    )
  }

  if (habits.length === 0) {
    return (
      <div className="rounded-panel border border-border bg-surface">
        <EmptyState
          description="Cuando registres hábitos, aquí verás cada día de un vistazo."
          title="Todavía no hay historial"
        />
      </div>
    )
  }

  const getItems = (
    habit: Habit,
    occurrence: HabitOccurrenceResult,
  ): ActionMenuItem[] => {
    const removableLogId = getRemovableLogId(occurrence, logs)
    const log = (status: HabitLogInput['status'], value: number) =>
      onLog({
        externalId: null,
        habitId: habit.id,
        localDate: occurrence.localDate,
        source: 'manual',
        status,
        value,
      })

    return [
      ...(occurrence.status === 'completed'
        ? []
        : [
            {
              icon: 'check' as const,
              label: 'Marcar como completado',
              onSelect: () =>
                log(
                  'completed',
                  habit.trackingType === 'boolean' ? 1 : occurrence.goalValue,
                ),
            },
          ]),
      ...(occurrence.status === 'skipped'
        ? []
        : [
            { icon: 'skip' as const, label: 'Omitir', onSelect: () => log('skipped', 0) },
          ]),
      ...(removableLogId
        ? [
            {
              icon: 'undo' as const,
              label: 'Quitar registro',
              onSelect: () => onRemoveLog(removableLogId),
            },
          ]
        : []),
    ]
  }

  return (
    <div className="space-y-4">
      <ul aria-label="Leyenda" className="flex flex-wrap gap-x-5 gap-y-2">
        {LEGEND.map((status) => (
          <li
            className="flex items-center gap-2 text-[0.8125rem] text-ink-muted"
            key={status}
          >
            <span
              aria-hidden="true"
              className={`grid size-6 place-items-center rounded-tile ${status === 'completed' ? 'bg-brand text-surface' : STATUS_CLASS_NAMES[status]}`}
            >
              <StatusMark status={status} />
            </span>
            {HABIT_STATUS_LABELS[status]}
          </li>
        ))}
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        {habits.map((habit) => {
          const color = habit.color ?? NEUTRAL_ITEM_COLOR
          const habitOccurrences = occurrences.filter(
            (occurrence) => occurrence.habitId === habit.id,
          )
          const completedCount = habitOccurrences.filter(
            (occurrence) => occurrence.status === 'completed',
          ).length

          return (
            <section
              aria-labelledby={`habit-history-${habit.id}`}
              className="rounded-panel border border-border bg-surface p-4 sm:p-5"
              key={habit.id}
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2
                  className="flex min-w-0 items-baseline gap-2.5 text-[0.9375rem] font-medium text-ink"
                  id={`habit-history-${habit.id}`}
                >
                  <ColorDot color={color} />
                  <span className="min-w-0 break-words">{habit.name}</span>
                </h2>
                <p className="shrink-0 text-[0.8125rem] tabular-nums text-ink-muted">
                  {completedCount} de {habitOccurrences.length}
                </p>
              </div>
              <div
                aria-hidden="true"
                className="mt-4 grid grid-cols-7 gap-1.5 text-center text-xs text-ink-muted"
              >
                {WEEKDAY_INITIALS.map((initial, index) => (
                  <span key={index}>{initial}</span>
                ))}
              </div>
              <ul className="mt-1.5 grid grid-cols-7 gap-1.5">
                {dates.map((date, index) => {
                  const occurrence = habitOccurrences.find(
                    (item) => item.localDate === date,
                  )
                  const day = getDateParts(date)?.day

                  return (
                    <li
                      key={date}
                      style={
                        index === 0
                          ? { gridColumnStart: getWeekdayColumn(date) }
                          : undefined
                      }
                    >
                      {occurrence ? (
                        <ActionMenu
                          disabled={isSaving}
                          items={getItems(habit, occurrence)}
                          label={`${habit.name}, ${formatDate(date)}: ${HABIT_STATUS_LABELS[occurrence.status]}`}
                          trigger={{
                            children: (
                              <>
                                <span className="text-sm font-medium leading-5 tabular-nums">
                                  {day}
                                </span>
                                <StatusMark status={occurrence.status} />
                              </>
                            ),
                            className: `flex min-h-12 w-full flex-col items-center justify-center rounded-tile transition-opacity duration-state hover:opacity-80 disabled:cursor-not-allowed ${STATUS_CLASS_NAMES[occurrence.status]}`,
                            style:
                              occurrence.status === 'completed'
                                ? {
                                    backgroundColor: color,
                                    color: getReadableTextColor(color),
                                  }
                                : undefined,
                          }}
                        />
                      ) : (
                        <span className="flex min-h-12 items-start justify-center pt-1.5 text-sm tabular-nums text-ink-subtle">
                          {day}
                          <span className="sr-only">, sin programar</span>
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
