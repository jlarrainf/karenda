import { Button } from '../../../components/ui/Button.tsx'
import { Icon } from '../../../components/ui/Icon.tsx'
import { IconButton } from '../../../components/ui/IconButton.tsx'
import type { CalendarView } from '../../../stores/calendarStore.ts'
import { getPeriodNames, getPeriodTitle } from '../utils/calendarNavigation.ts'
import { CalendarViewSelector } from './CalendarViewSelector.tsx'

interface CalendarToolbarProps {
  activeFilterCount: number
  canvasSync: { isSyncing: boolean; run: () => void } | null
  focusDate: string
  isCompact: boolean
  isLoading: boolean
  onCreate: () => void
  onCreateWithAi: () => void
  onOpenFilters: () => void
  onSearchChange: (value: string) => void
  onShiftPeriod: (direction: -1 | 1) => void
  onToday: () => void
  onViewChange: (view: CalendarView) => void
  search: string
  view: CalendarView
}

function getFiltersLabel(count: number): string {
  return count > 0 ? `Filtros (${count})` : 'Filtros'
}

export function CalendarToolbar({
  activeFilterCount,
  canvasSync,
  focusDate,
  isCompact,
  isLoading,
  onCreate,
  onCreateWithAi,
  onOpenFilters,
  onSearchChange,
  onShiftPeriod,
  onToday,
  onViewChange,
  search,
  view,
}: CalendarToolbarProps) {
  const periodNames = view === 'agenda' ? null : getPeriodNames(view)
  const title = (
    <h1
      aria-live="polite"
      className={`min-w-0 font-semibold text-ink ${isCompact ? 'truncate text-xl leading-7 tracking-tight' : 'text-title'}`}
    >
      {getPeriodTitle(view, focusDate, isCompact)}
    </h1>
  )
  const periodControls = periodNames ? (
    <div className="flex shrink-0">
      <IconButton
        className={isCompact ? 'w-10' : ''}
        icon="chevronLeft"
        label={periodNames.previous}
        onClick={() => onShiftPeriod(-1)}
      />
      <IconButton
        className={isCompact ? 'w-10' : ''}
        icon="chevronRight"
        label={periodNames.next}
        onClick={() => onShiftPeriod(1)}
      />
    </div>
  ) : null
  const loadingLabel = (
    <span
      className={isLoading ? 'text-[0.8125rem] text-ink-muted' : 'sr-only'}
      role="status"
    >
      {isLoading ? 'Cargando…' : ''}
    </span>
  )
  const canvasButton = canvasSync ? (
    <Button
      icon="refresh"
      isLoading={canvasSync.isSyncing}
      loadingLabel="Sincronizando…"
      onClick={canvasSync.run}
      variant={isCompact ? 'ghost' : 'secondary'}
    >
      Sincronizar Canvas
    </Button>
  ) : null

  if (isCompact) {
    return (
      <header className="space-y-3">
        <div className="flex items-center gap-1">
          {title}
          {periodControls}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <span className="relative">
              <IconButton
                icon="filter"
                label={getFiltersLabel(activeFilterCount)}
                onClick={onOpenFilters}
              />
              {activeFilterCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-1.5 top-1.5 size-2.5 rounded-[3px] border-2 border-canvas bg-now"
                />
              ) : null}
            </span>
            <IconButton
              icon="plus"
              label="Nuevo evento"
              onClick={onCreate}
              variant="primary"
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {periodNames ? (
            <Button className="px-3.5" onClick={onToday} variant="secondary">
              Hoy
            </Button>
          ) : null}
          <CalendarViewSelector onChange={onViewChange} stretch value={view} />
        </div>
        {canvasButton || isLoading ? (
          <div className="flex min-h-6 items-center justify-between gap-3">
            {canvasButton}
            {loadingLabel}
          </div>
        ) : null}
      </header>
    )
  }

  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        {title}
        {periodControls}
        {periodNames ? (
          <Button onClick={onToday} variant="secondary">
            Hoy
          </Button>
        ) : null}
        {loadingLabel}
        <div className="ml-auto flex items-center gap-2">
          <Button icon="plus" onClick={onCreate}>
            Nuevo evento
          </Button>
          <Button icon="assistant" onClick={onCreateWithAi} variant="secondary">
            Agregar con IA
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <CalendarViewSelector onChange={onViewChange} value={view} />
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {canvasButton}
          <label className="relative block" htmlFor="calendar-search">
            <span className="sr-only">Buscar eventos</span>
            <Icon
              className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-ink-subtle"
              name="search"
            />
            <input
              autoComplete="off"
              className="field-control w-64 pl-10"
              id="calendar-search"
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Buscar eventos"
              type="search"
              value={search}
            />
          </label>
          <Button
            aria-haspopup="dialog"
            icon="filter"
            onClick={onOpenFilters}
            variant="secondary"
          >
            {getFiltersLabel(activeFilterCount)}
          </Button>
        </div>
      </div>
    </header>
  )
}
