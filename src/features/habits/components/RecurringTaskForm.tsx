import { useState } from 'react'
import type { PersonalGroup, RecurringTask, Subject } from '../../../types/domain.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { ColorField } from '../../../components/ui/ColorField.tsx'
import { SwitchField, TextAreaField, TextField } from '../../../components/ui/FormField.tsx'
import { SheetFooter } from '../../../components/ui/Sheet.tsx'
import { getLocalDateKey, shiftDateKey } from '../../../lib/dates/dateUtils.ts'
import {
  recurringTaskInputSchema,
  recurringTaskScheduleVersionInputSchema,
  type RecurringTaskInput,
  type RecurringTaskScheduleVersionInput,
} from '../../../services/habitValidation.ts'
import { describeSchedule } from '../utils/habitRecurrence.ts'
import { RelationField } from './RelationField.tsx'
import { ScheduleFields } from './ScheduleFields.tsx'

interface RecurringTaskFormProps {
  task?: RecurringTask | null
  isLoading: boolean
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  subjects: Pick<Subject, 'id' | 'name'>[]
  onCancel: () => void
  onSubmit: (input: RecurringTaskInput) => Promise<void>
  onSubmitFuture?: (input: RecurringTaskScheduleVersionInput) => Promise<void>
  mode?: 'task' | 'future'
}

function defaultInput(task?: RecurringTask | null): RecurringTaskInput {
  if (task) {
    return {
      calendarEnabled: task.calendarEnabled,
      color: task.color,
      description: task.description,
      dueTime: task.dueTime,
      durationMinutes: task.durationMinutes,
      endDate: task.endDate,
      nextDueDate: task.nextDueDate,
      personalGroupId: task.personalGroupId,
      schedule: task.schedule,
      startDate: task.startDate,
      status: task.status,
      subjectId: task.subjectId,
      title: task.title,
    }
  }

  const today = getLocalDateKey(new Date().toISOString())
  return {
    calendarEnabled: false,
    color: null,
    description: null,
    dueTime: null,
    durationMinutes: null,
    endDate: null,
    nextDueDate: today,
    personalGroupId: null,
    schedule: {
      anchorDate: null,
      dayOfMonth: null,
      interval: 1,
      unit: 'day',
      weekdays: [],
    },
    startDate: today,
    status: 'active',
    subjectId: null,
    title: '',
  }
}

function getFieldErrors(input: RecurringTaskInput): Record<string, string> {
  const result = recurringTaskInputSchema.safeParse(input)
  if (result.success) return {}
  return result.error.issues.reduce<Record<string, string>>((errors, issue) => {
    const field = issue.path[0]
    if (typeof field === 'string' && !errors[field]) errors[field] = issue.message
    return errors
  }, {})
}

function getVersionFieldErrors(
  input: RecurringTaskScheduleVersionInput,
): Record<string, string> {
  const result = recurringTaskScheduleVersionInputSchema.safeParse(input)
  if (result.success) return {}
  return result.error.issues.reduce<Record<string, string>>((errors, issue) => {
    const field = issue.path[0]
    if (typeof field === 'string' && !errors[field]) errors[field] = issue.message
    return errors
  }, {})
}

