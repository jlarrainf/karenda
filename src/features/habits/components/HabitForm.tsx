import { useMemo, useState } from 'react'
import type { Habit, PersonalGroup, Subject } from '../../../types/domain.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { ColorField } from '../../../components/ui/ColorField.tsx'
import {
  SelectField,
  SwitchField,
  TextAreaField,
  TextField,
} from '../../../components/ui/FormField.tsx'
import { SheetFooter } from '../../../components/ui/Sheet.tsx'
import { getLocalDateKey, shiftDateKey } from '../../../lib/dates/dateUtils.ts'
import {
  habitInputSchema,
  habitScheduleVersionInputSchema,
  type HabitInput,
  type HabitScheduleVersionInput,
} from '../../../services/habitValidation.ts'
import type { Weekday } from '../../../types/domain.ts'
import { describeSchedule, formatHabitGoal } from '../utils/habitRecurrence.ts'
import { RelationField } from './RelationField.tsx'
import { ScheduleFields, WeekdayChips } from './ScheduleFields.tsx'

interface HabitFormProps {
  habit?: Habit | null
  initialInput?: HabitInput
  isLoading: boolean
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  subjects: Pick<Subject, 'id' | 'name'>[]
  onCancel: () => void
  onSubmit: (input: HabitInput) => Promise<void>
  onSubmitFuture?: (input: HabitScheduleVersionInput) => Promise<void>
  mode?: 'habit' | 'future'
  submitLabel?: string
}

type FormStep = 1 | 2 | 3 | 4 | 5

const FORM_STEPS: { fields: string[]; label: string; value: FormStep }[] = [
  {
    fields: ['name', 'description', 'color', 'subjectId', 'personalGroupId'],
    label: 'Básico',
    value: 1,
  },
  { fields: ['trackingType', 'unit', 'goalValue'], label: 'Medición', value: 2 },
  {
    fields: ['schedule', 'startDate', 'endDate', 'effectiveFrom'],
    label: 'Frecuencia',
    value: 3,
  },
  {
    fields: ['evaluationMode', 'quotaPeriod', 'missPolicy'],
    label: 'Evaluación',
    value: 4,
  },
  {
    fields: ['statsEnabled', 'notePolicy', 'calendarEnabled', 'calendarSchedule'],
    label: 'Opciones',
    value: 5,
  },
]
const FUTURE_STEPS: FormStep[] = [2, 3, 4]

function defaultDraft(habit?: Habit | null): HabitInput {
  if (habit) {
    return {
      calendarEnabled: habit.calendarEnabled,
      calendarSchedule: habit.calendarSchedule,
      color: habit.color,
      description: habit.description,
      endDate: habit.endDate,
      evaluationMode: habit.evaluationMode,
      goalValue: habit.goalValue,
      lifecycleStatus: habit.lifecycleStatus,
      missPolicy: habit.missPolicy,
      name: habit.name,
      notePolicy: habit.notePolicy,
      personalGroupId: habit.personalGroupId,
      quotaPeriod: habit.quotaPeriod,
      schedule: habit.schedule,
      startDate: habit.startDate,
      statsEnabled: habit.statsEnabled,
      subjectId: habit.subjectId,
      trackingType: habit.trackingType,
      unit: habit.unit,
    }
  }

  return {
    calendarEnabled: false,
    calendarSchedule: null,
    color: null,
    description: null,
    endDate: null,
    evaluationMode: 'scheduled_occurrence',
    goalValue: 1,
    lifecycleStatus: 'active',
    missPolicy: 'mark_missed',
    name: '',
    notePolicy: 'none',
    personalGroupId: null,
    quotaPeriod: null,
    schedule: {
      anchorDate: null,
      dayOfMonth: null,
      interval: 1,
      unit: 'day',
      weekdays: [],
    },
    startDate: getLocalDateKey(new Date().toISOString()),
    statsEnabled: true,
    subjectId: null,
    trackingType: 'boolean',
    unit: null,
  }
}

function getFieldErrors(draft: HabitInput): Record<string, string> {
  const result = habitInputSchema.safeParse(draft)

  if (result.success) return {}

  return result.error.issues.reduce<Record<string, string>>((errors, issue) => {
    const field = issue.path[0]
    if (typeof field === 'string' && !errors[field]) errors[field] = issue.message
    return errors
  }, {})
}

function getVersionFieldErrors(
  input: HabitScheduleVersionInput,
): Record<string, string> {
  const result = habitScheduleVersionInputSchema.safeParse(input)

  if (result.success) return {}

  return result.error.issues.reduce<Record<string, string>>((errors, issue) => {
    const field = issue.path[0]
    if (typeof field === 'string' && !errors[field]) errors[field] = issue.message
    return errors
  }, {})
}

