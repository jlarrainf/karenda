import { useState } from 'react'
import { useForm, useWatch, type FieldErrors } from 'react-hook-form'
import type {
  CalendarEvent,
  AcademicActivityType,
  EventKind,
  EventStatus,
  PersonalGroup,
  Subject,
} from '../../../types/domain.ts'
import { eventInputSchema, type EventInput } from '../../../services/validation.ts'
import { Button } from '../../../components/ui/Button.tsx'
import {
  SelectField,
  SwitchField,
  TextAreaField,
  TextField,
} from '../../../components/ui/FormField.tsx'
import { Icon } from '../../../components/ui/Icon.tsx'
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx'
import { SheetFooter } from '../../../components/ui/Sheet.tsx'

export interface EventSchedulePreset {
  endDate?: string
  endTime?: string
  isAllDay?: boolean
  startDate: string
  startTime?: string
}

interface EventFormProps {
  event?: CalendarEvent | null
  heading?: string
  initialInput?: EventInput | null
  isLoading: boolean
  kind: EventKind
  onCancel: () => void
  onKindChange?: (kind: EventKind) => void
  onSubmit: (input: EventInput) => Promise<void>
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  /** Date and time suggested when creating from a day or a time slot. */
  schedulePreset?: EventSchedulePreset | null
  subjects: Pick<Subject, 'abbreviation' | 'id' | 'name'>[]
  submitLabel?: string
}

interface EventFormValues {
  academicActivityType: AcademicActivityType | ''
  allowsLateSubmission: boolean
  description: string
  endDate: string
  endTime: string
  isAllDay: boolean
  lateSubmissionDays: string
  lateSubmissionPenaltyDescription: string
  location: string
  personalGroupId: string
  startDate: string
  startTime: string
  status: EventStatus
  subjectId: string
  title: string
}

const eventFieldOrder: (keyof EventFormValues)[] = [
  'title',
  'subjectId',
  'startDate',
  'startTime',
  'endDate',
  'endTime',
  'location',
  'description',
  'academicActivityType',
  'lateSubmissionDays',
  'lateSubmissionPenaltyDescription',
  'status',
]
const advancedFields: (keyof EventFormValues)[] = [
  'academicActivityType',
  'lateSubmissionDays',
  'lateSubmissionPenaltyDescription',
  'status',
]
const eventKindOptions: { label: string; value: EventKind }[] = [
  { label: 'Académico', value: 'academic' },
  { label: 'Personal', value: 'personal' },
]

function padDatePart(value: number): string {
  return String(value).padStart(2, '0')
}

function getDateTimeParts(
  value: string | null,
  isAllDay: boolean,
): { date: string; time: string } {
  if (!value) {
    return { date: '', time: '' }
  }

  if (isAllDay) {
    return { date: value.slice(0, 10), time: '' }
  }

  const parsed = new Date(value)

  if (Number.isNaN(parsed.getTime())) {
    return { date: value.slice(0, 10), time: '' }
  }

  return {
    date: `${parsed.getFullYear()}-${padDatePart(parsed.getMonth() + 1)}-${padDatePart(parsed.getDate())}`,
    time: `${padDatePart(parsed.getHours())}:${padDatePart(parsed.getMinutes())}`,
  }
}

