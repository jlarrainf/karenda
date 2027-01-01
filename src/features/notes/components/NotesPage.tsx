import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ActionMenu } from '../../../components/ui/ActionMenu.tsx'
import { Button } from '../../../components/ui/Button.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { EmptyState } from '../../../components/ui/EmptyState.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { PageHeader } from '../../../components/ui/PageHeader.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { COMPACT_LAYOUT_QUERY, useMediaQuery } from '../../../lib/browser/useMediaQuery.ts'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import { formatDateTime } from '../../../lib/dates/dateLabels.ts'
import { useCatalogStore } from '../../../stores/catalogStore.ts'
import { useNoteStore } from '../../../stores/noteStore.ts'
import type { Note, NoteTarget } from '../../../types/domain.ts'
import { HabitNotesLibrary } from '../../habits/components/HabitNotesLibrary.tsx'
import { getMarkdownExcerpt } from '../utils/markdownExcerpt.ts'
import { NoteBrowser } from './NoteBrowser.tsx'
import { NoteEditor } from './NoteEditor.tsx'
import { NoteReader } from './NoteReader.tsx'
import { NoteTargetNavigation, type NoteSection } from './NoteTargetNavigation.tsx'

export function NotesPage() {
  const subjects = useCatalogStore((state) => state.subjects)
  const personalGroups = useCatalogStore((state) => state.personalGroups)
  const catalogIsLoaded = useCatalogStore((state) => state.isLoaded)
  const catalogError = useCatalogStore((state) => state.error)
  const loadCatalog = useCatalogStore((state) => state.load)
  const target = useNoteStore((state) => state.target)
  const notes = useNoteStore((state) => state.notes)
  const selectedNoteId = useNoteStore((state) => state.selectedNoteId)
  const draft = useNoteStore((state) => state.draft)
  const notesAreLoaded = useNoteStore((state) => state.isLoaded)
  const saveStatus = useNoteStore((state) => state.saveStatus)
  const noteError = useNoteStore((state) => state.error)
  const selectTarget = useNoteStore((state) => state.selectTarget)
  const loadNotes = useNoteStore((state) => state.load)
  const startEditing = useNoteStore((state) => state.startEditing)
  const setDraft = useNoteStore((state) => state.setDraft)
  const clearDraft = useNoteStore((state) => state.clearDraft)
  const saveDraft = useNoteStore((state) => state.saveDraft)
  const deleteNote = useNoteStore((state) => state.deleteNote)
  const clearNoteError = useNoteStore((state) => state.clearError)
  const isCompact = useMediaQuery(COMPACT_LAYOUT_QUERY)
  const [editorMode, setEditorMode] = useState<'closed' | 'edit' | 'new'>('closed')
  const [newNoteTarget, setNewNoteTarget] = useState<NoteTarget | null>(null)
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null)
  const [pendingLeave, setPendingLeave] = useState<{ action: () => void } | null>(null)
  const [showsHabitNotes, setShowsHabitNotes] = useState(false)

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  useEffect(() => {
    if (catalogIsLoaded && !target) selectTarget({ targetType: 'all_subjects' })
  }, [catalogIsLoaded, selectTarget, target])

  useEffect(() => {
    if (target) void loadNotes(target)
  }, [loadNotes, target])

  const isEditorOpen = editorMode !== 'closed'
  // Wide screens open the first note so the reader is never blank.
  const selectedNote =
    notes.find((note) => note.id === selectedNoteId) ??
    (isCompact ? null : (notes[0] ?? null))
  const hasTargets = subjects.length > 0 || personalGroups.length > 0
  const hasUnsavedChanges =
    (editorMode === 'new' && Boolean(draft.title.trim() || draft.contentMarkdown.trim())) ||
    (editorMode === 'edit' &&
      selectedNote !== null &&
      (draft.title !== selectedNote.title ||
        draft.contentMarkdown !== selectedNote.contentMarkdown))

  const getTargetName = (noteTarget: NoteTarget): string =>
    noteTarget.targetType === 'subject'
      ? (subjects.find((subject) => subject.id === noteTarget.targetId)?.name ??
        'Asignatura no disponible')
      : (personalGroups.find((group) => group.id === noteTarget.targetId)?.name ??
        'Grupo personal no disponible')
  const getTargetColor = (noteTarget: NoteTarget): string =>
    (noteTarget.targetType === 'subject'
      ? subjects.find((subject) => subject.id === noteTarget.targetId)?.color
      : personalGroups.find((group) => group.id === noteTarget.targetId)?.color) ??
    NEUTRAL_ITEM_COLOR

  const leaveEditor = (action: () => void) => {
    if (hasUnsavedChanges) setPendingLeave({ action })
    else action()
  }

  const closeEditor = () => {
    clearNoteError()
    setEditorMode('closed')
    if (editorMode === 'new') clearDraft()
    else if (selectedNote) startEditing(selectedNote)
  }

  const handleSelectSection = (section: NoteSection) =>
    leaveEditor(() => {
      clearNoteError()
      setEditorMode('closed')
      setShowsHabitNotes(section.targetType === 'habits')
      if (section.targetType === 'habits') clearDraft()
      else selectTarget(section)
    })

  const handleCreateNote = () =>
    leaveEditor(() => {
      clearNoteError()
      clearDraft()
      setShowsHabitNotes(false)
      setNewNoteTarget(target && 'targetId' in target ? target : null)
      setEditorMode('new')
    })

  const handleSelectNote = (id: string) => {
    const note = notes.find((item) => item.id === id)
    if (!note) return
    leaveEditor(() => {
      setEditorMode('closed')
      startEditing(note)
    })
  }

  const handleSave = async () => {
    const saved = await saveDraft(editorMode === 'new' ? newNoteTarget : null)
    if (saved) setEditorMode('closed')
  }

  const handleDelete = async () => {
    if (noteToDelete && (await deleteNote(noteToDelete.id))) setNoteToDelete(null)
  }

  const renderReader = () => {
    if (isEditorOpen) {
      return (
        <NoteEditor
          draft={draft}
          error={noteError}
          isEditing={editorMode === 'edit'}
          key={editorMode === 'edit' ? selectedNote?.id : 'new-note'}
          onCancel={() => leaveEditor(closeEditor)}
          onChange={setDraft}
          onSave={handleSave}
          onTargetChange={editorMode === 'new' ? setNewNoteTarget : undefined}
          personalGroups={personalGroups}
          saveStatus={saveStatus}
          subjects={subjects}
          target={editorMode === 'edit' ? selectedNote : newNoteTarget}
          targetLabel={selectedNote ? getTargetName(selectedNote) : undefined}
        />
      )
    }

    if (!selectedNote) return null

    return (
      <NoteReader
        actions={
          <>
            <Button
              icon="edit"
              onClick={() => {
                clearNoteError()
                startEditing(selectedNote)
                setEditorMode('edit')
              }}
              variant="secondary"
            >
              Editar
            </Button>
            <ActionMenu
              items={[
                {
                  icon: 'trash',
                  label: 'Eliminar nota',
                  onSelect: () => {
                    clearNoteError()
                    setNoteToDelete(selectedNote)
                  },
                  tone: 'danger',
                },
              ]}
              label={`Acciones de ${selectedNote.title}`}
            />
          </>
        }
        content={selectedNote.contentMarkdown}
        meta={`${getTargetName(selectedNote)}, actualizada ${formatDateTime(selectedNote.updatedAt)}`}
        notice={
          saveStatus === 'saved' ? (
            <Notice className="mt-4" tone="success">
              Nota guardada.
            </Notice>
          ) : null
        }
        onBack={clearDraft}
        title={selectedNote.title}
      />
    )
  }

  const renderNotes = () => {
    if (!notesAreLoaded && !isEditorOpen) {
      return (
        <div className="rounded-panel border border-border bg-surface">
          {noteError ? (
            <EmptyState
              action={
                <Button onClick={() => void loadNotes(target)} variant="secondary">
                  Intentar nuevamente
                </Button>
              }
              description={noteError}
              title="No pudimos cargar tus notas"
            />
          ) : catalogError && !catalogIsLoaded ? null : (
            <SkeletonRows label="Cargando notas" />
          )}
        </div>
      )
    }

    return (
      <NoteBrowser
        emptyState={
          <EmptyState
            action={
              <Button icon="plus" onClick={handleCreateNote}>
                Nueva nota
              </Button>
            }
            description="Guarda aquí apuntes, fórmulas y material de estudio."
            title="Este destino todavía no tiene notas"
          />
        }
        isReaderOpen={isEditorOpen || (isCompact && selectedNote !== null)}
        items={notes.map((note) => ({
          color: getTargetColor(note),
          excerpt: getMarkdownExcerpt(note.contentMarkdown),
          id: note.id,
          meta: `${getTargetName(note)}, ${formatDateTime(note.updatedAt)}`,
          title: note.title,
        }))}
        listLabel="Lista de notas"
        onSelect={handleSelectNote}
        reader={renderReader()}
        selectedId={editorMode === 'new' ? null : (selectedNote?.id ?? null)}
      />
    )
  }

  return (
    <section aria-labelledby="notes-title" className="space-y-5">
      <PageHeader
        actions={
          <Button
            disabled={!hasTargets || editorMode === 'new'}
            icon="plus"
            onClick={handleCreateNote}
          >
            Nueva nota
          </Button>
        }
        title="Notas"
        titleId="notes-title"
      />

      {catalogError ? (
        <Notice
          action={
            <Button
              className="min-h-9 px-3"
              onClick={() => void loadCatalog(true)}
              variant="danger-ghost"
            >
              Intentar nuevamente
            </Button>
          }
          tone="danger"
        >
          {catalogError}
        </Notice>
      ) : null}
      {catalogIsLoaded && !hasTargets ? (
        <Notice>
          Cada nota pertenece a una asignatura o a un grupo personal. Crea primero{' '}
          <Link className="font-medium underline underline-offset-2" to="/subjects">
            una asignatura
          </Link>{' '}
          o{' '}
          <Link className="font-medium underline underline-offset-2" to="/personal-groups">
            un grupo personal
          </Link>
          .
        </Notice>
      ) : null}

      <NoteTargetNavigation
        onSelect={handleSelectSection}
        personalGroups={personalGroups}
        section={showsHabitNotes ? { targetType: 'habits' } : target}
        subjects={subjects}
      />

      {showsHabitNotes ? <HabitNotesLibrary isCompact={isCompact} /> : renderNotes()}

      <ConfirmDialog
        confirmLabel="Eliminar nota"
        description="Esta acción eliminará únicamente esta nota y no se puede deshacer."
        error={noteToDelete ? noteError : null}
        isLoading={saveStatus === 'saving'}
        onCancel={() => {
          clearNoteError()
          setNoteToDelete(null)
        }}
        onConfirm={handleDelete}
        open={noteToDelete !== null}
        title={`¿Eliminar ${noteToDelete?.title ?? 'esta nota'}?`}
      />
      <ConfirmDialog
        cancelLabel="Seguir editando"
        confirmLabel="Descartar cambios"
        description="Lo que escribiste en esta nota todavía no está guardado."
        onCancel={() => setPendingLeave(null)}
        onConfirm={() => {
          pendingLeave?.action()
          setPendingLeave(null)
        }}
        open={pendingLeave !== null}
        title="¿Descartar los cambios?"
      />
    </section>
  )
}
