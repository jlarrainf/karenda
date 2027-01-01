import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.tsx'
import { IconButton } from '../../../components/ui/IconButton.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { PageHeader } from '../../../components/ui/PageHeader.tsx'
import { SegmentedControl } from '../../../components/ui/SegmentedControl.tsx'
import { Sheet } from '../../../components/ui/Sheet.tsx'
import { COMPACT_LAYOUT_QUERY, useMediaQuery } from '../../../lib/browser/useMediaQuery.ts'
import {
  capitalizeFirst,
  formatDateRange,
  formatShortDateRange,
  getTodayKey,
} from '../../../lib/dates/dateLabels.ts'
import type {
  HabitInput,
  HabitLogInput,
  HabitScheduleVersionInput,
} from '../../../services/habitValidation.ts'
import { useCatalogStore } from '../../../stores/catalogStore.ts'
import { useHabitStore, type HabitView } from '../../../stores/habitStore.ts'
import type { AiHabitDraft } from '../../../types/aiHabits.ts'
import type { Habit } from '../../../types/domain.ts'
import {
  getHistoryRange,
  getStatisticsRange,
  shiftHistoryRange,
  shiftStatisticsDate,
  type HistoryLength,
  type StatisticsPeriod,
} from '../utils/habitPeriods.ts'
import { AiHabitPromptPanel } from './AiHabitPromptPanel.tsx'
import { HabitFiltersSheet, type HabitFilters } from './HabitFiltersSheet.tsx'
import { HabitForm } from './HabitForm.tsx'
import { HabitHistoryView } from './HabitHistoryView.tsx'
import { HabitNotesPanel } from './HabitNotesPanel.tsx'
import type { HabitActions } from '../utils/habitActions.ts'
import { HabitStatisticsView } from './HabitStatisticsView.tsx'
import { HabitTodayView } from './HabitTodayView.tsx'
import { HabitWeekStrip } from './HabitWeekStrip.tsx'
import { RecurringTasksView } from './RecurringTasksView.tsx'

type OpenForm = { habit: Habit | null; mode: 'future' | 'habit' }

const EMPTY_FILTERS: HabitFilters = { relation: 'all', status: 'all', tracking: 'all' }
const VIEW_OPTIONS: { label: string; value: HabitView }[] = [
  { label: 'Hoy', value: 'today' },
  { label: 'Historial', value: 'history' },
  { label: 'Estadísticas', value: 'statistics' },
  { label: 'Tareas recurrentes', value: 'tasks' },
]
const COMPACT_VIEW_OPTIONS = VIEW_OPTIONS.map((option) =>
  option.value === 'tasks' ? { ...option, label: 'Tareas' } : option,
)
const HISTORY_OPTIONS: { label: string; value: `${HistoryLength}` }[] = [
  { label: '14 días', value: '14' },
  { label: '28 días', value: '28' },
]
const STATISTICS_OPTIONS: { label: string; value: StatisticsPeriod }[] = [
  { label: 'Día', value: 'day' },
  { label: 'Mes', value: 'month' },
  { label: 'Año', value: 'year' },
]

function getRelationKind(habit: Habit): Exclude<HabitFilters['relation'], 'all'> {
  if (habit.subjectId) return 'subject'
  return habit.personalGroupId ? 'personal_group' : 'none'
}

