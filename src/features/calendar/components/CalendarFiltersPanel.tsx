import type { ChangeEvent, ReactNode } from 'react'
import type { PersonalGroup, Subject } from '../../../types/domain.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { ChoiceChip, TextField } from '../../../components/ui/FormField.tsx'
import { Sheet, SheetFooter } from '../../../components/ui/Sheet.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import type { CalendarFilterArrayKey, CalendarFilters } from '../utils/eventFilters.ts'

interface CalendarFiltersPanelProps {
  filters: CalendarFilters
  onClear: () => void
  onClose: () => void
  onDateChange: (field: 'endDate' | 'startDate', value: string) => void
  /** Provided on phones, where the search lives inside this sheet. */
  onSearchChange?: (value: string) => void
  onToggle: (key: CalendarFilterArrayKey, value: string) => void
  personalGroups: Pick<PersonalGroup, 'color' | 'id' | 'name'>[]
  resultCount: number
  subjects: Pick<Subject, 'color' | 'id' | 'name'>[]
}

interface FilterGroupProps {
  children: ReactNode
  legend: string
}

function FilterGroup({ children, legend }: FilterGroupProps) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium text-ink">{legend}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  )
}

function getDateRangeError(filters: CalendarFilters): string | undefined {
  if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
    return 'La fecha inicial debe ser anterior o igual a la fecha final.'
  }

  return undefined
}

export function CalendarFiltersPanel({
  filters,
  onClear,
  onClose,
  onDateChange,
  onSearchChange,
  onToggle,
  personalGroups,
  resultCount,
  subjects,
}: CalendarFiltersPanelProps) {
  const dateRangeError = getDateRangeError(filters)
  const handleDateChange =
    (field: 'endDate' | 'startDate') => (event: ChangeEvent<HTMLInputElement>) => {
      onDateChange(field, event.target.value)
    }

  return (
    <Sheet dismissOnBackdrop onClose={onClose} title="Filtros de eventos">
      <div className="space-y-6 pt-1">
        {onSearchChange ? (
          <TextField
            autoComplete="off"
            id="calendar-search"
            label="Buscar eventos"
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Título, lugar o asignatura"
            type="search"
            value={filters.search}
          />
        ) : null}

        <FilterGroup legend="Tipo">
          <ChoiceChip
            checked={filters.kinds.includes('academic')}
            onChange={() => onToggle('kinds', 'academic')}
          >
            Académicos
          </ChoiceChip>
          <ChoiceChip
            checked={filters.kinds.includes('personal')}
            onChange={() => onToggle('kinds', 'personal')}
          >
            Personales
          </ChoiceChip>
        </FilterGroup>

        <FilterGroup legend="Estado">
          <ChoiceChip
            checked={filters.statuses.includes('pending')}
            onChange={() => onToggle('statuses', 'pending')}
          >
            Pendientes
          </ChoiceChip>
          <ChoiceChip
            checked={filters.statuses.includes('completed')}
            onChange={() => onToggle('statuses', 'completed')}
          >
            Completados
          </ChoiceChip>
        </FilterGroup>

        {subjects.length > 0 ? (
          <FilterGroup legend="Asignaturas">
            {subjects.map((subject) => (
              <ChoiceChip
                checked={filters.subjectIds.includes(subject.id)}
                key={subject.id}
                onChange={() => onToggle('subjectIds', subject.id)}
              >
                <ColorDot color={subject.color} />
                {subject.name}
              </ChoiceChip>
            ))}
          </FilterGroup>
        ) : null}

        {personalGroups.length > 0 ? (
          <FilterGroup legend="Grupos personales">
            {personalGroups.map((group) => (
              <ChoiceChip
                checked={filters.personalGroupIds.includes(group.id)}
                key={group.id}
                onChange={() => onToggle('personalGroupIds', group.id)}
              >
                <ColorDot color={group.color ?? NEUTRAL_ITEM_COLOR} />
                {group.name}
              </ChoiceChip>
            ))}
          </FilterGroup>
        ) : null}

        <fieldset>
          <legend className="sr-only">Rango de fechas</legend>
          <div className="grid grid-cols-2 gap-3">
            <TextField
              aria-describedby={dateRangeError ? 'calendar-filter-dates-error' : undefined}
              aria-invalid={dateRangeError ? true : undefined}
              id="calendar-filter-start-date"
              label="Desde"
              onChange={handleDateChange('startDate')}
              type="date"
              value={filters.startDate}
            />
            <TextField
              aria-describedby={dateRangeError ? 'calendar-filter-dates-error' : undefined}
              aria-invalid={dateRangeError ? true : undefined}
              id="calendar-filter-end-date"
              label="Hasta"
              onChange={handleDateChange('endDate')}
              type="date"
              value={filters.endDate}
            />
          </div>
          {dateRangeError ? (
            <p
              className="mt-1.5 text-[0.8125rem] leading-5 text-danger"
              id="calendar-filter-dates-error"
              role="alert"
            >
              {dateRangeError}
            </p>
          ) : null}
        </fieldset>
      </div>

      <SheetFooter>
        <Button onClick={onClear} variant="ghost">
          Limpiar filtros
        </Button>
        <Button onClick={onClose}>
          {resultCount === 1 ? 'Ver 1 evento' : `Ver ${resultCount} eventos`}
        </Button>
      </SheetFooter>
    </Sheet>
  )
}
