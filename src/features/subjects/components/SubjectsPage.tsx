import { useEffect, useState } from 'react'
import type { Subject } from '../../../types/domain.ts'
import type { SubjectInput } from '../../../services/validation.ts'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { Sheet } from '../../../components/ui/Sheet.tsx'
import { CatalogSection } from '../../catalog/components/CatalogSection.tsx'
import { SubjectForm } from './SubjectForm.tsx'
import { useCatalogStore } from '../../../stores/catalogStore.ts'
import { listCanvasCourseLinks, unlinkCanvasCourse } from '../../../services/canvasService.ts'
import type { CanvasCourseLink } from '../../../types/canvas.ts'

export function SubjectsPage() {
  const subjects = useCatalogStore((state) => state.subjects)
  const isLoaded = useCatalogStore((state) => state.isLoaded)
  const isSaving = useCatalogStore((state) => state.isSaving)
  const error = useCatalogStore((state) => state.error)
  const load = useCatalogStore((state) => state.load)
  const refresh = useCatalogStore((state) => state.refresh)
  const createSubject = useCatalogStore((state) => state.createSubject)
  const updateSubject = useCatalogStore((state) => state.updateSubject)
  const deleteSubject = useCatalogStore((state) => state.deleteSubject)
  const clearError = useCatalogStore((state) => state.clearError)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null)
  const [subjectToDelete, setSubjectToDelete] = useState<Subject | null>(null)
  const [canvasLinks, setCanvasLinks] = useState<CanvasCourseLink[]>([])
  const [canvasCourseToUnlink, setCanvasCourseToUnlink] = useState<CanvasCourseLink | null>(null)
  const [isCanvasUnlinking, setIsCanvasUnlinking] = useState(false)
  const [canvasUnlinkError, setCanvasUnlinkError] = useState<string | null>(null)
  const [canvasUnlinkMessage, setCanvasUnlinkMessage] = useState<string | null>(null)

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    let isActive = true
    void listCanvasCourseLinks()
      .then((links) => {
        if (isActive) setCanvasLinks(links)
      })
      .catch(() => {
        if (isActive) setCanvasLinks([])
      })
    return () => {
      isActive = false
    }
  }, [])

  const openCreateForm = () => {
    clearError()
    setEditingSubject(null)
    setIsFormOpen(true)
  }

  const openEditForm = (subject: Subject) => {
    clearError()
    setEditingSubject(subject)
    setIsFormOpen(true)
  }

  const closeForm = () => {
    clearError()
    setEditingSubject(null)
    setIsFormOpen(false)
  }

  const handleSubmit = async (input: SubjectInput) => {
    const savedSubject = editingSubject
      ? await updateSubject(editingSubject.id, input)
      : await createSubject(input)

    if (savedSubject) {
      closeForm()
    }
  }

  const handleDelete = async () => {
    if (!subjectToDelete) {
      return
    }

    const deleted = await deleteSubject(subjectToDelete.id)

    if (deleted) {
      setSubjectToDelete(null)
    }
  }

  const handleUnlinkCanvasCourse = async () => {
    if (!canvasCourseToUnlink) return

    setIsCanvasUnlinking(true)
    setCanvasUnlinkError(null)
    setCanvasUnlinkMessage(null)
    try {
      await unlinkCanvasCourse(canvasCourseToUnlink.id)
      setCanvasLinks((links) => links.filter((link) => link.id !== canvasCourseToUnlink.id))
      setCanvasUnlinkMessage(`Se desvinculó ${canvasCourseToUnlink.canvasName}. Los eventos históricos se conservaron.`)
      setCanvasCourseToUnlink(null)
    } catch (unlinkError) {
      setCanvasUnlinkError(unlinkError instanceof Error ? unlinkError.message : 'No se pudo desvincular el curso de Canvas.')
    } finally {
      setIsCanvasUnlinking(false)
    }
  }

  const subjectCanvasLinks = editingSubject
    ? canvasLinks.filter((link) => link.subjectId === editingSubject.id)
    : []
  const rows = subjects.map((subject) => {
    const courseNames = canvasLinks
      .filter((link) => link.subjectId === subject.id)
      .map((link) => link.canvasName)

    return {
      color: subject.color,
      detail: subject.code,
      id: subject.id,
      name: subject.name,
      note:
        courseNames.length > 0
          ? `Canvas vinculado: ${courseNames.join(', ')}`
          : undefined,
      tileText: subject.abbreviation,
    }
  })
  const findSubject = (id: string) => subjects.find((subject) => subject.id === id)
  const isDialogOpen = isFormOpen || subjectToDelete !== null

  return (
    <CatalogSection
      createLabel="Nueva asignatura"
      description="El color y la abreviación identifican tus eventos académicos."
      emptyDescription="Añade nombre, sigla, abreviación y color para reconocer tus eventos académicos de un vistazo."
      emptyTitle="Todavía no tienes asignaturas"
      error={isDialogOpen ? null : error}
      isLoaded={isLoaded}
      loadingLabel="Cargando asignaturas"
      notice={
        canvasUnlinkMessage ? <Notice tone="success">{canvasUnlinkMessage}</Notice> : null
      }
      onCreate={openCreateForm}
      onDelete={(id) => {
        clearError()
        setSubjectToDelete(findSubject(id) ?? null)
      }}
      onOpen={(id) => {
        const subject = findSubject(id)
        if (subject) openEditForm(subject)
      }}
      onRetry={() => void refresh()}
      rows={rows}
      title="Asignaturas"
    >
      {isFormOpen ? (
        <Sheet
          onClose={closeForm}
          title={editingSubject ? 'Editar asignatura' : 'Nueva asignatura'}
        >
          {error ? (
            <Notice className="mb-5" tone="danger">
              {error}
            </Notice>
          ) : null}
          <SubjectForm
            canvasLinks={subjectCanvasLinks}
            isLoading={isSaving}
            key={editingSubject?.id ?? 'new'}
            onCancel={closeForm}
            onSubmit={handleSubmit}
            onUnlinkCanvasCourse={(link) => {
              setCanvasUnlinkError(null)
              setCanvasCourseToUnlink(link)
            }}
            subject={editingSubject}
          />
        </Sheet>
      ) : null}

      <ConfirmDialog
        confirmLabel="Eliminar asignatura"
        description="Si tiene eventos o notas asociadas, Karenda impedirá la eliminación y conservará todos tus datos."
        error={subjectToDelete ? error : null}
        isLoading={isSaving}
        onCancel={() => {
          clearError()
          setSubjectToDelete(null)
        }}
        onConfirm={handleDelete}
        open={subjectToDelete !== null}
        title={`¿Eliminar ${subjectToDelete?.name ?? 'esta asignatura'}?`}
      />

      <ConfirmDialog
        confirmLabel="Desvincular curso"
        description="El curso dejará de sincronizarse con esta asignatura. Los eventos, vínculos de elementos y datos históricos de Karenda se conservarán."
        error={canvasUnlinkError}
        isLoading={isCanvasUnlinking}
        loadingLabel="Desvinculando…"
        onCancel={() => {
          setCanvasCourseToUnlink(null)
          setCanvasUnlinkError(null)
        }}
        onConfirm={handleUnlinkCanvasCourse}
        open={canvasCourseToUnlink !== null}
        title={`¿Desvincular ${canvasCourseToUnlink?.canvasName ?? 'este curso'}?`}
      />
    </CatalogSection>
  )
}