function getDefaultValues(
  event?: CalendarEvent | null,
  initialInput?: EventInput | null,
  schedulePreset?: EventSchedulePreset | null,
): EventFormValues {
  const source = event ?? initialInput

  if (!source) {
    return {
      academicActivityType: '',
      allowsLateSubmission: false,
      description: '',
      endDate: schedulePreset?.endDate ?? '',
      endTime: schedulePreset?.endTime ?? '',
      isAllDay: schedulePreset?.isAllDay ?? false,
      lateSubmissionDays: '',
      lateSubmissionPenaltyDescription: '',
      location: '',
      personalGroupId: '',
      startDate: schedulePreset?.startDate ?? '',
      startTime: schedulePreset?.startTime ?? '',
      status: 'pending',
      subjectId: '',
      title: '',
    }
  }

  const isAllDay = source.isAllDay ?? false
  const start = getDateTimeParts(source.startAt, isAllDay)
  const end = getDateTimeParts(source.endAt ?? null, isAllDay)

  return {
    academicActivityType: source.academicActivityType ?? '',
    allowsLateSubmission:
      source.kind === 'academic' && source.lateSubmissionDays != null,
    description: source.description ?? '',
    endDate: end.date,
    endTime: end.time,
    isAllDay,
    lateSubmissionDays: source.lateSubmissionDays?.toString() ?? '',
    lateSubmissionPenaltyDescription:
      source.lateSubmissionPenaltyDescription ?? '',
    location: source.location ?? '',
    personalGroupId: source.personalGroupId ?? '',
    startDate: start.date,
    startTime: start.time,
    status: source.status ?? 'pending',
    subjectId: source.subjectId ?? '',
    title: source.title,
  }
}

function usesAdvancedOptions(values: EventFormValues): boolean {
  return (
    values.academicActivityType !== '' ||
    values.allowsLateSubmission ||
    values.status === 'completed'
  )
}

function combineDateTime(date: string, time: string): string {
  if (!date) {
    return ''
  }

  return time ? `${date}T${time}` : date
}

function getInputFieldForIssue(
  path: PropertyKey[],
  values: EventFormValues,
): keyof EventFormValues | null {
  const field = path[0]

  if (
    field === 'title' ||
    field === 'subjectId' ||
    field === 'status' ||
    field === 'location' ||
    field === 'description' ||
    field === 'academicActivityType' ||
    field === 'lateSubmissionDays' ||
    field === 'lateSubmissionPenaltyDescription'
  ) {
    return field
  }

  if (field === 'startAt') {
    return values.isAllDay || !values.startDate ? 'startDate' : 'startTime'
  }

  if (field === 'endAt') {
    return values.isAllDay || !values.endDate ? 'endDate' : 'endTime'
  }

  return null
}

function getEventInput(values: EventFormValues, kind: EventKind): EventInput {
  const isAcademic = kind === 'academic'
  const hasEndValue = Boolean(values.endDate || values.endTime)

  return {
    academicActivityType: isAcademic ? values.academicActivityType || null : null,
    description: values.description || null,
    endAt: hasEndValue
      ? values.isAllDay
        ? values.endDate
        : combineDateTime(values.endDate || values.startDate, values.endTime)
      : null,
    isAllDay: values.isAllDay,
    lateSubmissionDays:
      isAcademic && values.allowsLateSubmission
        ? Number(values.lateSubmissionDays)
        : null,
    lateSubmissionPenaltyDescription:
      isAcademic && values.allowsLateSubmission
        ? values.lateSubmissionPenaltyDescription || null
        : null,
    kind,
    location: values.location || null,
    personalGroupId: isAcademic ? null : values.personalGroupId || null,
    startAt: values.isAllDay
      ? values.startDate
      : combineDateTime(values.startDate, values.startTime),
    status: values.status,
    subjectId: isAcademic ? values.subjectId || null : null,
    title: values.title,
  }
}

