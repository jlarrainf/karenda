import { useState } from 'react'
import { ChoiceChip, SelectField, TextField } from '../../../components/ui/FormField.tsx'
import type { HabitInput } from '../../../services/habitValidation.ts'
import type { Weekday } from '../../../types/domain.ts'

type Schedule = HabitInput['schedule']
type FrequencyPreset = 'daily' | 'every-n-days' | 'monthly' | 'selected' | 'weekly'

interface WeekdayChipsProps {
  legend: string
  onChange: (weekdays: Weekday[]) => void
  value: Weekday[]
}

interface ScheduleFieldsProps {
  error?: string
  idPrefix: string
  onChange: (schedule: Schedule) => void
  schedule: Schedule
  startDate: string
}

const WEEKDAYS: { label: string; short: string; value: Weekday }[] = [
  { label: 'Lunes', short: 'L', value: 1 },
  { label: 'Martes', short: 'M', value: 2 },
  { label: 'Miércoles', short: 'M', value: 3 },
  { label: 'Jueves', short: 'J', value: 4 },
  { label: 'Viernes', short: 'V', value: 5 },
  { label: 'Sábado', short: 'S', value: 6 },
  { label: 'Domingo', short: 'D', value: 7 },
]

function getPreset(schedule: Schedule): FrequencyPreset {
  if (schedule.unit === 'month') return 'monthly'
  if (schedule.unit === 'week') {
    return (schedule.weekdays ?? []).length === 1 ? 'weekly' : 'selected'
  }
  return schedule.interval === 1 ? 'daily' : 'every-n-days'
}

function getPresetSchedule(
  preset: FrequencyPreset,
  schedule: Schedule,
  startDate: string,
): Schedule {
  const base = { anchorDate: null, dayOfMonth: null, interval: 1, weekdays: [] }
  const weekdays = schedule.weekdays ?? []

  if (preset === 'every-n-days') {
    return {
      ...base,
      anchorDate: schedule.anchorDate ?? startDate,
      interval: Math.max(2, schedule.interval ?? 2),
      unit: 'day',
    }
  }
  if (preset === 'weekly') {
    return { ...base, unit: 'week', weekdays: weekdays.slice(0, 1).concat(weekdays[0] ? [] : [1]) }
  }
  if (preset === 'selected') {
    return { ...base, unit: 'week', weekdays: weekdays.length > 0 ? weekdays : [1, 3, 5] }
  }
  if (preset === 'monthly') {
    return { ...base, dayOfMonth: schedule.dayOfMonth ?? 1, unit: 'month' }
  }
  return { ...base, unit: 'day' }
}

export function WeekdayChips({ legend, onChange, value }: WeekdayChipsProps) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">{legend}</legend>
      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((weekday) => (
          <ChoiceChip
            aria-label={weekday.label}
            checked={value.includes(weekday.value)}
            className="[&>span]:px-0"
            key={weekday.value}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...value, weekday.value].sort((left, right) => left - right)
                  : value.filter((day) => day !== weekday.value),
              )
            }
            title={weekday.label}
          >
            {weekday.short}
          </ChoiceChip>
        ))}
      </div>
    </fieldset>
  )
}

/** Frequency presets first, then only the controls the preset needs. */
export function ScheduleFields({
  error,
  idPrefix,
  onChange,
  schedule,
  startDate,
}: ScheduleFieldsProps) {
  const [preset, setPreset] = useState<FrequencyPreset>(() => getPreset(schedule))

  return (
    <div className="space-y-5">
      <SelectField
        error={error}
        id={`${idPrefix}-frequency`}
        label="Frecuencia"
        onChange={(event) => {
          const nextPreset = event.target.value as FrequencyPreset
          setPreset(nextPreset)
          onChange(getPresetSchedule(nextPreset, schedule, startDate))
        }}
        value={preset}
      >
        <option value="daily">Todos los días</option>
        <option value="selected">Días seleccionados</option>
        <option value="weekly">Cada semana</option>
        <option value="monthly">Cada mes</option>
        <option value="every-n-days">Cada N días</option>
      </SelectField>

      {preset === 'selected' || preset === 'weekly' ? (
        <WeekdayChips
          legend="Días activos"
          onChange={(weekdays) => onChange({ ...schedule, weekdays })}
          value={(schedule.weekdays ?? []) as Weekday[]}
        />
      ) : null}

      {preset === 'every-n-days' ? (
        <div className="grid grid-cols-2 gap-3">
          <TextField
            id={`${idPrefix}-interval`}
            label="Cada cuántos días"
            min="2"
            onChange={(event) =>
              onChange({ ...schedule, interval: Number(event.target.value) })
            }
            type="number"
            value={schedule.interval}
          />
          <TextField
            id={`${idPrefix}-anchor-date`}
            label="Contando desde"
            onChange={(event) => onChange({ ...schedule, anchorDate: event.target.value })}
            type="date"
            value={schedule.anchorDate ?? startDate}
          />
        </div>
      ) : null}

      {preset === 'monthly' ? (
        <TextField
          hint="Los días 29, 30 y 31 usan el último día disponible cuando el mes es más corto."
          id={`${idPrefix}-day-of-month`}
          label="Día del mes"
          max="31"
          min="1"
          onChange={(event) =>
            onChange({ ...schedule, dayOfMonth: Number(event.target.value) })
          }
          type="number"
          value={schedule.dayOfMonth ?? 1}
        />
      ) : null}
    </div>
  )
}
