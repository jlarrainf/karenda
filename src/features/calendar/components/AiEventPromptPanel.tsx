import { useMemo, useState, type FormEvent } from 'react'
import type {
  AiEventAnswer,
  AiEventDraft,
  AiEventQuestionSet,
  AiReviewFlag,
} from '../../../types/aiEvents.ts'
import type { PersonalGroup, Subject } from '../../../types/domain.ts'
import { toAppError } from '../../../services/errors.ts'
import {
  eventInputSchema,
  type EventInput,
} from '../../../services/validation.ts'
import { requestAiEventPlan } from '../../../services/aiEventService.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { TextAreaField } from '../../../components/ui/FormField.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { Sheet, SheetFooter } from '../../../components/ui/Sheet.tsx'
import { formatDate, formatTime } from '../../../lib/dates/dateLabels.ts'
import { getLocalDateKey } from '../../../lib/dates/dateUtils.ts'
import { AiModeSwitch, type AiMode } from '../../ai/components/AiModeSwitch.tsx'
import {
  AiQuestionFields,
  type AiQuestionAnswer,
} from '../../ai/components/AiQuestionFields.tsx'
import { EventForm } from './EventForm.tsx'

const EMPTY_ANSWER: AiQuestionAnswer = {
  noPreference: false,
  optionId: null,
  otherText: '',
}

const reviewFlagLabels: Record<AiReviewFlag, string> = {
  missing_subject: 'Falta asignar una asignatura.',
  unknown_subject: 'No se identificó la asignatura.',
  unknown_personal_group: 'No se identificó el grupo personal.',
  missing_time: 'No se indicó una hora; se propuso todo el día.',
  ambiguous_date: 'La fecha es ambigua.',
  guessed_date: 'La fecha fue inferida a partir del contexto.',
  uncertain_duration: 'La duración o fecha de término necesita revisión.',
  invalid_status: 'El estado no era claro; se dejó como Pendiente.',
  new_subject: 'Se propondrá crear una asignatura nueva.',
  new_personal_group: 'Se propondrá crear un grupo personal nuevo.',
}

export interface AiEventSaveResult {
  created: number
  createdSubjects?: number
  createdGroups?: number
  failedIndexes: number[]
  errorMessage?: string
}

interface AiEventPromptPanelProps {
  onCancel: () => void
  onSave: (drafts: AiEventDraft[]) => Promise<AiEventSaveResult>
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  subjects: Pick<Subject, 'abbreviation' | 'code' | 'id' | 'name'>[]
}

function normalizeGroupName(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
}

function formatDraftDate(input: EventInput): string {
  const isAllDay = input.isAllDay ?? false
  const startKey = getLocalDateKey(input.startAt, isAllDay)
  const endKey = input.endAt ? getLocalDateKey(input.endAt, isAllDay) : startKey
  const start = formatDate(startKey)

  if (isAllDay) {
    return endKey > startKey
      ? `${start} al ${formatDate(endKey)}, todo el día`
      : `${start}, todo el día`
  }

  const startLabel = `${start}, ${formatTime(input.startAt)}`
  if (!input.endAt) return startLabel

  return endKey > startKey
    ? `${startLabel} al ${formatDate(endKey)}, ${formatTime(input.endAt)}`
    : `${startLabel} – ${formatTime(input.endAt)}`
}

function getRelationLabel(
  draft: AiEventDraft,
  subjects: Pick<Subject, 'id' | 'name'>[],
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[],
): string {
  const input = draft.input

  if (input.kind === 'academic') {
    if (draft.newSubjectName) {
      return `Nueva asignatura: ${draft.newSubjectName}`
    }

    return subjects.find((subject) => subject.id === input.subjectId)?.name ??
      'Asignatura pendiente'
  }

  if (draft.newPersonalGroupName) {
    return `Nuevo grupo personal: ${draft.newPersonalGroupName}`
  }

  return personalGroups.find((group) => group.id === input.personalGroupId)?.name ??
    'Sin grupo personal'
}

