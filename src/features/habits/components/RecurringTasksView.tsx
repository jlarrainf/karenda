import { useEffect, useState } from 'react'
import { ActionMenu, type ActionMenuItem } from '../../../components/ui/ActionMenu.tsx'
import { Button } from '../../../components/ui/Button.tsx'
import { CheckTile } from '../../../components/ui/CheckTile.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { Disclosure } from '../../../components/ui/Disclosure.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { SwitchField, TextField } from '../../../components/ui/FormField.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { Sheet, SheetFooter } from '../../../components/ui/Sheet.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import { formatDate, getTodayKey } from '../../../lib/dates/dateLabels.ts'
import { shiftDateKey } from '../../../lib/dates/dateUtils.ts'
import type {
  RecurringTaskInput,
  RecurringTaskScheduleVersionInput,
} from '../../../services/habitValidation.ts'
import { useRecurringTaskStore } from '../../../stores/recurringTaskStore.ts'
import type { PersonalGroup, RecurringTask, Subject } from '../../../types/domain.ts'
import { describeSchedule } from '../utils/habitRecurrence.ts'
import { RecurringTaskForm } from './RecurringTaskForm.tsx'

type OpenForm = { mode: 'future' | 'task'; task: RecurringTask | null }

interface RecurringTasksViewProps {
  isCreating: boolean
  onCreatingChange: (isCreating: boolean) => void
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  subjects: Pick<Subject, 'id' | 'name'>[]
}

function getDueLabel(task: RecurringTask, today: string): string {
  if (task.status === 'archived') return 'Archivada'
  if (task.status === 'paused') return 'Pausada'
  if (task.nextDueDate < today) {
    return `Vencida desde el ${formatDate(task.nextDueDate, { weekday: false })}`
  }
  if (task.nextDueDate === today) return 'Vence hoy'
  if (task.nextDueDate === shiftDateKey(today, 1)) return 'Vence mañana'
  return `Vence el ${formatDate(task.nextDueDate)}`
}

