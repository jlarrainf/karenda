import { TextField } from '../../../components/ui/FormField.tsx'

export interface AiQuestionAnswer {
  noPreference: boolean
  optionId: string | null
  otherText: string
}

interface AiQuestion {
  allowsOther: boolean
  id: string
  options: { id: string; label: string }[]
  question: string
}

interface AiQuestionFieldsProps {
  answer: AiQuestionAnswer
  onChange: (answer: AiQuestionAnswer) => void
  position: number
  question: AiQuestion
  total: number
}

function optionClassName(isSelected: boolean): string {
  return `min-h-12 rounded-control border px-4 py-3 text-left text-[0.9375rem] font-medium transition-colors duration-state ${
    isSelected
      ? 'border-brand bg-brand-soft text-brand-strong'
      : 'border-border-strong text-ink hover:border-ink-subtle hover:bg-surface-subtle'
  }`
}

export function AiQuestionFields({
  answer,
  onChange,
  position,
  question,
  total,
}: AiQuestionFieldsProps) {
  const titleId = `ai-question-${question.id}`

  return (
    <>
      <p className="text-sm text-ink-muted">
        Pregunta {position} de {total}
      </p>
      <h3
        aria-live="polite"
        className="mt-1.5 text-xl font-semibold leading-7 text-ink"
        id={titleId}
      >
        {question.question}
      </h3>
      <div aria-labelledby={titleId} className="mt-5 grid gap-2.5" role="group">
        {question.options.map((option) => {
          const isSelected = answer.optionId === option.id && !answer.noPreference

          return (
            <button
              aria-pressed={isSelected}
              className={optionClassName(isSelected)}
              key={option.id}
              onClick={() =>
                onChange({ noPreference: false, optionId: option.id, otherText: '' })
              }
              type="button"
            >
              {option.label}
            </button>
          )
        })}
        <button
          aria-pressed={answer.noPreference}
          className={optionClassName(answer.noPreference)}
          onClick={() => onChange({ noPreference: true, optionId: null, otherText: '' })}
          type="button"
        >
          No me importa
        </button>
        {question.allowsOther ? (
          <TextField
            autoComplete="off"
            id="ai-question-other-answer"
            label="Otra respuesta"
            onChange={(event) =>
              onChange({
                noPreference: false,
                optionId: null,
                otherText: event.target.value,
              })
            }
            placeholder="Escribe tu respuesta"
            value={answer.otherText}
          />
        ) : null}
      </div>
    </>
  )
}
