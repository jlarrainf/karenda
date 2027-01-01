import { Button } from '../../../components/ui/Button.tsx'
import { SelectField, SwitchField, TextField } from '../../../components/ui/FormField.tsx'
import { Sheet, SheetFooter } from '../../../components/ui/Sheet.tsx'
import type { Habit, HabitOccurrenceStatus } from '../../../types/domain.ts'

export interface HabitFilters {
  relation: 'all' | 'none' | 'personal_group' | 'subject'
  status: 'all' | HabitOccurrenceStatus
  tracking: 'all' | Habit['trackingType']
}

interface HabitFiltersSheetProps {
  filters: HabitFilters
  includeArchived: boolean
  onChange: (filters: HabitFilters) => void
  onClear: () => void
  onClose: () => void
  onIncludeArchivedChange: (includeArchived: boolean) => void
  onSearchChange: (search: string) => void
  search: string
  showsStatus: boolean
}

export function HabitFiltersSheet({
  filters,
  includeArchived,
  onChange,
  onClear,
  onClose,
  onIncludeArchivedChange,
  onSearchChange,
  search,
  showsStatus,
}: HabitFiltersSheetProps) {
  return (
    <Sheet dismissOnBackdrop onClose={onClose} title="Filtros">
      <div className="space-y-5">
        <TextField
          data-initial-focus
          id="habit-search"
          label="Buscar hábito"
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Nombre del hábito"
          type="search"
          value={search}
        />
        {showsStatus ? (
          <SelectField
            id="habit-status-filter"
            label="Estado"
            onChange={(event) =>
              onChange({
                ...filters,
                status: event.target.value as HabitFilters['status'],
              })
            }
            value={filters.status}
          >
            <option value="all">Todos los estados</option>
            <option value="pending">Pendiente</option>
            <option value="completed">Completado</option>
            <option value="partial">Parcial</option>
            <option value="skipped">Omitido</option>
            <option value="missed">Incumplido</option>
          </SelectField>
        ) : null}
        <SelectField
          id="habit-tracking-filter"
          label="Tipo de seguimiento"
          onChange={(event) =>
            onChange({
              ...filters,
              tracking: event.target.value as HabitFilters['tracking'],
            })
          }
          value={filters.tracking}
        >
          <option value="all">Todos los tipos</option>
          <option value="boolean">Casilla de cumplimiento</option>
          <option value="count">Cantidad</option>
          <option value="duration">Duración</option>
        </SelectField>
        <SelectField
          id="habit-relation-filter"
          label="Relación"
          onChange={(event) =>
            onChange({
              ...filters,
              relation: event.target.value as HabitFilters['relation'],
            })
          }
          value={filters.relation}
        >
          <option value="all">Todas las relaciones</option>
          <option value="subject">Con una asignatura</option>
          <option value="personal_group">Con un grupo personal</option>
          <option value="none">Sin relación</option>
        </SelectField>
        <div className="border-t border-border pt-3">
          <SwitchField
            checked={includeArchived}
            id="habit-include-archived"
            label="Incluir hábitos archivados"
            onChange={(event) => onIncludeArchivedChange(event.target.checked)}
          />
        </div>
      </div>
      <SheetFooter>
        <Button className="mr-auto" onClick={onClear} variant="ghost">
          Limpiar filtros
        </Button>
        <Button onClick={onClose}>Ver hábitos</Button>
      </SheetFooter>
    </Sheet>
  )
}