export function HabitsPage() {
  const isCompact = useMediaQuery(COMPACT_LAYOUT_QUERY)
  const habits = useHabitStore((state) => state.habits)
  const logs = useHabitStore((state) => state.logs)
  const occurrences = useHabitStore((state) => state.occurrences)
  const statistics = useHabitStore((state) => state.statistics)
  const range = useHabitStore((state) => state.range)
  const selectedDate = useHabitStore((state) => state.selectedDate)
  const view = useHabitStore((state) => state.view)
  const isLoaded = useHabitStore((state) => state.isLoaded)
  const isLoading = useHabitStore((state) => state.isLoading)
  const isSaving = useHabitStore((state) => state.isSaving)
  const error = useHabitStore((state) => state.error)
  const search = useHabitStore((state) => state.search)
  const includeArchived = useHabitStore((state) => state.includeArchived)
  const load = useHabitStore((state) => state.load)
  const loadRange = useHabitStore((state) => state.loadRange)
  const createHabit = useHabitStore((state) => state.createHabit)
  const updateHabit = useHabitStore((state) => state.updateHabit)
  const updateLifecycle = useHabitStore((state) => state.updateLifecycle)
  const updateScheduleVersion = useHabitStore((state) => state.updateScheduleVersion)
  const saveLog = useHabitStore((state) => state.saveLog)
  const deleteLog = useHabitStore((state) => state.deleteLog)
  const setView = useHabitStore((state) => state.setView)
  const setSearch = useHabitStore((state) => state.setSearch)
  const setIncludeArchived = useHabitStore((state) => state.setIncludeArchived)
  const clearError = useHabitStore((state) => state.clearError)
  const catalogError = useCatalogStore((state) => state.error)
  const subjects = useCatalogStore((state) => state.subjects)
  const personalGroups = useCatalogStore((state) => state.personalGroups)
  const loadCatalog = useCatalogStore((state) => state.load)
  const [openForm, setOpenForm] = useState<OpenForm | null>(null)
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false)
  const [areFiltersOpen, setAreFiltersOpen] = useState(false)
  const [isCreatingTask, setIsCreatingTask] = useState(false)
  const [notesHabit, setNotesHabit] = useState<Habit | null>(null)
  const [habitToArchive, setHabitToArchive] = useState<Habit | null>(null)
  const [filters, setFilters] = useState<HabitFilters>(EMPTY_FILTERS)
  const [historyLength, setHistoryLength] = useState<HistoryLength>(14)
  const [statisticsPeriod, setStatisticsPeriod] = useState<StatisticsPeriod>('month')
  const today = getTodayKey()

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  // Every view starts at its own current period instead of a stale selection.
  useEffect(() => {
    const currentDate = getTodayKey()
    if (view === 'today') void load(currentDate)
    if (view === 'history') void loadRange(getHistoryRange(currentDate, 14))
    if (view === 'statistics') {
      void loadRange(getStatisticsRange(currentDate, 'month', currentDate))
    }
  }, [load, loadRange, view])

  const normalizedSearch = search.trim().toLocaleLowerCase('es')
  const visibleHabits = habits.filter(
    (habit) =>
      habit.name.toLocaleLowerCase('es').includes(normalizedSearch) &&
      (filters.tracking === 'all' || habit.trackingType === filters.tracking) &&
      (filters.relation === 'all' || getRelationKind(habit) === filters.relation),
  )
  const visibleHabitIds = new Set(visibleHabits.map((habit) => habit.id))
  const dayOccurrences = occurrences.filter(
    (occurrence) =>
      occurrence.localDate === selectedDate && visibleHabitIds.has(occurrence.habitId),
  )
  const filteredDayOccurrences = dayOccurrences.filter(
    (occurrence) => filters.status === 'all' || occurrence.status === filters.status,
  )
  const activeFilterCount =
    Number(normalizedSearch.length > 0) +
    Number(view === 'today' && filters.status !== 'all') +
    Number(filters.tracking !== 'all') +
    Number(filters.relation !== 'all') +
    Number(includeArchived)
  // Saving reloads in place; only a new period shows the skeleton.
  const isPeriodLoading =
    (isLoading && !isSaving && !notesHabit) || (!isLoaded && !error)
  const isDialogOpen = Boolean(
    openForm || isAiPanelOpen || notesHabit || habitToArchive,
  )

  const changeHistoryLength = (length: HistoryLength) => {
    setHistoryLength(length)
    void loadRange(getHistoryRange(range.endDate, length))
  }
  const changeStatisticsPeriod = (period: StatisticsPeriod) => {
    setStatisticsPeriod(period)
    void loadRange(getStatisticsRange(range.endDate, period, today))
  }
  const shiftPeriod = (direction: -1 | 1) => {
    void loadRange(
      view === 'history'
        ? shiftHistoryRange(range, historyLength, direction, today)
        : getStatisticsRange(
            shiftStatisticsDate(range.startDate, statisticsPeriod, direction),
            statisticsPeriod,
            today,
          ),
    )
  }
  const changeView = (nextView: HabitView) => {
    if (nextView === view) return
    clearError()
    setHistoryLength(14)
    setStatisticsPeriod('month')
    setView(nextView)
  }
  const toggleArchived = (nextValue: boolean) => {
    setIncludeArchived(nextValue)
    void loadRange(range, true)
  }
  const clearFilters = () => {
    setFilters(EMPTY_FILTERS)
    setSearch('')
    if (includeArchived) toggleArchived(false)
  }
  const openHabitForm = (form: OpenForm) => {
    clearError()
    setOpenForm(form)
  }
  const closeForm = () => {
    clearError()
    setOpenForm(null)
  }
  const saveHabit = async (input: HabitInput) => {
    const saved = openForm?.habit
      ? await updateHabit(openForm.habit.id, input)
      : await createHabit(input)
    if (saved) closeForm()
  }
  const saveFutureRule = async (input: HabitScheduleVersionInput) => {
    if (await updateScheduleVersion(input)) closeForm()
  }
  const saveAiDrafts = async (drafts: AiHabitDraft[]) => {
    const failedIndexes: number[] = []
    let created = 0
    for (const [index, draft] of drafts.entries()) {
      if (await createHabit(draft.input)) created += 1
      else failedIndexes.push(index)
    }
    if (failedIndexes.length === 0) setIsAiPanelOpen(false)
    return { created, failedIndexes }
  }
  const getRelationName = (habit: Habit): string | null =>
    subjects.find((subject) => subject.id === habit.subjectId)?.name ??
    personalGroups.find((group) => group.id === habit.personalGroupId)?.name ??
    null
  const handleLog = (input: HabitLogInput) => void saveLog(input)
  const handleRemoveLog = (logId: string) => void deleteLog(logId)

  const habitActions: HabitActions = {
    onArchive: (habit) => {
      clearError()
      setHabitToArchive(habit)
    },
    onEdit: (habit) => openHabitForm({ habit, mode: 'habit' }),
    onNote: setNotesHabit,
    onPauseToggle: (habit) =>
      void updateLifecycle(
        habit.id,
        habit.lifecycleStatus === 'active' ? 'paused' : 'active',
      ),
    onScheduleChange: (habit) => openHabitForm({ habit, mode: 'future' }),
  }
  const filtersLabel = `Filtros${activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}`
  const openNewHabit = () => openHabitForm({ habit: null, mode: 'habit' })
  const openAiPanel = () => {
    clearError()
    setIsAiPanelOpen(true)
  }

  const renderHeaderActions = () => {
    if (view === 'tasks') {
      return (
        <Button icon="plus" onClick={() => setIsCreatingTask(true)}>
          Nueva tarea
        </Button>
      )
    }

    if (isCompact) {
      return (
        <>
          <IconButton
            className={activeFilterCount > 0 ? 'bg-brand-soft text-brand-strong' : undefined}
            icon="filter"
            label={filtersLabel}
            onClick={() => setAreFiltersOpen(true)}
          />
          <IconButton
            icon="plus"
            label="Nuevo hábito"
            onClick={openNewHabit}
            variant="primary"
          />
          <IconButton
            icon="assistant"
            label="Agregar con IA"
            onClick={openAiPanel}
            variant="outline"
          />
        </>
      )
    }

    return (
      <>
        <Button icon="plus" onClick={openNewHabit}>
          Nuevo hábito
        </Button>
        <Button icon="assistant" onClick={openAiPanel} variant="secondary">
          Agregar con IA
        </Button>
      </>
    )
  }

  return (
    <section aria-labelledby="habits-page-title" className="mx-auto max-w-4xl space-y-4">
      <PageHeader
        actions={renderHeaderActions()}
        title="Hábitos"
        titleId="habits-page-title"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          kind="current"
          label="Vistas de hábitos"
          onChange={changeView}
          options={isCompact ? COMPACT_VIEW_OPTIONS : VIEW_OPTIONS}
          stretch={isCompact}
          value={view}
        />
        {view !== 'tasks' && !isCompact ? (
          <Button
            icon="filter"
            onClick={() => setAreFiltersOpen(true)}
            variant="secondary"
          >
            {filtersLabel}
          </Button>
        ) : null}
      </div>

      {catalogError ? <Notice tone="danger">{catalogError}</Notice> : null}
      {error && view !== 'tasks' && !isDialogOpen ? (
        <Notice
          action={
            isLoaded ? (
              <Button className="min-h-9 px-3" onClick={clearError} variant="danger-ghost">
                Cerrar aviso
              </Button>
            ) : (
              <Button
                className="min-h-9 px-3"
                onClick={() => void loadRange(range, true)}
                variant="danger-ghost"
              >
                Intentar nuevamente
              </Button>
            )
          }
          tone="danger"
        >
          {error}
        </Notice>
      ) : null}

      {view === 'history' || view === 'statistics' ? (
        <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
          <h2 className="mr-1 text-base font-semibold text-ink">
            {capitalizeFirst(
              (isCompact ? formatShortDateRange : formatDateRange)(
                range.startDate,
                range.endDate,
              ),
            )}
          </h2>
          <IconButton
            icon="chevronLeft"
            label="Periodo anterior"
            onClick={() => shiftPeriod(-1)}
          />
          <IconButton
            disabled={range.endDate >= today}
            icon="chevronRight"
            label="Periodo siguiente"
            onClick={() => shiftPeriod(1)}
          />
          <div className="ml-auto">
            {view === 'history' ? (
              <SegmentedControl
                label="Días del historial"
                onChange={(value) => changeHistoryLength(Number(value) as HistoryLength)}
                options={HISTORY_OPTIONS}
                value={`${historyLength}`}
              />
            ) : (
              <SegmentedControl
                label="Periodo de estadísticas"
                onChange={changeStatisticsPeriod}
                options={STATISTICS_OPTIONS}
                value={statisticsPeriod}
              />
            )}
          </div>
        </div>
      ) : null}

      {view === 'today' ? (
        <>
          <HabitWeekStrip
            completedCount={
              dayOccurrences.filter((occurrence) => occurrence.status === 'completed')
                .length
            }
            date={selectedDate}
            isLoading={isPeriodLoading}
            onDateChange={(date) => void load(date)}
            totalCount={dayOccurrences.length}
          />
          {isLoaded || isPeriodLoading ? (
            <HabitTodayView
              actions={habitActions}
              getRelationName={getRelationName}
              habits={visibleHabits}
              hasActiveFilters={activeFilterCount > 0}
              isLoading={isPeriodLoading}
              isSaving={isSaving}
              logs={logs}
              occurrences={filteredDayOccurrences}
              onClearFilters={clearFilters}
              onCreate={() => openHabitForm({ habit: null, mode: 'habit' })}
              onLog={handleLog}
              onRemoveLog={handleRemoveLog}
            />
          ) : null}
        </>
      ) : null}
      {view === 'history' && (isLoaded || isPeriodLoading) ? (
        <HabitHistoryView
          habits={visibleHabits}
          isLoading={isPeriodLoading}
          isSaving={isSaving}
          logs={logs}
          occurrences={occurrences}
          onLog={handleLog}
          onRemoveLog={handleRemoveLog}
          range={range}
        />
      ) : null}
      {view === 'statistics' && (isLoaded || isPeriodLoading) ? (
        <HabitStatisticsView
          allHabits={habits}
          habits={visibleHabits}
          isLoading={isPeriodLoading}
          logs={logs}
          onConfigured={() => void loadRange(range, true)}
          range={range}
          statistics={statistics}
        />
      ) : null}
      {view === 'tasks' ? (
        <RecurringTasksView
          isCreating={isCreatingTask}
          onCreatingChange={setIsCreatingTask}
          personalGroups={personalGroups}
          subjects={subjects}
        />
      ) : null}

      {openForm ? (
        <Sheet
          onClose={closeForm}
          title={
            openForm.mode === 'future'
              ? 'Cambiar regla futura'
              : openForm.habit
                ? 'Editar hábito'
                : 'Nuevo hábito'
          }
        >
          {error ? (
            <Notice className="mb-5" tone="danger">
              {error}
            </Notice>
          ) : null}
          <HabitForm
            habit={openForm.habit}
            isLoading={isSaving}
            key={`${openForm.mode}-${openForm.habit?.id ?? 'new'}`}
            mode={openForm.mode}
            onCancel={closeForm}
            onSubmit={saveHabit}
            onSubmitFuture={saveFutureRule}
            personalGroups={personalGroups}
            subjects={subjects}
          />
        </Sheet>
      ) : null}
      {isAiPanelOpen ? (
        <AiHabitPromptPanel
          onCancel={() => setIsAiPanelOpen(false)}
          onSave={saveAiDrafts}
          personalGroups={personalGroups}
          subjects={subjects}
        />
      ) : null}
      {areFiltersOpen ? (
        <HabitFiltersSheet
          filters={filters}
          includeArchived={includeArchived}
          onChange={setFilters}
          onClear={clearFilters}
          onClose={() => setAreFiltersOpen(false)}
          onIncludeArchivedChange={toggleArchived}
          onSearchChange={setSearch}
          search={search}
          showsStatus={view === 'today'}
        />
      ) : null}
      {notesHabit ? (
        <HabitNotesPanel
          date={view === 'today' ? selectedDate : today}
          habit={notesHabit}
          onClose={() => {
            clearError()
            setNotesHabit(null)
          }}
        />
      ) : null}
      <ConfirmDialog
        confirmLabel="Archivar hábito"
        description="El hábito se ocultará de la lista activa, pero conservará sus registros, notas y estadísticas. Puedes reanudarlo desde Filtros, con «Incluir hábitos archivados»."
        error={habitToArchive ? error : null}
        isLoading={isSaving}
        loadingLabel="Archivando…"
        onCancel={() => {
          clearError()
          setHabitToArchive(null)
        }}
        onConfirm={async () => {
          if (habitToArchive && (await updateLifecycle(habitToArchive.id, 'archived'))) {
            setHabitToArchive(null)
          }
        }}
        open={habitToArchive !== null}
        title={`¿Archivar ${habitToArchive?.name ?? 'este hábito'}?`}
        tone="primary"
      />
    </section>
  )
}
