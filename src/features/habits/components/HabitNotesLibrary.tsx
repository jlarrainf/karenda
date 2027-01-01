import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import { formatDate, formatDateTime } from '../../../lib/dates/dateLabels.ts'
import { useHabitStore } from '../../../stores/habitStore.ts'
import type { HabitNote } from '../../../types/domain.ts'
import { NoteBrowser } from '../../notes/components/NoteBrowser.tsx'
import { NoteReader } from '../../notes/components/NoteReader.tsx'
import { getMarkdownExcerpt } from '../../notes/utils/markdownExcerpt.ts'

const linkClassName =
  'inline-flex min-h-11 items-center justify-center rounded-control border border-border-strong bg-surface px-4 text-sm font-medium text-ink transition-colors duration-state hover:border-ink-subtle hover:bg-surface-subtle'

/** Read-only: habit notes are written from the habit they belong to. */
export function HabitNotesLibrary({ isCompact }: { isCompact: boolean }) {
  const habits = useHabitStore((state) => state.habits)
  const notes = useHabitStore((state) => state.notes)
  const isLoaded = useHabitStore((state) => state.isLoaded)
  const notesLoaded = useHabitStore((state) => state.notesLoaded)
  const isLoading = useHabitStore((state) => state.isLoading)
  const error = useHabitStore((state) => state.error)
  const load = useHabitStore((state) => state.load)
  const loadNotes = useHabitStore((state) => state.loadNotes)
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      // Notes only store the habit id, so the names have to be loaded too.
      if (!isLoaded) await load()
      await loadNotes(undefined, true)
    })()
  }, [isLoaded, load, loadNotes])

  const selectedNote =
    notes.find((note) => note.id === selectedNoteId) ??
    (isCompact ? null : (notes[0] ?? null))
  const getHabit = (note: HabitNote) => habits.find((habit) => habit.id === note.habitId)
  const getMeta = (note: HabitNote) =>
    `${getHabit(note)?.name ?? 'Hábito no disponible'}, ${note.entryDate ? formatDate(note.entryDate, { weekday: false }) : 'nota general'}`

  if (!notesLoaded || (isLoading && notes.length === 0)) {
    return (
      <div className="rounded-panel border border-border bg-surface">
        {error ? (
          <EmptyState
            action={
              <Button onClick={() => void loadNotes(undefined, true)} variant="secondary">
                Intentar nuevamente
              </Button>
            }
            description={error}
            title="No pudimos cargar las notas de hábitos"
          />
        ) : (
          <SkeletonRows label="Cargando notas de hábitos" />
        )}
      </div>
    )
  }

  return (
    <NoteBrowser
      emptyState={
        <EmptyState
          action={
            <Link className={linkClassName} to="/habits">
              Ir a Hábitos
            </Link>
          }
          description="Se escriben desde el menú de cada hábito, si tiene las notas activadas."
          title="No hay notas de hábitos"
        />
      }
      isReaderOpen={isCompact && selectedNote !== null}
      items={notes.map((note) => ({
        color: getHabit(note)?.color ?? NEUTRAL_ITEM_COLOR,
        excerpt: getMarkdownExcerpt(note.contentMarkdown),
        id: note.id,
        meta: getMeta(note),
        title: note.title,
      }))}
      listLabel="Lista de notas de hábitos"
      onSelect={setSelectedNoteId}
      reader={
        selectedNote ? (
          <NoteReader
            actions={
              <Link className={linkClassName} to="/habits">
                Abrir Hábitos
              </Link>
            }
            content={selectedNote.contentMarkdown}
            meta={`${getMeta(selectedNote)}, actualizada ${formatDateTime(selectedNote.updatedAt)}`}
            onBack={() => setSelectedNoteId(null)}
            title={selectedNote.title}
          />
        ) : null
      }
      selectedId={selectedNote?.id ?? null}
    />
  )
}