export function RecurringTaskForm({
  task,
  isLoading,
  personalGroups,
  subjects,
  onCancel,
  onSubmit,
  onSubmitFuture,
  mode = 'task',
}: RecurringTaskFormProps) {
  const [draft, setDraft] = useState<RecurringTaskInput>(() => defaultInput(task))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const minimumFutureDate = (() => {
    const tomorrow = shiftDateKey(getLocalDateKey(new Date().toISOString()), 1)
    return task?.startDate && task.startDate > tomorrow ? task.startDate : tomorrow
  })()
  const [effectiveFrom, setEffectiveFrom] = useState(minimumFutureDate)

  const update = <K extends keyof RecurringTaskInput>(
    field: K,
    value: RecurringTaskInput[K],
  ) => {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => {
      const next = { ...current }
      delete next[field as string]
      return next
    })
  }

  const save = async () => {
    if (mode === 'future') {
      const futureInput: RecurringTaskScheduleVersionInput = {
        effectiveFrom,
        recurringTaskId: task?.id ?? '',
        schedule: draft.schedule,
      }
      const nextErrors = getVersionFieldErrors(futureInput)
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors)
        return
      }
      await onSubmitFuture?.(futureInput)
      return
    }

    const nextErrors = getFieldErrors(draft)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }
    await onSubmit(draft)
  }

  return (
    <form
      aria-busy={isLoading}
      className="space-y-5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <p
        className="rounded-control bg-surface-subtle px-3.5 py-2.5 text-sm leading-6 text-ink-muted"
        role="status"
      >
        {draft.title.trim() || 'Nueva tarea'}:{' '}
        {describeSchedule(draft.schedule as RecurringTask['schedule']).toLocaleLowerCase('es')}
      </p>

      {mode === 'future' ? (
        <TextField
          error={errors.effectiveFrom}
          hint="La próxima fecha y el historial anterior se mantienen."
          id="task-effective-from"
          label="Aplicar desde"
          min={minimumFutureDate}
          onChange={(event) => {
            setEffectiveFrom(event.target.value)
            setErrors({})
          }}
          required
          type="date"
          value={effectiveFrom}
        />
      ) : (
        <>
          <TextField
            autoComplete="off"
            data-initial-focus
            error={errors.title}
            id="task-title"
            label="Título"
            onChange={(event) => update('title', event.target.value)}
            placeholder="Regar las plantas, pagar el arriendo…"
            required
            value={draft.title}
          />
          <RelationField
            id="task-relation"
            onChange={({ personalGroupId, subjectId }) => {
              update('subjectId', subjectId)
              update('personalGroupId', personalGroupId)
            }}
            personalGroups={personalGroups}
            subjects={subjects}
            value={draft}
          />
        </>
      )}

      <ScheduleFields
        error={errors.schedule}
        idPrefix="task"
        onChange={(schedule) => update('schedule', schedule)}
        schedule={draft.schedule}
        startDate={draft.startDate}
      />

      {mode !== 'future' ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TextField
              error={errors.startDate}
              id="task-start-date"
              label="Fecha de inicio"
              onChange={(event) => update('startDate', event.target.value)}
              required
              type="date"
              value={draft.startDate}
            />
            <TextField
              error={errors.nextDueDate}
              id="task-next-date"
              label="Próxima fecha"
              onChange={(event) => update('nextDueDate', event.target.value)}
              required
              type="date"
              value={draft.nextDueDate}
            />
            <TextField
              id="task-due-time"
              label="Hora"
              onChange={(event) => update('dueTime', event.target.value || null)}
              optional
              type="time"
              value={draft.dueTime ?? ''}
            />
            <TextField
              error={errors.durationMinutes}
              id="task-duration"
              label="Minutos"
              min="1"
              onChange={(event) =>
                update(
                  'durationMinutes',
                  event.target.value ? Number(event.target.value) : null,
                )
              }
              optional
              type="number"
              value={draft.durationMinutes ?? ''}
            />
            <TextField
              error={errors.endDate}
              id="task-end-date"
              label="Fecha final"
              onChange={(event) => update('endDate', event.target.value || null)}
              optional
              type="date"
              value={draft.endDate ?? ''}
            />
          </div>
          <TextAreaField
            error={errors.description}
            id="task-description"
            label="Descripción"
            onChange={(event) => update('description', event.target.value || null)}
            optional
            value={draft.description ?? ''}
          />
          <ColorField
            allowsNone
            error={errors.color}
            id="task-color"
            label="Color"
            onChange={(color) => update('color', color)}
            value={draft.color ?? null}
          />
          <div className="border-t border-border pt-2">
            <SwitchField
              checked={draft.calendarEnabled}
              id="task-calendar-enabled"
              label="Mostrar en el calendario"
              onChange={(event) => update('calendarEnabled', event.target.checked)}
            />
            <SwitchField
              checked={draft.status === 'paused'}
              id="task-paused"
              label="Pausar tarea"
              onChange={(event) =>
                update('status', event.target.checked ? 'paused' : 'active')
              }
            />
          </div>
        </>
      ) : null}

      <SheetFooter>
        <Button disabled={isLoading} onClick={onCancel} variant="ghost">
          Cancelar
        </Button>
        <Button isLoading={isLoading} loadingLabel="Guardando…" type="submit">
          {mode === 'future'
            ? 'Guardar regla futura'
            : task
              ? 'Guardar cambios'
              : 'Guardar tarea'}
        </Button>
      </SheetFooter>
    </form>
  )
}