export function RecurringTasksView({
  isCreating,
  onCreatingChange,
  personalGroups,
  subjects,
}: RecurringTasksViewProps) {
  const tasks = useRecurringTaskStore((state) => state.tasks)
  const occurrences = useRecurringTaskStore((state) => state.occurrences)
  const isLoaded = useRecurringTaskStore((state) => state.isLoaded)
  const isSaving = useRecurringTaskStore((state) => state.isSaving)
  const error = useRecurringTaskStore((state) => state.error)
  const includeArchived = useRecurringTaskStore((state) => state.includeArchived)
  const load = useRecurringTaskStore((state) => state.load)
  const completeTask = useRecurringTaskStore((state) => state.completeTask)
  const rescheduleTask = useRecurringTaskStore((state) => state.rescheduleTask)
  const createTask = useRecurringTaskStore((state) => state.createTask)
  const updateTask = useRecurringTaskStore((state) => state.updateTask)
  const updateScheduleVersion = useRecurringTaskStore(
    (state) => state.updateScheduleVersion,
  )
  const updateLifecycle = useRecurringTaskStore((state) => state.updateLifecycle)
  const setIncludeArchived = useRecurringTaskStore((state) => state.setIncludeArchived)
  const clearError = useRecurringTaskStore((state) => state.clearError)
  const [editing, setEditing] = useState<OpenForm | null>(null)
  const [rescheduling, setRescheduling] = useState<RecurringTask | null>(null)
  const [rescheduledDate, setRescheduledDate] = useState('')
  const [taskToArchive, setTaskToArchive] = useState<RecurringTask | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const today = getTodayKey()
  const openForm: OpenForm | null = isCreating ? { mode: 'task', task: null } : editing
  const isDialogOpen = Boolean(openForm || rescheduling || taskToArchive)
  const sortedTasks = [...tasks].sort(
    (left, right) =>
      Number(left.status !== 'active') - Number(right.status !== 'active') ||
      left.nextDueDate.localeCompare(right.nextDueDate),
  )

  useEffect(() => {
    void load()
  }, [load])

  const closeForm = () => {
    clearError()
    setEditing(null)
    onCreatingChange(false)
  }
  const saveTask = async (input: RecurringTaskInput) => {
    const saved = openForm?.task
      ? await updateTask(openForm.task.id, input)
      : await createTask(input)
    if (saved) closeForm()
  }
  const saveFutureRule = async (input: RecurringTaskScheduleVersionInput) => {
    if (await updateScheduleVersion(input)) closeForm()
  }
  const complete = async (task: RecurringTask) => {
    setMessage(null)
    const updatedTask = await completeTask(task.id, task.nextDueDate)
    if (!updatedTask) return
    setMessage(
      updatedTask.status === 'archived'
        ? `«${task.title}» quedó completada y no se repite más.`
        : `«${task.title}» quedó completada. Vuelve el ${formatDate(updatedTask.nextDueDate)}.`,
    )
  }
  const reschedule = async () => {
    if (!rescheduling || !rescheduledDate) return
    const saved = await rescheduleTask(
      rescheduling.id,
      rescheduling.nextDueDate,
      rescheduledDate,
    )
    if (saved) setRescheduling(null)
  }

  const getMenuItems = (task: RecurringTask): ActionMenuItem[] => [
    ...(task.status === 'active'
      ? [
          {
            icon: 'calendar' as const,
            label: 'Reprogramar',
            onSelect: () => {
              clearError()
              setRescheduling(task)
              setRescheduledDate(shiftDateKey(task.nextDueDate, 1))
            },
          },
        ]
      : []),
    { icon: 'edit', label: 'Editar', onSelect: () => setEditing({ mode: 'task', task }) },
    ...(task.status === 'archived'
      ? []
      : [
          {
            icon: 'repeat' as const,
            label: 'Cambiar regla futura',
            onSelect: () => setEditing({ mode: 'future', task }),
          },
        ]),
    task.status === 'active'
      ? {
          icon: 'pause',
          label: 'Pausar',
          onSelect: () => void updateLifecycle(task.id, 'paused'),
        }
      : {
          icon: 'play',
          label: 'Reanudar',
          onSelect: () => void updateLifecycle(task.id, 'active'),
        },
    ...(task.status === 'archived'
      ? []
      : [
          {
            icon: 'archive' as const,
            label: 'Archivar',
            onSelect: () => {
              clearError()
              setTaskToArchive(task)
            },
          },
        ]),
  ]

  const renderTasks = () => {
    if (!isLoaded) {
      return error ? (
        <EmptyState
          action={
            <Button onClick={() => void load(true)} variant="secondary">
              Intentar nuevamente
            </Button>
          }
          description={error}
          title="No pudimos cargar tus tareas"
        />
      ) : (
        <SkeletonRows label="Cargando tareas recurrentes" />
      )
    }

    if (tasks.length === 0) {
      return (
        <EmptyState
          action={
            <Button icon="plus" onClick={() => onCreatingChange(true)}>
              Nueva tarea
            </Button>
          }
          description="Sirven para lo que vuelve cada cierto tiempo y espera hasta que lo hagas, como pagar una cuenta."
          title="No tienes tareas recurrentes"
        />
      )
    }

    return (
      <ul className="divide-y divide-border">
        {sortedTasks.map((task) => {
          const isOverdue = task.status === 'active' && task.nextDueDate < today

          return (
            <li className="flex items-center gap-1 px-2 py-2.5 sm:gap-2 sm:px-3" key={task.id}>
              <CheckTile
                isOutlined
                color={task.color ?? NEUTRAL_ITEM_COLOR}
                disabled={isSaving || task.status !== 'active'}
                label={`Completar ${task.title}`}
                mark={null}
                onClick={() => void complete(task)}
              />
              <div className="min-w-0 flex-1 py-1">
                <h2 className="break-words text-[0.9375rem] font-medium leading-6 text-ink">
                  {task.title}
                </h2>
                <p className="text-[0.8125rem] leading-5 text-ink-muted">
                  <span className={isOverdue ? 'font-medium text-danger' : 'text-ink'}>
                    {getDueLabel(task, today)}
                    {task.dueTime ? `, ${task.dueTime.slice(0, 5)}` : ''}
                  </span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  {describeSchedule(task.schedule)}
                </p>
              </div>
              <ActionMenu items={getMenuItems(task)} label={`Acciones de ${task.title}`} />
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <p className="text-sm leading-6 text-ink-muted">
          Cada tarea espera hasta que la completes y luego vuelve en su próxima fecha.
        </p>
        <div className="w-full sm:w-auto">
          <SwitchField
            checked={includeArchived}
            id="tasks-include-archived"
            label="Incluir archivadas"
            onChange={(event) => {
              setIncludeArchived(event.target.checked)
              void load(true)
            }}
          />
        </div>
      </div>
      {message ? <Notice tone="success">{message}</Notice> : null}
      {error && isLoaded && !isDialogOpen ? <Notice tone="danger">{error}</Notice> : null}
      <div className="overflow-hidden rounded-panel border border-border bg-surface">
        {renderTasks()}
      </div>
      {occurrences.length > 0 ? (
        <Disclosure title="Historial de tareas">
          <ul className="divide-y divide-border border-t border-border">
            {occurrences.slice(0, 30).map((occurrence) => {
              const task = tasks.find((item) => item.id === occurrence.recurringTaskId)
              return (
                <li className="px-4 py-3 text-sm leading-6 sm:px-5" key={occurrence.id}>
                  <span className="block text-ink">
                    {task?.title ?? 'Tarea no disponible'}
                  </span>
                  <span className="block text-[0.8125rem] leading-5 text-ink-muted">
                    {occurrence.status === 'completed'
                      ? `Completada la del ${formatDate(occurrence.dueDate, { weekday: false })}`
                      : `Del ${formatDate(occurrence.dueDate, { weekday: false })}, reprogramada ${occurrence.rescheduledTo ? `para el ${formatDate(occurrence.rescheduledTo, { weekday: false })}` : 'para otra fecha'}`}
                  </span>
                </li>
              )
            })}
          </ul>
        </Disclosure>
      ) : null}

      {openForm ? (
        <Sheet
          onClose={closeForm}
          title={
            openForm.mode === 'future'
              ? 'Cambiar regla futura'
              : openForm.task
                ? 'Editar tarea recurrente'
                : 'Nueva tarea recurrente'
          }
        >
          {error ? (
            <Notice className="mb-5" tone="danger">
              {error}
            </Notice>
          ) : null}
          <RecurringTaskForm
            isLoading={isSaving}
            key={`${openForm.mode}-${openForm.task?.id ?? 'new'}`}
            mode={openForm.mode}
            onCancel={closeForm}
            onSubmit={saveTask}
            onSubmitFuture={saveFutureRule}
            personalGroups={personalGroups}
            subjects={subjects}
            task={openForm.task}
          />
        </Sheet>
      ) : null}
      {rescheduling ? (
        <Sheet onClose={() => setRescheduling(null)} title={`Reprogramar ${rescheduling.title}`}>
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault()
              void reschedule()
            }}
          >
            {error ? <Notice tone="danger">{error}</Notice> : null}
            <TextField
              data-initial-focus
              hint={`Ahora vence el ${formatDate(rescheduling.nextDueDate)}. La regla de repetición no cambia.`}
              id="task-reschedule-date"
              label="Nueva fecha"
              onChange={(event) => setRescheduledDate(event.target.value)}
              required
              type="date"
              value={rescheduledDate}
            />
            <SheetFooter>
              <Button
                disabled={isSaving}
                onClick={() => setRescheduling(null)}
                variant="ghost"
              >
                Cancelar
              </Button>
              <Button disabled={!rescheduledDate} isLoading={isSaving} type="submit">
                Guardar fecha
              </Button>
            </SheetFooter>
          </form>
        </Sheet>
      ) : null}
      <ConfirmDialog
        confirmLabel="Archivar tarea"
        description="La tarea dejará de aparecer en la lista activa, pero conservará su historial. Puedes reanudarla cuando quieras."
        error={taskToArchive ? error : null}
        isLoading={isSaving}
        loadingLabel="Archivando…"
        onCancel={() => {
          clearError()
          setTaskToArchive(null)
        }}
        onConfirm={async () => {
          if (taskToArchive && (await updateLifecycle(taskToArchive.id, 'archived'))) {
            setTaskToArchive(null)
          }
        }}
        open={taskToArchive !== null}
        title={`¿Archivar ${taskToArchive?.title ?? 'esta tarea'}?`}
        tone="primary"
      />
    </>
  )
}