function getStepWithError(errors: Record<string, string>): FormStep {
  return FORM_STEPS.find((step) => step.fields.some((field) => errors[field]))?.value ?? 1
}

export function HabitForm({
  habit,
  initialInput,
  isLoading,
  personalGroups,
  subjects,
  onCancel,
  onSubmit,
  onSubmitFuture,
  mode = 'habit',
  submitLabel,
}: HabitFormProps) {
  const [draft, setDraft] = useState<HabitInput>(() => initialInput ?? defaultDraft(habit))
  const steps = FORM_STEPS.filter(
    (item) => mode === 'habit' || FUTURE_STEPS.includes(item.value),
  )
  const [step, setStep] = useState<FormStep>(mode === 'future' ? 3 : 1)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [effectiveFrom, setEffectiveFrom] = useState(
    () => habit?.startDate ?? getLocalDateKey(new Date().toISOString()),
  )
  const calendarSchedule = draft.calendarSchedule ?? {
    dates: [],
    mode: 'rule' as const,
    weekdays: [],
  }
  const minimumFutureDate = (() => {
    const tomorrow = shiftDateKey(getLocalDateKey(new Date().toISOString()), 1)
    return habit?.startDate && habit.startDate > tomorrow ? habit.startDate : tomorrow
  })()

  const updateDraft = <K extends keyof HabitInput>(field: K, value: HabitInput[K]) => {
    setDraft((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => {
      const next = { ...current }
      delete next[field as string]
      return next
    })
  }

  const updateCalendarSchedule = (
    patch: Partial<NonNullable<HabitInput['calendarSchedule']>>,
  ) => {
    updateDraft('calendarSchedule', { ...calendarSchedule, ...patch })
  }

  const summary = useMemo(() => {
    const goal = formatHabitGoal(
      draft.trackingType,
      draft.goalValue,
      draft.unit ?? null,
    )
    return `${draft.name.trim() || 'Nuevo hábito'}: ${goal.toLocaleLowerCase('es')}, ${describeSchedule(draft.schedule as Habit['schedule']).toLocaleLowerCase('es')}`
  }, [draft])

  const handleSubmit = async () => {
    if (mode === 'future') {
      const futureInput: HabitScheduleVersionInput = {
        effectiveFrom,
        evaluationMode: draft.evaluationMode ?? 'scheduled_occurrence',
        goalValue: draft.goalValue,
        habitId: habit?.id ?? '',
        missPolicy: draft.missPolicy ?? 'mark_missed',
        quotaPeriod: draft.quotaPeriod ?? null,
        schedule: draft.schedule,
      }
      const errors = getVersionFieldErrors(futureInput)

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
        setStep(getStepWithError(errors))
        return
      }

      await onSubmitFuture?.(futureInput)
      return
    }

    const errors = getFieldErrors(draft)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setStep(getStepWithError(errors))
      return
    }
    await onSubmit(draft)
  }

  const stepIndex = steps.findIndex((item) => item.value === step)
  const previousStep = steps[stepIndex - 1]
  const nextStep = steps[stepIndex + 1]
  const isEditing = Boolean(habit) || Boolean(initialInput)
  const canSaveNow = isEditing || !nextStep

  return (
    <form
      aria-busy={isLoading}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (canSaveNow) void handleSubmit()
        else if (nextStep) setStep(nextStep.value)
      }}
    >
      <ol aria-label="Pasos del formulario" className="flex gap-1.5">
        {steps.map((item, index) => {
          const hasError = item.fields.some((field) => fieldErrors[field])

          return (
            <li className="min-w-0 flex-1" key={item.value}>
              <button
                aria-current={step === item.value ? 'step' : undefined}
                className={`flex min-h-11 w-full flex-col gap-2 rounded-tile pt-1 text-left text-[0.6875rem] font-medium tracking-tight sm:text-[0.8125rem] sm:tracking-normal transition-colors duration-state ${
                  hasError
                    ? 'text-danger'
                    : step === item.value
                      ? 'text-ink'
                      : 'text-ink-muted hover:text-ink'
                }`}
                onClick={() => setStep(item.value)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`h-1 w-full rounded-full ${
                    hasError
                      ? 'bg-danger'
                      : index <= stepIndex
                        ? 'bg-brand'
                        : 'bg-surface-strong'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <p
        className="mt-3 rounded-control bg-surface-subtle px-3.5 py-2.5 text-sm leading-6 text-ink-muted"
        role="status"
      >
        {summary}
      </p>

      <div className="mt-6 space-y-5">
        {step === 1 ? (
          <>
            <TextField
              autoComplete="off"
              data-initial-focus
              error={fieldErrors.name}
              id="habit-name"
              label="Nombre"
              onChange={(event) => updateDraft('name', event.target.value)}
              placeholder="Leer, entrenar, repasar inglés…"
              required
              value={draft.name}
            />
            <TextAreaField
              error={fieldErrors.description}
              id="habit-description"
              label="Descripción"
              onChange={(event) =>
                updateDraft('description', event.target.value || null)
              }
              optional
              value={draft.description ?? ''}
            />
            <RelationField
              error={fieldErrors.subjectId || fieldErrors.personalGroupId}
              id="habit-relation"
              onChange={({ personalGroupId, subjectId }) => {
                updateDraft('subjectId', subjectId)
                updateDraft('personalGroupId', personalGroupId)
              }}
              personalGroups={personalGroups}
              subjects={subjects}
              value={draft}
            />
            <ColorField
              allowsNone
              error={fieldErrors.color}
              id="habit-color"
              label="Color"
              onChange={(color) => updateDraft('color', color)}
              value={draft.color ?? null}
            />
          </>
        ) : null}

        {step === 2 ? (
          <>
            {mode === 'habit' ? (
              <SelectField
                error={fieldErrors.trackingType}
                id="habit-tracking-type"
                label="Cómo lo mides"
                onChange={(event) => {
                  const trackingType = event.target.value as HabitInput['trackingType']
                  updateDraft('trackingType', trackingType)
                  updateDraft(
                    'unit',
                    trackingType === 'boolean'
                      ? null
                      : trackingType === 'duration'
                        ? 'minutos'
                        : 'unidades',
                  )
                  updateDraft('goalValue', 1)
                }}
                value={draft.trackingType}
              >
                <option value="boolean">Casilla de cumplimiento</option>
                <option value="count">Cantidad</option>
                <option value="duration">Duración</option>
              </SelectField>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <TextField
                error={fieldErrors.goalValue}
                id="habit-goal"
                label="Meta"
                min="1"
                onChange={(event) =>
                  updateDraft('goalValue', Number(event.target.value))
                }
                required
                type="number"
                value={draft.goalValue}
              />
              {draft.trackingType !== 'boolean' ? (
                <TextField
                  disabled={mode === 'future'}
                  error={fieldErrors.unit}
                  id="habit-unit"
                  label="Unidad"
                  onChange={(event) => updateDraft('unit', event.target.value)}
                  required
                  value={draft.unit ?? ''}
                />
              ) : null}
            </div>
            <p className="text-[0.8125rem] leading-5 text-ink-muted">
              La meta se cumple en cada día programado, o en el periodo completo si eliges
              una cuota en Evaluación.
            </p>
          </>
        ) : null}

        {step === 3 ? (
          <>
            {mode === 'future' ? (
              <TextField
                error={fieldErrors.effectiveFrom}
                hint="Los registros anteriores a esta fecha no cambian."
                id="habit-effective-from"
                label="Aplicar desde"
                min={minimumFutureDate}
                onChange={(event) => {
                  setEffectiveFrom(event.target.value)
                  setFieldErrors({})
                }}
                required
                type="date"
                value={effectiveFrom}
              />
            ) : null}
            <ScheduleFields
              error={fieldErrors.schedule}
              idPrefix="habit"
              onChange={(schedule) => updateDraft('schedule', schedule)}
              schedule={draft.schedule}
              startDate={draft.startDate ?? getLocalDateKey(new Date().toISOString())}
            />
            {mode === 'habit' ? (
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  error={fieldErrors.startDate}
                  id="habit-start-date"
                  label="Fecha de inicio"
                  onChange={(event) => updateDraft('startDate', event.target.value)}
                  required
                  type="date"
                  value={draft.startDate}
                />
                <TextField
                  error={fieldErrors.endDate}
                  id="habit-end-date"
                  label="Fecha final"
                  onChange={(event) =>
                    updateDraft('endDate', event.target.value || null)
                  }
                  optional
                  type="date"
                  value={draft.endDate ?? ''}
                />
              </div>
            ) : null}
          </>
        ) : null}

        {step === 4 ? (
          <>
            <SelectField
              error={fieldErrors.evaluationMode}
              id="habit-evaluation-mode"
              label="Forma de evaluación"
              onChange={(event) => {
                const evaluationMode = event.target.value as HabitInput['evaluationMode']
                updateDraft('evaluationMode', evaluationMode)
                updateDraft(
                  'quotaPeriod',
                  evaluationMode === 'period_quota' ? 'week' : null,
                )
              }}
              value={draft.evaluationMode}
            >
              <option value="scheduled_occurrence">Por cada día programado</option>
              <option value="period_quota">Por cuota acumulada</option>
            </SelectField>
            {draft.evaluationMode === 'period_quota' ? (
              <SelectField
                error={fieldErrors.quotaPeriod}
                id="habit-quota-period"
                label="Periodo de la cuota"
                onChange={(event) =>
                  updateDraft(
                    'quotaPeriod',
                    event.target.value as HabitInput['quotaPeriod'],
                  )
                }
                value={draft.quotaPeriod ?? 'week'}
              >
                <option value="day">Día</option>
                <option value="week">Semana</option>
                <option value="month">Mes</option>
              </SelectField>
            ) : null}
            <SelectField
              id="habit-miss-policy"
              label="Qué ocurre si no se registra"
              onChange={(event) =>
                updateDraft('missPolicy', event.target.value as HabitInput['missPolicy'])
              }
              value={draft.missPolicy}
            >
              <option value="mark_missed">Marcar como Incumplido</option>
              <option value="keep_pending">Mantener Pendiente</option>
            </SelectField>
          </>
        ) : null}

        {step === 5 ? (
          <>
            <SwitchField
              checked={draft.statsEnabled}
              id="habit-stats-enabled"
              label="Estadísticas y rachas"
              onChange={(event) => updateDraft('statsEnabled', event.target.checked)}
            />
            <SelectField
              id="habit-note-policy"
              label="Notas del hábito"
              onChange={(event) =>
                updateDraft('notePolicy', event.target.value as HabitInput['notePolicy'])
              }
              value={draft.notePolicy}
            >
              <option value="none">Sin notas</option>
              <option value="general">Una nota general</option>
              <option value="daily">Notas diarias</option>
              <option value="both">Nota general y notas diarias</option>
            </SelectField>
            <SwitchField
              checked={draft.calendarEnabled}
              hint="Aparece junto a tus eventos, solo para consultarlo."
              id="habit-calendar-enabled"
              label="Mostrar en el calendario"
              onChange={(event) => {
                const isEnabled = event.target.checked
                updateDraft('calendarEnabled', isEnabled)
                updateDraft(
                  'calendarSchedule',
                  isEnabled ? { dates: [], mode: 'rule', weekdays: [] } : null,
                )
              }}
            />
            {draft.calendarEnabled ? (
              <>
                <SelectField
                  id="habit-calendar-mode"
                  label="Días que se muestran"
                  onChange={(event) =>
                    updateCalendarSchedule({
                      mode: event.target.value as NonNullable<
                        HabitInput['calendarSchedule']
                      >['mode'],
                    })
                  }
                  value={calendarSchedule.mode}
                >
                  <option value="rule">Los de la frecuencia del hábito</option>
                  <option value="active_days">Solo algunos días de la semana</option>
                  <option value="custom">Fechas elegidas</option>
                </SelectField>
                {calendarSchedule.mode === 'active_days' ? (
                  <>
                    <WeekdayChips
                      legend="Días de la semana"
                      onChange={(weekdays) => updateCalendarSchedule({ weekdays })}
                      value={(calendarSchedule.weekdays ?? []) as Weekday[]}
                    />
                    <p className="text-[0.8125rem] leading-5 text-ink-muted">
                      Si no eliges ninguno, se usan los de la frecuencia.
                    </p>
                  </>
                ) : null}
                {calendarSchedule.mode === 'custom' ? (
                  <TextField
                    error={fieldErrors.calendarSchedule}
                    hint="Usa formato AAAA-MM-DD y separa varias fechas con comas."
                    id="habit-calendar-dates"
                    label="Fechas elegidas"
                    onChange={(event) =>
                      updateCalendarSchedule({
                        dates: event.target.value
                          .split(',')
                          .map((date) => date.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="2026-09-10, 2026-09-15"
                    value={(calendarSchedule.dates ?? []).join(', ')}
                  />
                ) : null}
              </>
            ) : null}
          </>
        ) : null}
      </div>

      <SheetFooter>
        {previousStep ? (
          <Button
            className="mr-auto"
            disabled={isLoading}
            onClick={() => setStep(previousStep.value)}
            variant="ghost"
          >
            Anterior
          </Button>
        ) : (
          <Button
            className="mr-auto"
            disabled={isLoading}
            onClick={onCancel}
            variant="ghost"
          >
            Cancelar
          </Button>
        )}
        {nextStep ? (
          <Button
            onClick={() => setStep(nextStep.value)}
            variant={isEditing ? 'secondary' : 'primary'}
          >
            Siguiente
          </Button>
        ) : null}
        {canSaveNow ? (
          <Button isLoading={isLoading} loadingLabel="Guardando…" type="submit">
            {mode === 'future'
              ? 'Guardar regla futura'
              : (submitLabel ?? (habit ? 'Guardar cambios' : 'Guardar hábito'))}
          </Button>
        ) : null}
      </SheetFooter>
    </form>
  )
}