function getDraftValidationError(draft: AiEventDraft): string | null {
  const result = eventInputSchema.safeParse(draft.input)

  if (result.success) {
    return null
  }

  const onlyMissingSubject = result.error.issues.every(
    (issue) => issue.path[0] === 'subjectId',
  )

  return onlyMissingSubject && draft.input.kind === 'academic' && draft.newSubjectName
    ? null
    : result.error.issues[0]?.message ?? 'Revisa los datos de este evento.'
}

function getReviewMessages(flags: AiReviewDraftFlags): string[] {
  return [...new Set(flags)]
    .map((flag) => reviewFlagLabels[flag])
    .filter((message): message is string => Boolean(message))
}

type AiReviewDraftFlags = AiReviewFlag[]

export function AiEventPromptPanel({
  onCancel,
  onSave,
  personalGroups,
  subjects,
}: AiEventPromptPanelProps) {
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<AiMode>('quick')
  const [drafts, setDrafts] = useState<AiEventDraft[]>([])
  const [questionSet, setQuestionSet] = useState<AiEventQuestionSet | null>(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<AiEventAnswer[]>([])
  const [answer, setAnswer] = useState<AiQuestionAnswer>(EMPTY_ANSWER)
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [hasGenerated, setHasGenerated] = useState(false)
  const [hasConfirmedNewGroups, setHasConfirmedNewGroups] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const validationErrors = useMemo(
    () =>
      new Map(
        drafts
          .map((draft) => [draft.draftId, getDraftValidationError(draft)] as const)
          .filter((entry): entry is [string, string] => entry[1] !== null),
      ),
    [drafts],
  )
  const editingDraft = drafts.find((draft) => draft.draftId === editingDraftId) ?? null
  const currentQuestion = questionSet?.questions[questionIndex] ?? null
  const proposedGroupNames = useMemo(() => {
    const names = new Map<string, string>()

    for (const draft of drafts) {
      const name = draft.newPersonalGroupName?.trim()

      if (name) {
        names.set(normalizeGroupName(name), name)
      }
    }

    return [...names.values()]
  }, [drafts])
  const proposedSubjectNames = useMemo(() => {
    const names = new Map<string, string>()

    for (const draft of drafts) {
      const name = draft.newSubjectName?.trim()

      if (name) {
        names.set(normalizeGroupName(name), name)
      }
    }

    return [...names.values()]
  }, [drafts])
  const isBusy = isGenerating || isSaving
  const canSave = drafts.length > 0 && validationErrors.size === 0 && !isBusy

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setSuccessMessage(null)
    setHasGenerated(true)
    setHasConfirmedNewGroups(false)

    if (!prompt.trim()) {
      setError('Describe al menos un evento.')
      return
    }

    setIsGenerating(true)

    try {
      const plan = await requestAiEventPlan({
        personalGroupIds: personalGroups.map((group) => group.id),
        mode,
        prompt,
        subjectIds: subjects.map((subject) => subject.id),
      })

      if (Array.isArray(plan)) {
        setDrafts(plan)
        setQuestionSet(null)
        setEditingDraftId(null)
      } else {
        setDrafts([])
        setQuestionSet(plan)
        setQuestionIndex(0)
        setAnswers([])
        setAnswer(EMPTY_ANSWER)
      }
    } catch (generationError) {
      setDrafts([])
      setQuestionSet(null)
      setError(
        toAppError(generationError, 'No se pudieron preparar los eventos.').message,
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSubmitQuestion = async () => {
    if (!currentQuestion || !questionSet || isGenerating) {
      return
    }

    if (!answer.noPreference && !answer.optionId && !answer.otherText.trim()) {
      setError('Selecciona una alternativa, escribe otra respuesta o elige «No me importa».')
      return
    }

    const nextAnswers = [
      ...answers,
      {
        noPreference: answer.noPreference,
        optionId: answer.optionId,
        otherText: answer.otherText.trim() || null,
        questionId: currentQuestion.id,
      },
    ]

    if (questionIndex < questionSet.questions.length - 1) {
      setAnswers(nextAnswers)
      setQuestionIndex((index) => index + 1)
      setAnswer(EMPTY_ANSWER)
      setError(null)
      return
    }

    setIsGenerating(true)
    setError(null)

    try {
      const plan = await requestAiEventPlan({
        answers: nextAnswers,
        mode: 'guided',
        personalGroupIds: personalGroups.map((group) => group.id),
        prompt,
        subjectIds: subjects.map((subject) => subject.id),
      })

      if (!Array.isArray(plan)) {
        throw new Error('La IA no devolvió borradores después de las preguntas.')
      }

      setDrafts(plan)
      setQuestionSet(null)
      setAnswers([])
      setEditingDraftId(null)
    } catch (generationError) {
      setError(
        toAppError(generationError, 'No se pudieron preparar los eventos.').message,
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const handleSave = async () => {
    if (!canSave) {
      setError('Revisa los borradores marcados antes de guardarlos.')
      return
    }

    if (
      (proposedGroupNames.length > 0 || proposedSubjectNames.length > 0) &&
      !hasConfirmedNewGroups
    ) {
      setHasConfirmedNewGroups(true)
      setError(null)
      const proposedCatalogItems = [
        ...proposedSubjectNames.map((name) => `la asignatura «${name}»`),
        ...proposedGroupNames.map((name) => `el grupo personal «${name}»`),
      ]
      setSuccessMessage(
        `Se propondrá crear ${proposedCatalogItems.join(' y ')}. Pulsa «Confirmar y guardar» para continuar.`,
      )
      return
    }

    setError(null)
    setSuccessMessage(null)
    setIsSaving(true)

    try {
      const result = await onSave(drafts)
      const failedIndexes = new Set(result.failedIndexes)
      const remainingDrafts = drafts.filter((_, index) => failedIndexes.has(index))

      setDrafts(remainingDrafts)
      setEditingDraftId(null)
      setHasConfirmedNewGroups(false)

      if (result.failedIndexes.length > 0) {
        setError(
          result.errorMessage ??
            `Se agregaron ${result.created} eventos, pero no se pudieron guardar todos.`,
        )
        return
      }

      const eventMessage =
        result.created === 1
          ? 'Se agregó 1 evento al calendario.'
          : `Se agregaron ${result.created} eventos al calendario.`
      const groupMessage = result.createdGroups
        ? result.createdGroups === 1
          ? ' También se creó 1 grupo personal.'
          : ` También se crearon ${result.createdGroups} grupos personales.`
        : ''
      const subjectMessage = result.createdSubjects
        ? result.createdSubjects === 1
          ? ' También se creó 1 asignatura.'
          : ` También se crearon ${result.createdSubjects} asignaturas.`
        : ''

      setSuccessMessage(`${eventMessage}${subjectMessage}${groupMessage}`)
      setHasGenerated(false)
    } catch (saveError) {
      setHasConfirmedNewGroups(false)
      setError(toAppError(saveError, 'No se pudieron guardar los eventos.').message)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDraftEdit = (draftId: string, input: EventInput) => {
    setDrafts((currentDrafts) =>
      currentDrafts.map((draft) =>
        draft.draftId === draftId
          ? {
              ...draft,
              input,
              newSubjectName:
                input.kind === 'academic' && input.subjectId === null
                  ? draft.newSubjectName
                  : null,
              newPersonalGroupName:
                input.kind === 'personal' && input.personalGroupId === null
                  ? draft.newPersonalGroupName
                  : null,
              reviewFlags:
                [
                  ...(input.kind === 'academic' &&
                  input.subjectId === null &&
                  draft.newSubjectName
                    ? (['new_subject'] as AiReviewFlag[])
                    : []),
                  ...(input.kind === 'personal' &&
                  input.personalGroupId === null &&
                  draft.newPersonalGroupName
                    ? (['new_personal_group'] as AiReviewFlag[])
                    : []),
                ],
            }
          : draft,
      ),
    )
    setEditingDraftId(null)
    setHasConfirmedNewGroups(false)
    setError(null)
  }

  const handleUseNoGroup = (draftId: string) => {
    setDrafts((currentDrafts) =>
      currentDrafts.map((draft) =>
        draft.draftId === draftId
          ? {
              ...draft,
              newPersonalGroupName: null,
              reviewFlags: draft.reviewFlags.filter(
                (flag) => flag !== 'new_personal_group',
              ),
            }
          : draft,
      ),
    )
    setHasConfirmedNewGroups(false)
    setSuccessMessage(null)
  }

  const handleRemoveDraft = (draftId: string) => {
    setDrafts((currentDrafts) =>
      currentDrafts.filter((item) => item.draftId !== draftId),
    )
    setHasConfirmedNewGroups(false)
    setSuccessMessage(null)
  }

  const needsCatalogConfirmation =
    (proposedGroupNames.length > 0 || proposedSubjectNames.length > 0) &&
    !hasConfirmedNewGroups

  if (editingDraft) {
    return (
      <Sheet
        key="edit-draft"
        onClose={() => setEditingDraftId(null)}
        title="Revisar evento"
      >
        <EventForm
          initialInput={editingDraft.input}
          isLoading={isSaving}
          kind={editingDraft.input.kind}
          onCancel={() => setEditingDraftId(null)}
          onSubmit={async (input) => handleDraftEdit(editingDraft.draftId, input)}
          personalGroups={personalGroups}
          subjects={subjects}
          submitLabel="Aplicar cambios"
        />
      </Sheet>
    )
  }

  if (currentQuestion && questionSet) {
    const isLastQuestion = questionIndex === questionSet.questions.length - 1

    return (
      <Sheet key="questions" onClose={onCancel} title="Agregar eventos con IA">
        <AiQuestionFields
          answer={answer}
          onChange={setAnswer}
          position={questionIndex + 1}
          question={currentQuestion}
          total={questionSet.questions.length}
        />

        {error ? (
          <Notice className="mt-5" tone="danger">
            {error}
          </Notice>
        ) : null}

        <SheetFooter>
          <Button disabled={isGenerating} onClick={onCancel} variant="ghost">
            Cancelar
          </Button>
          <Button
            isLoading={isGenerating}
            loadingLabel="Preparando eventos…"
            onClick={() => void handleSubmitQuestion()}
          >
            {isLastQuestion ? 'Preparar eventos' : 'Continuar'}
          </Button>
        </SheetFooter>
      </Sheet>
    )
  }

  return (
    <Sheet key="prompt" onClose={onCancel} title="Agregar eventos con IA">
      <form
        aria-busy={isGenerating}
        className="space-y-5"
        id="ai-event-prompt-form"
        onSubmit={(event) => void handleGenerate(event)}
      >
        <TextAreaField
          className="min-h-32"
          data-initial-focus
          disabled={isBusy}
          hint="La descripción se procesa de forma temporal para preparar borradores; revisa todo antes de guardar."
          id="ai-event-prompt"
          label="Describe tus eventos"
          maxLength={4000}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="El viernes tengo un control de cálculo a las 10:00 y el sábado una cita médica a las 9:30…"
          value={prompt}
        />

        <AiModeSwitch
          descriptions={{
            guided: 'Te hago preguntas para asociar mejor cada evento.',
            quick: 'Propongo las relaciones a partir de tu descripción.',
          }}
          disabled={isBusy}
          mode={mode}
          onToggle={() => {
            setMode((current) => (current === 'quick' ? 'guided' : 'quick'))
            setError(null)
            setQuestionSet(null)
            setDrafts([])
          }}
        />
      </form>

      <div className="mt-5 space-y-3 empty:hidden">
        {error ? <Notice tone="danger">{error}</Notice> : null}
        {successMessage ? <Notice tone="success">{successMessage}</Notice> : null}
        {hasGenerated && !isGenerating && drafts.length === 0 && !error ? (
          <Notice>
            No se encontraron eventos. Prueba con fechas, horarios o títulos más concretos.
          </Notice>
        ) : null}
      </div>

      {drafts.length > 0 ? (
        <section aria-labelledby="ai-event-drafts-title" className="mt-7">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-base font-semibold text-ink" id="ai-event-drafts-title">
              Revisa tus borradores
            </h3>
            <span className="text-sm text-ink-muted">
              {drafts.length} {drafts.length === 1 ? 'evento' : 'eventos'}
            </span>
          </div>

          <ol className="mt-3 divide-y divide-border rounded-panel border border-border">
            {drafts.map((draft) => {
              const reviewMessages = getReviewMessages(draft.reviewFlags)
              const validationError = validationErrors.get(draft.draftId)

              return (
                <li className="px-4 pb-2 pt-3.5" key={draft.draftId}>
                  <p className="font-medium text-ink">{draft.input.title}</p>
                  <p className="mt-0.5 text-sm leading-6 text-ink-muted">
                    {formatDraftDate(draft.input)}
                    <br />
                    {getRelationLabel(draft, subjects, personalGroups)}
                    {draft.input.status === 'completed' ? ', completado' : ''}
                  </p>

                  {reviewMessages.length > 0 ? (
                    <p className="mt-1.5 text-sm leading-6 text-warning">
                      {reviewMessages.join(' ')}
                    </p>
                  ) : null}
                  {validationError ? (
                    <p className="mt-1.5 text-sm leading-6 text-danger" role="alert">
                      {validationError}
                    </p>
                  ) : null}

                  <div className="-ml-3 mt-1 flex flex-wrap">
                    <Button
                      aria-label={`Editar borrador ${draft.input.title}`}
                      className="px-3 text-brand-strong"
                      disabled={isBusy}
                      onClick={() => setEditingDraftId(draft.draftId)}
                      variant="ghost"
                    >
                      Editar
                    </Button>
                    <Button
                      aria-label={`Quitar borrador ${draft.input.title}`}
                      className="px-3"
                      disabled={isBusy}
                      onClick={() => handleRemoveDraft(draft.draftId)}
                      variant="ghost"
                    >
                      Quitar
                    </Button>
                    {draft.newPersonalGroupName ? (
                      <Button
                        aria-label={`No crear grupo para ${draft.input.title}`}
                        className="px-3"
                        disabled={isBusy}
                        onClick={() => handleUseNoGroup(draft.draftId)}
                        variant="ghost"
                      >
                        Usar sin grupo
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ol>

          {proposedSubjectNames.length > 0 ? (
            <p className="mt-3 text-sm leading-6 text-warning">
              Al guardar se crearán, previa confirmación, las asignaturas:{' '}
              {proposedSubjectNames.map((name) => `«${name}»`).join(', ')}.
            </p>
          ) : null}
          {proposedGroupNames.length > 0 ? (
            <p className="mt-3 text-sm leading-6 text-warning">
              Al guardar se crearán, previa confirmación, los grupos personales:{' '}
              {proposedGroupNames.map((name) => `«${name}»`).join(', ')}.
            </p>
          ) : null}
        </section>
      ) : null}

      <SheetFooter>
        <Button disabled={isBusy} onClick={onCancel} variant="ghost">
          {successMessage && drafts.length === 0 ? 'Cerrar panel' : 'Cancelar'}
        </Button>
        <Button
          form="ai-event-prompt-form"
          isLoading={isGenerating}
          loadingLabel="Preparando borradores…"
          type="submit"
          variant={drafts.length > 0 ? 'secondary' : 'primary'}
        >
          {drafts.length > 0 ? 'Rehacer' : 'Preparar borradores'}
        </Button>
        {drafts.length > 0 ? (
          <Button
            disabled={!canSave}
            isLoading={isSaving}
            onClick={() => void handleSave()}
          >
            {needsCatalogConfirmation
              ? 'Confirmar y guardar'
              : `Guardar eventos (${drafts.length})`}
          </Button>
        ) : null}
      </SheetFooter>
    </Sheet>
  )
}
