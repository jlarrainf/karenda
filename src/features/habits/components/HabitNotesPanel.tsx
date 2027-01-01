import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { TextAreaField, TextField } from '../../../components/ui/FormField.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { Sheet, SheetFooter } from '../../../components/ui/Sheet.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { capitalizeFirst, formatDate, getTodayKey } from '../../../lib/dates/dateLabels.ts'
import { useHabitStore } from '../../../stores/habitStore.ts'
import type { Habit, HabitNote } from '../../../types/domain.ts'
import { MarkdownRenderer } from '../../notes/components/MarkdownRenderer.tsx'
import { getMarkdownExcerpt } from '../../notes/utils/markdownExcerpt.ts'

interface HabitNotesPanelProps {
  date: string
  habit: Habit
  onClose: () => void
}

interface NoteDraft {
  content: string
  entryDate: string | null
  id: string | null
  title: string
}

function getNoteDateLabel(note: Pick<HabitNote, 'entryDate'>): string {
  return note.entryDate ? capitalizeFirst(formatDate(note.entryDate)) : 'Nota general'
}

export function HabitNotesPanel({ date, habit, onClose }: HabitNotesPanelProps) {
  const allNotes = useHabitStore((state) => state.notes)
  const notesLoaded = useHabitStore((state) => state.notesLoaded)
  const isSaving = useHabitStore((state) => state.isSaving)
  const error = useHabitStore((state) => state.error)
  const loadNotes = useHabitStore((state) => state.loadNotes)
  const createNote = useHabitStore((state) => state.createNote)
  const updateNote = useHabitStore((state) => state.updateNote)
  const deleteNote = useHabitStore((state) => state.deleteNote)
  const clearError = useHabitStore((state) => state.clearError)
  const [openNoteId, setOpenNoteId] = useState<string | null>(null)
  const [draft, setDraft] = useState<NoteDraft | null>(null)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const notes = allNotes.filter((note) => note.habitId === habit.id)
  const openNote = notes.find((note) => note.id === openNoteId) ?? null
  const allowsGeneral = habit.notePolicy === 'general' || habit.notePolicy === 'both'
  const allowsDaily = habit.notePolicy === 'daily' || habit.notePolicy === 'both'

  useEffect(() => {
    void loadNotes(habit.id, true)
  }, [habit.id, loadNotes])

  const beginNew = (entryDate: string | null) => {
    clearError()
    setDraft({ content: '', entryDate, id: null, title: '' })
  }

  const handleSave = async () => {
    if (!draft) return
    const input = {
      contentMarkdown: draft.content,
      entryDate: draft.entryDate,
      habitId: habit.id,
      title: draft.title,
    }
    const saved = draft.id ? await updateNote(draft.id, input) : await createNote(input)
    if (saved) {
      setOpenNoteId(saved.id)
      setDraft(null)
    }
  }

  const handleDelete = async () => {
    if (openNote && (await deleteNote(openNote.id))) {
      setIsConfirmingDelete(false)
      setOpenNoteId(null)
    }
  }

  const renderEditor = (currentDraft: NoteDraft) => (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        void handleSave()
      }}
    >
      {allowsDaily ? (
        <TextField
          hint={allowsGeneral ? 'Déjala vacía para una nota general.' : undefined}
          id="habit-note-date"
          label="Día"
          onChange={(event) =>
            setDraft({ ...currentDraft, entryDate: event.target.value || null })
          }
          optional={allowsGeneral}
          required={!allowsGeneral}
          type="date"
          value={currentDraft.entryDate ?? ''}
        />
      ) : null}
      <TextField
        autoComplete="off"
        id="habit-note-title"
        label="Título"
        onChange={(event) => setDraft({ ...currentDraft, title: event.target.value })}
        required
        value={currentDraft.title}
      />
      <TextAreaField
        hint="Acepta Markdown."
        id="habit-note-content"
        label="Contenido"
        onChange={(event) => setDraft({ ...currentDraft, content: event.target.value })}
        required
        rows={10}
        value={currentDraft.content}
      />
      <SheetFooter>
        <Button
          disabled={isSaving}
          onClick={() => {
            clearError()
            setDraft(null)
          }}
          variant="ghost"
        >
          Cancelar
        </Button>
        <Button isLoading={isSaving} type="submit">
          Guardar nota
        </Button>
      </SheetFooter>
    </form>
  )

  const renderReader = (note: HabitNote) => (
    <>
      <Button
        className="-ml-3 px-3"
        icon="arrowLeft"
        onClick={() => setOpenNoteId(null)}
        variant="ghost"
      >
        Todas las notas
      </Button>
      <h3 className="mt-2 break-words text-xl font-semibold leading-7 text-ink">
        {note.title}
      </h3>
      <p className="mt-1 text-sm text-ink-muted">{getNoteDateLabel(note)}</p>
      <MarkdownRenderer className="mt-5" content={note.contentMarkdown} />
      <SheetFooter>
        <Button
          className="mr-auto"
          disabled={isSaving}
          onClick={() => setIsConfirmingDelete(true)}
          variant="danger-ghost"
        >
          Eliminar
        </Button>
        <Button
          disabled={isSaving}
          icon="edit"
          onClick={() => {
            clearError()
            setDraft({
              content: note.contentMarkdown,
              entryDate: note.entryDate,
              id: note.id,
              title: note.title,
            })
          }}
          variant="secondary"
        >
          Editar
        </Button>
      </SheetFooter>
    </>
  )

  const renderList = () => (
    <>
      {!notesLoaded ? (
        <div className="-mx-5 sm:-mx-6">
          {error ? null : <SkeletonRows label="Cargando notas" />}
        </div>
      ) : notes.length > 0 ? (
        <ul className="-mx-3">
          {notes.map((note) => (
            <li key={note.id}>
              <button
                className="block w-full rounded-control px-3 py-3 text-left transition-colors duration-state hover:bg-surface-subtle"
                onClick={() => setOpenNoteId(note.id)}
                type="button"
              >
                <span className="block break-words text-[0.9375rem] font-medium leading-6 text-ink">
                  {note.title}
                </span>
                <span className="line-clamp-2 text-sm leading-5 text-ink-muted">
                  {getMarkdownExcerpt(note.contentMarkdown)}
                </span>
                <span className="mt-1 block text-[0.8125rem] leading-5 text-ink-muted">
                  {getNoteDateLabel(note)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-sm leading-6 text-ink-muted">
          Todavía no hay notas para este hábito.
        </p>
      )}
      <SheetFooter>
        {allowsGeneral ? (
          <Button
            icon="plus"
            onClick={() => beginNew(null)}
            variant={allowsDaily ? 'secondary' : 'primary'}
          >
            Nota general
          </Button>
        ) : null}
        {allowsDaily ? (
          <Button icon="plus" onClick={() => beginNew(date)}>
            {date === getTodayKey() ? 'Nota de hoy' : 'Nota de este día'}
          </Button>
        ) : null}
      </SheetFooter>
    </>
  )

  return (
    <Sheet onClose={onClose} title={`Notas de ${habit.name}`}>
      {error && !isConfirmingDelete ? (
        <Notice className="mb-5" tone="danger">
          {error}
        </Notice>
      ) : null}
      {draft ? renderEditor(draft) : openNote ? renderReader(openNote) : renderList()}
      <ConfirmDialog
        confirmLabel="Eliminar nota"
        description="Esta acción eliminará únicamente esta nota y no se puede deshacer."
        error={isConfirmingDelete ? error : null}
        isLoading={isSaving}
        onCancel={() => {
          clearError()
          setIsConfirmingDelete(false)
        }}
        onConfirm={handleDelete}
        open={isConfirmingDelete}
        title={`¿Eliminar ${openNote?.title ?? 'esta nota'}?`}
      />
    </Sheet>
  )
}
