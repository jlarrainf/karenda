import { Button } from '../../../components/ui/Button.tsx'
import { IconButton } from '../../../components/ui/IconButton.tsx'
import {
  capitalizeFirst,
  formatDate,
  getDateParts,
  getTodayKey,
} from '../../../lib/dates/dateLabels.ts'
import { getWeekDates, shiftDateKey } from '../../../lib/dates/dateUtils.ts'

interface HabitWeekStripProps {
  completedCount: number
  date: string
  isLoading: boolean
  onDateChange: (date: string) => void
  totalCount: number
}

/** The week as seven day tiles plus the real progress of the chosen day. */
export function HabitWeekStrip({
  completedCount,
  date,
  isLoading,
  onDateChange,
  totalCount,
}: HabitWeekStripProps) {
  const today = getTodayKey()

  return (
    <div className="rounded-panel border border-border bg-surface p-4 sm:p-5">
      <div className="flex items-center gap-1">
        <h2 className="mr-auto min-w-0 text-base font-semibold text-ink">
          {date === today ? 'Hoy, ' : ''}
          {date === today ? formatDate(date) : capitalizeFirst(formatDate(date))}
        </h2>
        {date !== today ? (
          <Button onClick={() => onDateChange(today)} variant="secondary">
            Hoy
          </Button>
        ) : null}
        <IconButton
          icon="chevronLeft"
          label="Semana anterior"
          onClick={() => onDateChange(shiftDateKey(date, -7))}
        />
        <IconButton
          className="-mr-2"
          icon="chevronRight"
          label="Semana siguiente"
          onClick={() => onDateChange(shiftDateKey(date, 7))}
        />
      </div>
      <div aria-label="Día" className="mt-3 grid grid-cols-7 gap-1 sm:gap-2" role="group">
        {getWeekDates(date).map((dateKey) => {
          const parts = getDateParts(dateKey)
          const isSelected = dateKey === date

          return (
            <button
              aria-label={capitalizeFirst(formatDate(dateKey))}
              aria-pressed={isSelected}
              className={`flex min-h-[3.75rem] flex-col items-center justify-center rounded-control transition-colors duration-state ${
                isSelected
                  ? 'bg-brand text-surface'
                  : dateKey === today
                    ? 'bg-brand-soft text-brand-strong hover:bg-surface-strong'
                    : 'text-ink hover:bg-surface-strong'
              }`}
              key={dateKey}
              onClick={() => onDateChange(dateKey)}
              type="button"
            >
              <span className={`text-xs ${isSelected ? '' : 'text-ink-muted'}`}>
                {parts?.weekday.slice(0, 3)}
              </span>
              <span className="text-xl font-semibold tabular-nums leading-7">
                {parts?.day}
              </span>
            </button>
          )
        })}
      </div>
      {!isLoading && totalCount > 0 ? (
        <div className="mt-4 flex items-center gap-4">
          <div
            aria-label="Avance del día"
            aria-valuemax={totalCount}
            aria-valuemin={0}
            aria-valuenow={completedCount}
            className="h-2 flex-1 overflow-hidden rounded-full bg-surface-strong"
            role="progressbar"
          >
            <div
              className="h-full origin-left rounded-full bg-brand transition-transform duration-state"
              style={{ transform: `scaleX(${completedCount / totalCount})` }}
            />
          </div>
          <p className="text-sm font-medium tabular-nums text-ink">
            {completedCount} de {totalCount}{' '}
            {totalCount === 1 ? 'completado' : 'completados'}
          </p>
        </div>
      ) : null}
    </div>
  )
}
