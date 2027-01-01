import { useState } from 'react'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { Disclosure } from '../../../components/ui/Disclosure.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import type { HabitRange } from '../../../services/habitValidation.ts'
import type { Habit, HabitLog, HabitStatistics } from '../../../types/domain.ts'
import { formatHabitGoal, describeSchedule } from '../utils/habitRecurrence.ts'
import { formatHabitValue } from '../utils/habitStatus.ts'
import { KoreaderStatsSetupPanel } from './KoreaderStatsSetupPanel.tsx'

interface HabitStatisticsViewProps {
  allHabits: Habit[]
  habits: Habit[]
  isLoading: boolean
  logs: HabitLog[]
  onConfigured: () => void
  range: HabitRange
  statistics: HabitStatistics[]
}

const QUOTA_PERIOD_LABELS = { day: 'por día', month: 'por mes', week: 'por semana' }

function describeHabit(habit: Habit): string {
  const goal = formatHabitGoal(habit.trackingType, habit.goalValue, habit.unit)
  const frequency =
    habit.evaluationMode === 'period_quota' && habit.quotaPeriod
      ? QUOTA_PERIOD_LABELS[habit.quotaPeriod]
      : describeSchedule(habit.schedule).toLocaleLowerCase('es')

  return `${goal}, ${frequency}`
}

function getCountLabels(habit: Habit, stat: HabitStatistics): string {
  if (habit.evaluationMode === 'period_quota') {
    return `${stat.achievedPeriods} de ${stat.totalPeriods} periodos cumplidos`
  }

  return [
    [stat.completedCount, 'completado', 'completados'],
    [stat.partialCount, 'parcial', 'parciales'],
    [stat.skippedCount, 'omitido', 'omitidos'],
    [stat.missedCount, 'incumplido', 'incumplidos'],
  ]
    .filter(([count]) => Number(count) > 0)
    .map(([count, singular, plural]) => `${count} ${count === 1 ? singular : plural}`)
    .join(', ')
}

export function HabitStatisticsView({
  allHabits,
  habits,
  isLoading,
  logs,
  onConfigured,
  range,
  statistics,
}: HabitStatisticsViewProps) {
  const [isKoreaderOpen, setIsKoreaderOpen] = useState(false)
  const rows = statistics.flatMap((stat) => {
    const habit = habits.find((item) => item.id === stat.habitId)
    return habit ? [{ habit, stat }] : []
  })

  const renderRows = () => {
    if (isLoading) return <SkeletonRows label="Cargando estadísticas" />

    if (rows.length === 0) {
      return (
        <EmptyState
          description="Activa «Estadísticas y rachas» en las opciones de un hábito para ver su evolución."
          title="No hay estadísticas que mostrar"
        />
      )
    }

    return (
      <ul className="divide-y divide-border">
        {rows.map(({ habit, stat }) => {
          const color = habit.color ?? NEUTRAL_ITEM_COLOR
          const percentage =
            stat.completionPercentage === null
              ? null
              : Math.round(stat.completionPercentage)
          const hasKoreaderData = logs.some(
            (log) =>
              log.habitId === habit.id &&
              log.source === 'koreader' &&
              log.localDate >= range.startDate &&
              log.localDate <= range.endDate,
          )
          const measures: [string, string][] = [
            ['Racha actual', String(stat.currentStreak)],
            ['Mejor racha', String(stat.bestStreak)],
            ...(habit.trackingType === 'boolean'
              ? []
              : ([
                  ['Total', formatHabitValue(habit, stat.totalValue)],
                  [
                    'Promedio',
                    stat.averageValue === null
                      ? 'Sin datos'
                      : formatHabitValue(habit, stat.averageValue),
                  ],
                ] as [string, string][])),
          ]

          return (
            <li className="p-4 sm:p-5" key={habit.id}>
              <div className="flex items-start justify-between gap-5">
                <div className="min-w-0">
                  <h2 className="flex items-baseline gap-2.5 text-[0.9375rem] font-medium leading-6 text-ink">
                    <ColorDot color={color} />
                    <span className="min-w-0 break-words">{habit.name}</span>
                  </h2>
                  <p className="mt-0.5 text-[0.8125rem] leading-5 text-ink-muted">
                    {describeHabit(habit)}
                    {hasKoreaderData ? '. Incluye datos de KOReader' : ''}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block text-title font-semibold leading-8 tabular-nums text-ink">
                    {percentage === null ? '–' : `${percentage} %`}
                  </span>
                  <span className="block text-[0.8125rem] leading-5 text-ink-muted">
                    cumplimiento
                  </span>
                </p>
              </div>
              <div
                aria-hidden="true"
                className="mt-3 h-2 overflow-hidden rounded-full bg-surface-strong"
              >
                <div
                  className="h-full origin-left rounded-full"
                  style={{
                    backgroundColor: color,
                    transform: `scaleX(${(percentage ?? 0) / 100})`,
                  }}
                />
              </div>
              <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
                {measures.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[0.8125rem] leading-5 text-ink-muted">{label}</dt>
                    <dd className="font-medium tabular-nums text-ink">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[0.8125rem] leading-5 text-ink-muted">
                {getCountLabels(habit, stat) || 'Sin registros en este periodo'}
              </p>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <>
      <div className="overflow-hidden rounded-panel border border-border bg-surface">
        {renderRows()}
      </div>
      <Disclosure
        description="Vincula páginas, tiempo, libros y tarjetas con tus hábitos."
        onToggle={setIsKoreaderOpen}
        title="Lectura y Anki desde KOReader"
      >
        {isKoreaderOpen ? (
          <div className="border-t border-border p-4 sm:p-5">
            <KoreaderStatsSetupPanel habits={allHabits} onConfigured={onConfigured} />
          </div>
        ) : null}
      </Disclosure>
    </>
  )
}