export function EventForm({
  event = null,
  heading,
  initialInput = null,
  isLoading,
  kind,
  onCancel,
  onKindChange,
  onSubmit,
  personalGroups,
  schedulePreset = null,
  subjects,
  submitLabel,
}: EventFormProps) {
  const isAcademic = kind === 'academic'
  const isCreating = !event && !initialInput
  const [defaultValues] = useState(() =>
    getDefaultValues(event, initialInput, schedulePreset),
  )
  const [showsAdvanced, setShowsAdvanced] = useState(() =>
    usesAdvancedOptions(defaultValues),
  )
  const {
    control,
    register: registerField,
    handleSubmit,
    clearErrors,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<EventFormValues>({
    defaultValues,
    mode: 'onBlur',
  })
  const isAllDay = useWatch({ control, name: 'isAllDay' })
  const allowsLateSubmission = useWatch({
    control,
    name: 'allowsLateSubmission',
  })

  const showErrors = (fields: (keyof EventFormValues)[]) => {
    const firstField = eventFieldOrder.find((field) => fields.includes(field))
    if (!firstField) return

    if (advancedFields.includes(firstField)) setShowsAdvanced(true)
    // Advanced fields are focusable only after their section is rendered open.
    window.setTimeout(() => setFocus(firstField), 0)
  }

  const handleInvalid = (formErrors: FieldErrors<EventFormValues>) =>
    showErrors(Object.keys(formErrors) as (keyof EventFormValues)[])

  const handleFormSubmit = async (values: EventFormValues) => {
    clearErrors()

    if (isAcademic && values.allowsLateSubmission) {
      const lateSubmissionDays = Number(values.lateSubmissionDays)

      if (!Number.isSafeInteger(lateSubmissionDays) || lateSubmissionDays < 1) {
        setError('lateSubmissionDays', {
          message: 'Indica un número entero positivo de días corridos.',
          type: 'manual',
        })
        showErrors(['lateSubmissionDays'])
        return
      }
    }

    if (!values.isAllDay && values.endDate && !values.endTime) {
      setError('endTime', {
        message: 'Indica la hora de término o deja la fecha vacía.',
        type: 'manual',
      })
      showErrors(['endTime'])
      return
    }

    const parsed = eventInputSchema.safeParse(getEventInput(values, kind))

    if (!parsed.success) {
      const invalidFields: (keyof EventFormValues)[] = []

      for (const issue of parsed.error.issues) {
        const field = getInputFieldForIssue(issue.path, values)

        if (field) {
          invalidFields.push(field)
          setError(field, { message: issue.message, type: 'manual' })
        }
      }
      showErrors(invalidFields)
      return
    }

    await onSubmit(parsed.data)
  }

  return (
    <form
      aria-busy={isLoading}
      className="space-y-5"
      noValidate
      onSubmit={(event) => void handleSubmit(handleFormSubmit, handleInvalid)(event)}
    >
      {heading ? <h3 className="text-base font-semibold text-ink">{heading}</h3> : null}

      {isCreating && onKindChange ? (
        <SegmentedControl
          label="Tipo de evento"
          onChange={onKindChange}
          options={eventKindOptions}
          stretch
          value={kind}
        />
      ) : null}

      <TextField
        autoComplete="off"
        data-initial-focus
        error={errors.title?.message}
        id="event-title"
        label="Título"
        maxLength={240}
        placeholder={isAcademic ? 'Prueba 2, entrega del informe…' : 'Cita médica, cumpleaños…'}
        required
        {...registerField('title')}
      />

      {isAcademic ? (
        <SelectField
          error={errors.subjectId?.message}
          hint={
            subjects.length === 0
              ? 'Todavía no tienes asignaturas. Créalas en Asignaturas o elige Personal.'
              : undefined
          }
          id="event-subject"
          label="Asignatura"
          required
          {...registerField('subjectId')}
        >
          <option value="">Selecciona una asignatura</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name} ({subject.abbreviation})
            </option>
          ))}
        </SelectField>
      ) : (
        <SelectField
          id="event-personal-group"
          label="Grupo personal"
          optional
          {...registerField('personalGroupId')}
        >
          <option value="">Sin grupo personal</option>
          {personalGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </SelectField>
      )}

      <fieldset className="space-y-3 border-t border-border pt-3">
        <legend className="sr-only">Cuándo</legend>
        <SwitchField
          id="event-all-day"
          label="Todo el día"
          {...registerField('isAllDay')}
        />
        <div
          className={
            isAllDay
              ? 'grid gap-3 sm:grid-cols-2'
              : 'grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3'
          }
        >
          <TextField
            error={errors.startDate?.message}
            id="event-start-date"
            label="Fecha de inicio"
            required
            type="date"
            {...registerField('startDate')}
          />
          {!isAllDay ? (
            <TextField
              error={errors.startTime?.message}
              id="event-start-time"
              label="Hora de inicio"
              required
              type="time"
              {...registerField('startTime')}
            />
          ) : null}
          <TextField
            error={errors.endDate?.message}
            id="event-end-date"
            label="Fecha de término"
            type="date"
            {...registerField('endDate')}
          />
          {!isAllDay ? (
            <TextField
              error={errors.endTime?.message}
              id="event-end-time"
              label="Hora de término"
              type="time"
              {...registerField('endTime')}
            />
          ) : null}
        </div>
        <p className="text-[0.8125rem] leading-5 text-ink-muted">
          {isAllDay
            ? 'El término es opcional; úsalo si dura varios días.'
            : 'El término es opcional. Sin fecha, se usa la de inicio.'}
        </p>
      </fieldset>

      <div className="space-y-5 border-t border-border pt-5">
        <TextField
          autoComplete="off"
          error={errors.location?.message}
          id="event-location"
          label="Lugar"
          maxLength={240}
          optional
          {...registerField('location')}
        />
        <TextAreaField
          error={errors.description?.message}
          id="event-description"
          label="Descripción"
          maxLength={5000}
          optional
          {...registerField('description')}
        />
      </div>

      <div className="border-t border-border pt-2">
        <button
          aria-controls="event-advanced-options"
          aria-expanded={showsAdvanced}
          className="flex min-h-11 w-full items-center justify-between rounded-control text-sm font-medium text-ink"
          onClick={() => setShowsAdvanced((isShown) => !isShown)}
          type="button"
        >
          Más opciones
          <Icon
            className={`size-5 text-ink-muted transition-transform duration-state ${showsAdvanced ? 'rotate-180' : ''}`}
            name="chevronDown"
          />
        </button>
        <div
          className="space-y-5 pb-1 pt-3"
          hidden={!showsAdvanced}
          id="event-advanced-options"
        >
          {isAcademic ? (
            <SelectField
              error={errors.academicActivityType?.message}
              id="event-academic-activity-type"
              label="Tipo de actividad"
              optional
              {...registerField('academicActivityType')}
            >
              <option value="">Sin categoría</option>
              <option value="control">Control</option>
              <option value="assignment">Tarea</option>
              <option value="activity">Actividad</option>
              <option value="project">Proyecto</option>
              <option value="submission">Entrega</option>
              <option value="test">Prueba</option>
              <option value="exam">Examen</option>
              <option value="seminar">Seminario</option>
            </SelectField>
          ) : null}
          <SelectField
            error={errors.status?.message}
            id="event-status"
            label="Estado"
            {...registerField('status')}
          >
            <option value="pending">Pendiente</option>
            <option value="completed">Completado</option>
          </SelectField>
          {isAcademic ? (
            <fieldset className="space-y-4">
              <legend className="sr-only">Entrega atrasada</legend>
              <SwitchField
                hint="Guarda cuántos días extra tienes y qué descuento se aplica."
                id="event-allows-late-submission"
                label="Permitir entrega atrasada"
                {...registerField('allowsLateSubmission')}
              />
              {allowsLateSubmission ? (
                <>
                  <TextField
                    error={errors.lateSubmissionDays?.message}
                    id="event-late-submission-days"
                    inputMode="numeric"
                    label="Días corridos de atraso"
                    min="1"
                    required
                    step="1"
                    type="number"
                    {...registerField('lateSubmissionDays')}
                  />
                  <TextAreaField
                    error={errors.lateSubmissionPenaltyDescription?.message}
                    id="event-late-submission-penalty"
                    label="Condición o descuento por atraso"
                    maxLength={1000}
                    optional
                    placeholder="Se descuenta 1 punto por día."
                    {...registerField('lateSubmissionPenaltyDescription')}
                  />
                </>
              ) : null}
            </fieldset>
          ) : null}
        </div>
      </div>

      <SheetFooter>
        <Button disabled={isLoading} onClick={onCancel} variant="ghost">
          Cancelar
        </Button>
        <Button isLoading={isLoading} loadingLabel="Guardando…" type="submit">
          {submitLabel ?? (event ? 'Guardar cambios' : 'Guardar evento')}
        </Button>
      </SheetFooter>
    </form>
  )
}
