import { useEffect, useState, type ReactNode } from 'react'
import type { CalendarEvent, PersonalGroup, Subject } from '../../../types/domain.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { Icon, type IconName } from '../../../components/ui/Icon.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { Sheet, SheetFooter } from '../../../components/ui/Sheet.tsx'
import { capitalizeFirst, formatDate, formatTime } from '../../../lib/dates/dateLabels.ts'
import { getLocalDateKey } from '../../../lib/dates/dateUtils.ts'
import { getCanvasEventSource } from '../../../services/canvasService.ts'
import type { CanvasEventSource } from '../../../types/canvas.ts'
import { EVENT_STATUS_LABELS } from '../utils/calendarEventMapper.ts'
import { getLateSubmissionDeadline } from '../utils/lateSubmission.ts'

interface EventDetailProps {
  accentColor: string
  event: CalendarEvent
  isLoading?: boolean
  onClose: () => void
  onDelete?: (event: CalendarEvent) => Promise<void>
  onEdit?: (event: CalendarEvent) => void
  onToggleStatus?: (event: CalendarEvent) => Promise<void>
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  subjects: Pick<Subject, 'id' | 'name'>[]
}

const activityLabels = {
  control: 'Control',
  assignment: 'Tarea',
  activity: 'Actividad',
  project: 'Proyecto',
  submission: 'Entrega',
  test: 'Prueba',
  exam: 'Examen',
  seminar: 'Seminario',
  graded_discussion: 'Actividad',
  quiz: 'Prueba',
  oral_assessment: 'Prueba',
  other: 'Actividad',
} as const

interface EventSchedule {
  dates: string
  times: string
}

function getSchedule(event: CalendarEvent): EventSchedule {
  const startKey = getLocalDateKey(event.startAt, event.isAllDay)
  const endKey = event.endAt ? getLocalDateKey(event.endAt, event.isAllDay) : startKey
  const start = capitalizeFirst(formatDate(startKey))

  if (event.isAllDay) {
    return {
      dates: endKey > startKey ? `${start} al ${formatDate(endKey)}` : start,
      times: 'Todo el día',
    }
  }

  if (!event.endAt) return { dates: start, times: formatTime(event.startAt) }

  return endKey > startKey
    ? {
        dates: `${start}, ${formatTime(event.startAt)}`,
        times: `Hasta el ${formatDate(endKey)}, ${formatTime(event.endAt)}`,
      }
    : { dates: start, times: `${formatTime(event.startAt)} – ${formatTime(event.endAt)}` }
}

function formatDeadline(deadline: string, isAllDay: boolean): string {
  const date = formatDate(getLocalDateKey(deadline, isAllDay))
  return isAllDay ? date : `${date}, ${formatTime(deadline)}`
}

interface DetailRowProps {
  children: ReactNode
  icon: IconName
  label: string
  showsLabel?: boolean
}

function DetailRow({ children, icon, label, showsLabel = false }: DetailRowProps) {
  return (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3.5 text-[0.9375rem] leading-6 text-ink">
      <Icon className="mt-0.5 text-ink-subtle" name={icon} />
      <div className="min-w-0">
        <dt className={showsLabel ? 'text-sm text-ink-muted' : 'sr-only'}>{label}</dt>
        <dd className="break-words">{children}</dd>
      </div>
    </div>
  )
}

function getActionError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'No se pudo completar la acción. Inténtalo nuevamente.'
}

