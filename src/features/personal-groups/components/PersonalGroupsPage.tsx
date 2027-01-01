import { useEffect, useState } from 'react'
import type { PersonalGroup } from '../../../types/domain.ts'
import type { PersonalGroupInput } from '../../../services/validation.ts'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { Sheet } from '../../../components/ui/Sheet.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import { CatalogSection } from '../../catalog/components/CatalogSection.tsx'
import { PersonalGroupForm } from './PersonalGroupForm.tsx'
import { useCatalogStore } from '../../../stores/catalogStore.ts'

export function PersonalGroupsPage() {
  const personalGroups = useCatalogStore((state) => state.personalGroups)
  const isLoaded = useCatalogStore((state) => state.isLoaded)
  const isSaving = useCatalogStore((state) => state.isSaving)
  const error = useCatalogStore((state) => state.error)
  const load = useCatalogStore((state) => state.load)
  const refresh = useCatalogStore((state) => state.refresh)
  const createPersonalGroup = useCatalogStore((state) => state.createPersonalGroup)
  const updatePersonalGroup = useCatalogStore((state) => state.updatePersonalGroup)
  const deletePersonalGroup = useCatalogStore((state) => state.deletePersonalGroup)
  const clearError = useCatalogStore((state) => state.clearError)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<PersonalGroup | null>(null)
  const [groupToDelete, setGroupToDelete] = useState<PersonalGroup | null>(null)

  useEffect(() => {
    void load()
  }, [load])

  const openCreateForm = () => {
    clearError()
    setEditingGroup(null)
    setIsFormOpen(true)
  }

  const openEditForm = (group: PersonalGroup) => {
    clearError()
    setEditingGroup(group)
    setIsFormOpen(true)
  }

  const closeForm = () => {
    clearError()
    setEditingGroup(null)
    setIsFormOpen(false)
  }

  const handleSubmit = async (input: PersonalGroupInput) => {
    const savedGroup = editingGroup
      ? await updatePersonalGroup(editingGroup.id, input)
      : await createPersonalGroup(input)

    if (savedGroup) {
      closeForm()
    }
  }

  const handleDelete = async () => {
    if (!groupToDelete) {
      return
    }

    const deleted = await deletePersonalGroup(groupToDelete.id)

    if (deleted) {
      setGroupToDelete(null)
    }
  }

  const rows = personalGroups.map((group) => ({
    color: group.color ?? NEUTRAL_ITEM_COLOR,
    detail: 'Eventos personales',
    id: group.id,
    name: group.name,
    tileText: group.name.trim().charAt(0).toLocaleUpperCase('es'),
  }))
  const findGroup = (id: string) => personalGroups.find((group) => group.id === id)
  const isDialogOpen = isFormOpen || groupToDelete !== null

  return (
    <CatalogSection
      createLabel="Nuevo grupo"
      description="Separan tus compromisos personales por nombre y color."
      emptyDescription="Separa citas, cumpleaños y otros compromisos personales sin mezclarlos con tus eventos académicos."
      emptyTitle="Todavía no tienes grupos personales"
      error={isDialogOpen ? null : error}
      isLoaded={isLoaded}
      loadingLabel="Cargando grupos personales"
      onCreate={openCreateForm}
      onDelete={(id) => {
        clearError()
        setGroupToDelete(findGroup(id) ?? null)
      }}
      onOpen={(id) => {
        const group = findGroup(id)
        if (group) openEditForm(group)
      }}
      onRetry={() => void refresh()}
      rows={rows}
      title="Grupos personales"
    >
      {isFormOpen ? (
        <Sheet
          onClose={closeForm}
          title={editingGroup ? 'Editar grupo personal' : 'Nuevo grupo personal'}
        >
          {error ? (
            <Notice className="mb-5" tone="danger">
              {error}
            </Notice>
          ) : null}
          <PersonalGroupForm
            group={editingGroup}
            isLoading={isSaving}
            key={editingGroup?.id ?? 'new'}
            onCancel={closeForm}
            onSubmit={handleSubmit}
          />
        </Sheet>
      ) : null}

      <ConfirmDialog
        confirmLabel="Eliminar grupo"
        description="Si tiene eventos o notas asociadas, Karenda impedirá la eliminación y conservará todos tus datos."
        error={groupToDelete ? error : null}
        isLoading={isSaving}
        onCancel={() => {
          clearError()
          setGroupToDelete(null)
        }}
        onConfirm={handleDelete}
        open={groupToDelete !== null}
        title={`¿Eliminar ${groupToDelete?.name ?? 'este grupo personal'}?`}
      />
    </CatalogSection>
  )
}
