import { useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import {
  SelectField,
  TextAreaField,
  TextField,
} from '../../../components/ui/FormField.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx'
import { noteInputSchema } from '../../../services/validation.ts'
import type { NoteDraft, NoteSaveStatus } from '../../../stores/noteStore.ts'
import type { NoteTarget, PersonalGroup, Subject } from '../../../types/domain.ts'
import { MarkdownRenderer } from './MarkdownRenderer.tsx'

interface NoteEditorProps {
  draft: NoteDraft
  error: string | null
  isEditing: boolean
  onCancel: () => void
  onChange: (field: keyof NoteDraft, value: string) => void
  onSave: () => Promise<void>
  /** Only a new note can choose where it belongs. */
  onTargetChange?: (target: NoteTarget | null) => void
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  saveStatus: NoteSaveStatus
  subjects: Pick<Subject, 'id' | 'name'>[]
  target: NoteTarget | null
  targetLabel?: string
}

interface NoteFieldErrors {
  contentMarkdown?: string
  target?: string
  title?: string
}

const MODE_OPTIONS = [
  { label: 'Escribir', value: 'write' },
  { label: 'Vista previa', value: 'preview' },
] as const

function getFieldErrors(target: NoteTarget | null, draft: NoteDraft): NoteFieldErrors {
  const result = noteInputSchema.safeParse({
    contentMarkdown: draft.contentMarkdown,
    targetId: target?.targetId,
    targetType: target?.targetType,
    title: draft.title,
  })

  if (result.success) return {}

  return result.error.issues.reduce<NoteFieldErrors>((errors, issue) => {
    const field = issue.path[0]

    if (field === 'title' || field === 'contentMarkdown') {
      errors[field] ??= issue.message
    } else {
      errors.target = 'Elige una asignatura o un grupo personal.'
    }

    return errors
  }, {})
}

export function NoteEditor({
  draft,
  error,
  isEditing,
  onCancel,
  onChange,
  onSave,
  onTargetChange,
  personalGroups,
  saveStatus,
  subjects,
  target,
  targetLabel,
}: NoteEditorProps) {
  const [mode, setMode] = useState<'preview' | 'write'>('write')
  const [fieldErrors, setFieldErrors] = useState<NoteFieldErrors>({})
  const isSaving = saveStatus === 'saving'

  const handleFieldChange = (field: keyof NoteDraft, value: string) => {
    setFieldErrors((errors) => ({ ...errors, [field]: undefined }))
    onChange(field, value)
  }

  const handleTargetChange = (value: string) => {
    const [targetType, targetId] = value.split(':')
    setFieldErrors((errors) => ({ ...errors, target: undefined }))
    onTargetChange?.(
      targetId && (targetType === 'subject' || targetType === 'personal_group')
        ? { targetId, targetType }
        : null,
    )
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextFieldErrors = getFieldErrors(target, draft)

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setMode('write')
      return
    }

    void onSave()
  }

  return (
    <form
      aria-busy={isSaving}
      aria-labelledby="note-editor-title"
      className="flex h-full flex-col gap-5 p-5 sm:p-7"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink" id="note-editor-title">
            {isEditing ? 'Editar nota' : 'Nueva nota'}
          </h2>
          {!onTargetChange && targetLabel ? (
            <p className="text-sm leading-6 text-ink-muted">{targetLabel}</p>
          ) : null}
        </div>
        <SegmentedControl
          label="Modo de nota"
          onChange={setMode}
          options={MODE_OPTIONS}
          value={mode}
        />
      </div>

      {error ? <Notice tone="danger">{error}</Notice> : null}

      {mode === 'preview' ? (
        <div aria-label="Vista previa de la nota" className="min-h-80 flex-1" role="group">
          <h3 className="break-words text-title font-semibold leading-8 text-ink">
            {draft.title || 'Sin título'}
          </h3>
          {draft.contentMarkdown.trim() ? (
            <MarkdownRenderer
              className="mt-5 max-w-[70ch] text-base"
              content={draft.contentMarkdown}
            />
          ) : (
            <p className="mt-3 text-sm text-ink-muted">
              Escribe algo para ver cómo quedará.
            </p>
          )}
        </div>
      ) : (
        <>
          {onTargetChange ? (
            <SelectField
              error={fieldErrors.target}
              id="note-target"
              label="Asignatura o grupo"
              onChange={(event) => handleTargetChange(event.target.value)}
              required
              value={target ? `${target.targetType}:${target.targetId}` : ''}
            >
              <option value="">Elige dónde guardarla</option>
              {subjects.length > 0 ? (
                <optgroup label="Asignaturas">
                  {subjects.map((subject) => (
                    <option key={subject.id} value={`subject:${subject.id}`}>
                      {subject.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {personalGroups.length > 0 ? (
                <optgroup label="Grupos personales">
                  {personalGroups.map((group) => (
                    <option key={group.id} value={`personal_group:${group.id}`}>
                      {group.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </SelectField>
          ) : null}
          <TextField
            autoComplete="off"
            error={fieldErrors.title}
            id="note-title"
            label="Título"
            maxLength={240}
            onChange={(event) => handleFieldChange('title', event.target.value)}
            required
            value={draft.title}
          />
          <TextAreaField
            error={fieldErrors.contentMarkdown}
            hint="Acepta Markdown: encabezados, listas, enlaces, código, tablas y fórmulas entre $...$ o $$...$$."
            id="note-content"
            label="Contenido"
            maxLength={100000}
            onChange={(event) =>
              handleFieldChange('contentMarkdown', event.target.value)
            }
            required
            rows={10}
            value={draft.contentMarkdown}
          />
        </>
      )}

      <div className="mt-auto flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button disabled={isSaving} onClick={onCancel} variant="ghost">
          Cancelar
        </Button>
        <Button isLoading={isSaving} loadingLabel="Guardando…" type="submit">
          Guardar nota
        </Button>
      </div>
    </form>
  )
}