export function EventDetail({
  accentColor,
  event,
  isLoading = false,
  onClose,
  onDelete,
  onEdit,
  onToggleStatus,
  personalGroups,
  subjects,
}: EventDetailProps) {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [canvasSourceState, setCanvasSourceState] = useState<{
    eventId: string
    source: CanvasEventSource | null
  } | null>(null)
  const isAcademic = event.kind === 'academic'
  const subjectName = subjects.find((subject) => subject.id === event.subjectId)?.name
  const groupName = personalGroups.find(
    (personalGroup) => personalGroup.id === event.personalGroupId,
  )?.name
  const isCompleted = event.status === 'completed'
  const schedule = getSchedule(event)
  const lateSubmissionDeadline = getLateSubmissionDeadline(event)
  const canvasSource = canvasSourceState?.eventId === event.id
    ? canvasSourceState.source
    : null

  useEffect(() => {
    let active = true
    void getCanvasEventSource(event.id)
      .then((source) => {
        if (active) setCanvasSourceState({ eventId: event.id, source })
      })
      .catch(() => {
        if (active) setCanvasSourceState({ eventId: event.id, source: null })
      })
    return () => {
      active = false
    }
  }, [event.id])

  const handleToggleStatus = async () => {
    if (!onToggleStatus) {
      return
    }

    setActionError(null)

    try {
      await onToggleStatus(event)
    } catch (error) {
      setActionError(getActionError(error))
    }
  }

  const handleDelete = async () => {
    if (!onDelete) {
      return
    }

    setActionError(null)

    try {
      await onDelete(event)
      setIsDeleteDialogOpen(false)
      onClose()
    } catch (error) {
      setActionError(getActionError(error))
    }
  }

  return (
    <>
      <Sheet dismissOnBackdrop onClose={onClose} size="large" title={event.title}>
        <p className="flex items-center gap-2 text-[0.9375rem] leading-6 text-ink-muted">
          <ColorDot color={accentColor} />
          <span>
            {isAcademic
              ? (subjectName ?? 'Asignatura no disponible')
              : (groupName ?? 'Personal, sin grupo')}
          </span>
        </p>

        <dl className="mt-6 space-y-4">
          <DetailRow icon="calendar" label="Cuándo">
            <span className="block">{schedule.dates}</span>
            <span className="block text-ink-muted">{schedule.times}</span>
          </DetailRow>
          {event.location ? (
            <DetailRow icon="mapPin" label="Lugar">
              {event.location}
            </DetailRow>
          ) : null}
          {isAcademic && event.academicActivityType ? (
            <DetailRow icon="subject" label="Tipo de actividad">
              {activityLabels[event.academicActivityType]}
            </DetailRow>
          ) : null}
          <DetailRow icon="check" label="Estado">
            <span className={isCompleted ? 'font-medium text-success' : ''}>
              {EVENT_STATUS_LABELS[event.status]}
            </span>
          </DetailRow>
          {event.lateSubmissionDays !== null ? (
            <DetailRow icon="clock" label="Fecha límite con atraso" showsLabel>
              {lateSubmissionDeadline
                ? `Hasta el ${formatDeadline(lateSubmissionDeadline, event.isAllDay)}`
                : 'No se pudo calcular la fecha límite.'}{' '}
              <span className="text-ink-muted">
                ({event.lateSubmissionDays}{' '}
                {event.lateSubmissionDays === 1 ? 'día corrido' : 'días corridos'})
              </span>
            </DetailRow>
          ) : null}
          {event.lateSubmissionPenaltyDescription ? (
            <DetailRow icon="alert" label="Condición o descuento por atraso" showsLabel>
              <span className="whitespace-pre-wrap">
                {event.lateSubmissionPenaltyDescription}
              </span>
            </DetailRow>
          ) : null}
          {event.description ? (
            <DetailRow icon="text" label="Descripción">
              <span className="whitespace-pre-wrap">{event.description}</span>
            </DetailRow>
          ) : null}
          {canvasSource ? (
            <DetailRow icon="canvas" label="Procedencia">
              Canvas UC
              {canvasSource.sourceUrl ? (
                <a
                  className="ml-2 inline-flex items-center gap-1 font-medium text-brand-strong underline underline-offset-4"
                  href={canvasSource.sourceUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  Abrir elemento original
                </a>
              ) : null}
            </DetailRow>
          ) : null}
        </dl>

        {actionError && !isDeleteDialogOpen ? (
          <Notice className="mt-6" tone="danger">
            {actionError}
          </Notice>
        ) : null}

        {onToggleStatus || onEdit || onDelete ? (
          <SheetFooter>
            {onToggleStatus ? (
              <Button
                className="w-full"
                disabled={isLoading}
                icon={isCompleted ? 'undo' : 'check'}
                onClick={() => void handleToggleStatus()}
                variant={isCompleted ? 'secondary' : 'primary'}
              >
                {isCompleted ? 'Marcar como pendiente' : 'Marcar como completado'}
              </Button>
            ) : null}
            {onEdit ? (
              <Button
                className="flex-1"
                disabled={isLoading}
                icon="edit"
                onClick={() => {
                  onEdit(event)
                  onClose()
                }}
                variant="secondary"
              >
                Editar evento
              </Button>
            ) : null}
            {onDelete ? (
              <Button
                className="flex-1"
                disabled={isLoading}
                icon="trash"
                onClick={() => {
                  setActionError(null)
                  setIsDeleteDialogOpen(true)
                }}
                variant="danger-ghost"
              >
                Eliminar evento
              </Button>
            ) : null}
          </SheetFooter>
        ) : null}
      </Sheet>

      {onDelete ? (
        <ConfirmDialog
          confirmLabel="Eliminar evento"
          description="Esta acción eliminará únicamente este evento y no se puede deshacer."
          error={actionError}
          isLoading={isLoading}
          onCancel={() => setIsDeleteDialogOpen(false)}
          onConfirm={handleDelete}
          open={isDeleteDialogOpen}
          title={`¿Eliminar ${event.title}?`}
        />
      ) : null}
    </>
  )
}
