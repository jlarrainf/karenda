import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { TextAreaField } from '../../../components/ui/FormField.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { Sheet, SheetFooter } from '../../../components/ui/Sheet.tsx'
import { formatDate } from '../../../lib/dates/dateLabels.ts'
import { requestAiHabitPlan } from '../../../services/aiHabitService.ts'
import { toAppError } from '../../../services/errors.ts'
import type { HabitInput } from '../../../services/habitValidation.ts'
import type {
  AiHabitAnswer,
  AiHabitDraft,
  AiHabitQuestionSet,
  AiHabitReviewFlag,
} from '../../../types/aiHabits.ts'
import type { Habit, PersonalGroup, Subject } from '../../../types/domain.ts'
import { AiModeSwitch, type AiMode } from '../../ai/components/AiModeSwitch.tsx'
import {
  AiQuestionFields,
  type AiQuestionAnswer,
} from '../../ai/components/AiQuestionFields.tsx'
import { describeSchedule, formatHabitGoal } from '../utils/habitRecurrence.ts'
import { HabitForm } from './HabitForm.tsx'

interface AiHabitPromptPanelProps {
  onCancel: () => void
  onSave: (
    drafts: AiHabitDraft[],
  ) => Promise<{ created: number; failedIndexes: number[] }>
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  subjects: Pick<Subject, 'id' | 'name'>[]
}

const EMPTY_ANSWER: AiQuestionAnswer = {
  noPreference: false,
  optionId: null,
  otherText: '',
}

const FLAG_LABELS: Record<AiHabitReviewFlag, string> = {
  ambiguous_date: 'La fecha necesita revisión.',
  guessed_schedule: 'La frecuencia fue inferida; revísala.',
  invalid_tracking_type: 'El tipo de seguimiento fue corregido.',
  unknown_personal_group: 'No se identificó el grupo personal.',
  unknown_subject: 'No se identificó la asignatura.',
}

function getDraftSummary(input: HabitInput): string {
  const schedule = {
    ...input.schedule,
    anchorDate: input.schedule.anchorDate ?? null,
    dayOfMonth: input.schedule.dayOfMonth ?? null,
    weekdays: input.schedule.weekdays ?? [],
  } as Habit['schedule']
  const goal = formatHabitGoal(input.trackingType, input.goalValue, input.unit ?? null)

  return `${goal}, ${describeSchedule(schedule).toLocaleLowerCase('es')}`
}

export function AiHabitPromptPanel({
  onCancel,
  onSave,
  personalGroups,
  subjects,
}: AiHabitPromptPanelProps) {
  const [prompt, setPrompt] = useState('')
  const [mode, setMode] = useState<AiMode>('quick')
  const [drafts, setDrafts] = useState<AiHabitDraft[]>([])
  const [questionSet, setQuestionSet] = useState<AiHabitQuestionSet | null>(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<AiHabitAnswer[]>([])
  const [answer, setAnswer] = useState<AiQuestionAnswer>(EMPTY_ANSWER)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [hasGenerated, setHasGenerated] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const editingDraft = drafts.find((draft) => draft.draftId === editingId) ?? null
  const currentQuestion = questionSet?.questions[questionIndex] ?? null
  const isBusy = isGenerating || isSaving

  const requestPlan = async (planAnswers?: AiHabitAnswer[]) => {
    setIsGenerating(true)
    setError(null)

    try {
      const plan = await requestAiHabitPlan({
        ...(planAnswers ? { answers: planAnswers } : {}),
        mode: planAnswers ? 'guided' : mode,
        personalGroupIds: personalGroups.map((group) => group.id),
        prompt,
        subjectIds: subjects.map((subject) => subject.id),
      })

      setAnswers([])
      setAnswer(EMPTY_ANSWER)
      setQuestionIndex(0)
      setEditingId(null)

      if (Array.isArray(plan)) {
        setDrafts(plan)
        setQuestionSet(null)
      } else if (planAnswers) {
        throw new Error('The assistant returned questions instead of drafts.')
      } else {
        setDrafts([])
        setQuestionSet(plan)
      }
    } catch (generationError) {
      if (!planAnswers) setDrafts([])
      setError(
        toAppError(generationError, 'No se pudieron preparar los hábitos.').message,
      )
    } finally {
      setIsGenerating(false)
    }
  }

  const handleGenerate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setHasGenerated(true)

    if (!prompt.trim()) {
      setError('Describe al menos un hábito.')
      return
    }

    void requestPlan()
  }

  const handleSubmitQuestion = () => {
    if (!currentQuestion || !questionSet || isGenerating) return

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

    void requestPlan(nextAnswers)
  }

  const handleSave = async () => {
    if (drafts.length === 0 || isBusy) return
    setError(null)
    setIsSaving(true)

    try {
      const result = await onSave(drafts)
      const failedIndexes = new Set(result.failedIndexes)
      setDrafts((current) => current.filter((_, index) => failedIndexes.has(index)))
      if (failedIndexes.size > 0) {
        setError(
          `Se crearon ${result.created} hábitos, pero algunos no se pudieron guardar.`,
        )
      }
    } catch (saveError) {
      setError(toAppError(saveError, 'No se pudieron guardar los hábitos.').message)
    } finally {
      setIsSaving(false)
    }
  }

  if (editingDraft) {
    return (
      <Sheet key="edit-draft" onClose={() => setEditingId(null)} title="Revisar hábito">
        <HabitForm
          initialInput={editingDraft.input}
          isLoading={isSaving}
          onCancel={() => setEditingId(null)}
          onSubmit={async (input) => {
            setDrafts((current) =>
              current.map((draft) =>
                draft.draftId === editingDraft.draftId
                  ? { ...draft, input, reviewFlags: [] }
                  : draft,
              ),
            )
            setEditingId(null)
          }}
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
      <Sheet key="questions" onClose={onCancel} title="Agregar hábitos con IA">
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
            loadingLabel="Preparando hábitos…"
            onClick={handleSubmitQuestion}
          >
            {isLastQuestion ? 'Preparar hábitos' : 'Continuar'}
          </Button>
        </SheetFooter>
      </Sheet>
    )
  }

  return (
    <Sheet key="prompt" onClose={onCancel} title="Agregar hábitos con IA">
      <form
        aria-busy={isGenerating}
        className="space-y-5"
        id="ai-habit-prompt-form"
        onSubmit={handleGenerate}
      >
        <TextAreaField
          className="min-h-32"
          data-initial-focus
          disabled={isBusy}
          hint="La descripción se procesa de forma temporal para preparar borradores; revisa cada regla antes de guardar."
          id="ai-habit-prompt"
          label="Describe tus hábitos"
          maxLength={4000}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Leer 20 páginas de lunes a viernes y entrenar 30 minutos tres veces por semana…"
          value={prompt}
        />
        <AiModeSwitch
          descriptions={{
            guided: 'Te hago preguntas para ajustar la meta y la frecuencia.',
            quick: 'Propongo la regla a partir de tu descripción.',
          }}
          disabled={isBusy}
          mode={mode}
          onToggle={() => {
            setMode((current) => (current === 'quick' ? 'guided' : 'quick'))
            setError(null)
          }}
        />
      </form>

      <div className="mt-5 space-y-3 empty:hidden">
        {error ? <Notice tone="danger">{error}</Notice> : null}
        {hasGenerated && !isBusy && drafts.length === 0 && !error ? (
          <Notice>
            No se encontraron hábitos. Prueba con una meta y una frecuencia más concretas.
          </Notice>
        ) : null}
      </div>

      {drafts.length > 0 ? (
        <section aria-labelledby="ai-habit-drafts-title" className="mt-7">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-base font-semibold text-ink" id="ai-habit-drafts-title">
              Revisa tus borradores
            </h3>
            <span className="text-sm text-ink-muted">
              {drafts.length} {drafts.length === 1 ? 'hábito' : 'hábitos'}
            </span>
          </div>
          <ol className="mt-3 divide-y divide-border rounded-panel border border-border">
            {drafts.map((draft) => (
              <li className="px-4 pb-2 pt-3.5" key={draft.draftId}>
                <p className="font-medium text-ink">{draft.input.name}</p>
                <p className="mt-0.5 text-sm leading-6 text-ink-muted">
                  {getDraftSummary(draft.input)}
                  {draft.input.startDate ? (
                    <>
                      <br />
                      Desde el {formatDate(draft.input.startDate)}
                    </>
                  ) : null}
                </p>
                {draft.reviewFlags.length > 0 ? (
                  <p className="mt-1.5 text-sm leading-6 text-warning">
                    {draft.reviewFlags
                      .map((flag) => FLAG_LABELS[flag] ?? 'Revisa este borrador.')
                      .join(' ')}
                  </p>
                ) : null}
                <div className="-ml-3 mt-1 flex flex-wrap">
                  <Button
                    aria-label={`Editar borrador ${draft.input.name}`}
                    className="px-3 text-brand-strong"
                    disabled={isBusy}
                    onClick={() => setEditingId(draft.draftId)}
                    variant="ghost"
                  >
                    Editar
                  </Button>
                  <Button
                    aria-label={`Quitar borrador ${draft.input.name}`}
                    className="px-3"
                    disabled={isBusy}
                    onClick={() =>
                      setDrafts((current) =>
                        current.filter((item) => item.draftId !== draft.draftId),
                      )
                    }
                    variant="ghost"
                  >
                    Quitar
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <SheetFooter>
        <Button disabled={isBusy} onClick={onCancel} variant="ghost">
          Cancelar
        </Button>
        <Button
          form="ai-habit-prompt-form"
          isLoading={isGenerating}
          loadingLabel="Preparando borradores…"
          type="submit"
          variant={drafts.length > 0 ? 'secondary' : 'primary'}
        >
          {drafts.length > 0 ? 'Rehacer' : 'Preparar borradores'}
        </Button>
        {drafts.length > 0 ? (
          <Button
            disabled={isBusy}
            isLoading={isSaving}
            onClick={() => void handleSave()}
          >
            Guardar hábitos ({drafts.length})
          </Button>
        ) : null}
      </SheetFooter>
    </Sheet>
  )
}
