import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DatesSetArg } from '@fullcalendar/core'
import type FullCalendar from '@fullcalendar/react'
import { Button } from '../../../components/ui/Button.tsx'
import { Notice } from '../../../components/ui/Notice.tsx'
import { Sheet } from '../../../components/ui/Sheet.tsx'
import { SkeletonRows } from '../../../components/ui/SkeletonRows.tsx'
import { COMPACT_LAYOUT_QUERY, useMediaQuery } from '../../../lib/browser/useMediaQuery.ts'
import { getTodayKey } from '../../../lib/dates/dateLabels.ts'
import {
  getLocalDateKey,
  localDateStartToIso,
  shiftDateKey,
} from '../../../lib/dates/dateUtils.ts'
import { getCanvasConnection, synchronizeCanvas } from '../../../services/canvasService.ts'
import type { EventInput } from '../../../services/validation.ts'
import { useCalendarStore, type CalendarView } from '../../../stores/calendarStore.ts'
import { useCatalogStore } from '../../../stores/catalogStore.ts'
import { useHabitStore } from '../../../stores/habitStore.ts'
import { useRecurringTaskStore } from '../../../stores/recurringTaskStore.ts'
import type { CanvasConnection } from '../../../types/canvas.ts'
import type {
  CalendarDisplayItem,
  CalendarEvent,
  EventKind,
  EventStatus,
  PersonalGroup,
  Subject,
} from '../../../types/domain.ts'
import { useSaveAiEvents } from '../hooks/useSaveAiEvents.ts'
import { getCalendarDisplayItems } from '../utils/calendarDisplayProjection.ts'
import {
  getEventColor,
  mapDisplayItemsToCalendarEvents,
  mapDomainEventsToCalendarEvents,
  type CalendarEventCatalog,
} from '../utils/calendarEventMapper.ts'
import {
  getGridViewType,
  isDateInPeriod,
  shiftPeriod,
} from '../utils/calendarNavigation.ts'
import {
  countActiveCalendarFilters,
  filterCalendarEvents,
  filterDisplayItems,
  hasActiveCalendarFilters,
} from '../utils/eventFilters.ts'
import { getMonthGridDates } from '../utils/monthGrid.ts'
import { AgendaView } from './AgendaView.tsx'
import { AiEventPromptPanel } from './AiEventPromptPanel.tsx'
import { CalendarDisplayDetail } from './CalendarDisplayDetail.tsx'
import { CalendarFiltersPanel } from './CalendarFiltersPanel.tsx'
import { CalendarGrid } from './CalendarGrid.tsx'
import { CalendarToolbar } from './CalendarToolbar.tsx'
import { CompactMonth } from './CompactMonth.tsx'
import { EventDetail } from './EventDetail.tsx'
import { EventForm, type EventSchedulePreset } from './EventForm.tsx'
import { PhoneCalendarStrip } from './PhoneCalendarStrip.tsx'

interface CalendarPageProps {
  events?: CalendarEvent[]
  isEventSaving?: boolean
  onDeleteEvent?: (event: CalendarEvent) => Promise<void>
  onEditEvent?: (event: CalendarEvent) => void
  onToggleEventStatus?: (event: CalendarEvent) => Promise<void>
  personalGroups?: Pick<PersonalGroup, 'id' | 'color' | 'name'>[]
  subjects?: Pick<Subject, 'abbreviation' | 'code' | 'id' | 'color' | 'name'>[]
}

const AGENDA_PROJECTION_DAYS = 14

export function CalendarPage({
  events,
  isEventSaving = false,
  onDeleteEvent,
  onEditEvent,
  onToggleEventStatus,
  personalGroups,
  subjects,
}: CalendarPageProps) {
  const [todayDate] = useState(getTodayKey)
  const [focusDate, setFocusDate] = useState(todayDate)
  const isCompact = useMediaQuery(COMPACT_LAYOUT_QUERY)
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [selectedDisplayItemId, setSelectedDisplayItemId] = useState<string | null>(null)
  const [formKind, setFormKind] = useState<EventKind | null>(null)
  const [schedulePreset, setSchedulePreset] = useState<EventSchedulePreset | null>(null)
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [isAiPromptOpen, setIsAiPromptOpen] = useState(false)
  const [areFiltersOpen, setAreFiltersOpen] = useState(false)
  const [canvasConnection, setCanvasConnection] = useState<CanvasConnection | null>(null)
  const [isCanvasSyncing, setIsCanvasSyncing] = useState(false)
  const [canvasSyncFeedback, setCanvasSyncFeedback] = useState<{ kind: 'error' | 'success'; message: string } | null>(null)
  const calendarRef = useRef<FullCalendar | null>(null)
  const lastRequestedCalendarRangeKey = useRef<string | null>(null)
  const storeEvents = useCalendarStore((state) => state.events)
  const calendarView = useCalendarStore((state) => state.view)
  const filters = useCalendarStore((state) => state.filters)
  const calendarIsLoaded = useCalendarStore((state) => state.isLoaded)
  const calendarIsLoading = useCalendarStore((state) => state.isLoading)
  const calendarIsSaving = useCalendarStore((state) => state.isSaving)
  const calendarError = useCalendarStore((state) => state.error)
  const loadEvents = useCalendarStore((state) => state.load)
  const loadAgenda = useCalendarStore((state) => state.loadAgenda)
  const refreshEvents = useCalendarStore((state) => state.refresh)
  const createEvent = useCalendarStore((state) => state.createEvent)
  const updateEvent = useCalendarStore((state) => state.updateEvent)
  const deleteEvent = useCalendarStore((state) => state.deleteEvent)
  const updateEventStatus = useCalendarStore((state) => state.updateEventStatus)
  const setCalendarView = useCalendarStore((state) => state.setView)
  const setSearch = useCalendarStore((state) => state.setSearch)
  const setFilters = useCalendarStore((state) => state.setFilters)
  const toggleFilterValue = useCalendarStore((state) => state.toggleFilterValue)
  const clearFilters = useCalendarStore((state) => state.clearFilters)
  const clearCalendarError = useCalendarStore((state) => state.clearError)
  const habitOccurrences = useHabitStore((state) => state.occurrences)
  const habitLogs = useHabitStore((state) => state.logs)
  const habitScheduleVersions = useHabitStore((state) => state.versions)
  const habits = useHabitStore((state) => state.habits)
  const habitError = useHabitStore((state) => state.error)
  const habitIsLoading = useHabitStore((state) => state.isLoading)
  const habitRange = useHabitStore((state) => state.range)
  const loadHabitRange = useHabitStore((state) => state.loadRange)
  const clearHabitError = useHabitStore((state) => state.clearError)
  const recurringTasks = useRecurringTaskStore((state) => state.tasks)
  const recurringTaskError = useRecurringTaskStore((state) => state.error)
  const recurringTaskIsLoading = useRecurringTaskStore((state) => state.isLoading)
  const loadRecurringTasks = useRecurringTaskStore((state) => state.load)
  const clearRecurringTaskError = useRecurringTaskStore((state) => state.clearError)
  const storeSubjects = useCatalogStore((state) => state.subjects)
  const storePersonalGroups = useCatalogStore((state) => state.personalGroups)
  const catalogError = useCatalogStore((state) => state.error)
  const loadCatalog = useCatalogStore((state) => state.load)
  const resolvedEvents = events ?? storeEvents
  const resolvedSubjects = subjects ?? storeSubjects
  const resolvedPersonalGroups = personalGroups ?? storePersonalGroups
  const catalog = useMemo<CalendarEventCatalog>(
    () => ({
      personalGroups: resolvedPersonalGroups,
      subjects: resolvedSubjects,
    }),
    [resolvedPersonalGroups, resolvedSubjects],
  )
  const filteredEvents = useMemo(
    () =>
      filterCalendarEvents(
        resolvedEvents,
        filters,
        resolvedSubjects,
        resolvedPersonalGroups,
      ),
    [filters, resolvedEvents, resolvedPersonalGroups, resolvedSubjects],
  )
  const displayItems = useMemo<CalendarDisplayItem[]>(
    () =>
      events === undefined
        ? getCalendarDisplayItems({
            habits,
            habitLogs,
            habitOccurrences,
            habitScheduleVersions,
            rangeEnd: habitRange.endDate,
            rangeStart: habitRange.startDate,
            recurringTasks,
            today: todayDate,
          })
        : [],
    [
      events,
      habitLogs,
      habitOccurrences,
      habitRange.endDate,
      habitRange.startDate,
      habitScheduleVersions,
      habits,
      recurringTasks,
      todayDate,
    ],
  )
  const calendarDisplayItems = useMemo(
    () => filterDisplayItems(displayItems, filters),
    [displayItems, filters],
  )
  const calendarEvents = useMemo(
    () => [
      ...mapDomainEventsToCalendarEvents(filteredEvents, catalog),
      ...mapDisplayItemsToCalendarEvents(calendarDisplayItems),
    ],
    [calendarDisplayItems, catalog, filteredEvents],
  )
  const selectedEvent = useMemo(
    () => resolvedEvents.find((event) => event.id === selectedEventId) ?? null,
    [resolvedEvents, selectedEventId],
  )
  const selectedDisplayItem = useMemo(
    () =>
      calendarDisplayItems.find((item) => item.id === selectedDisplayItemId) ??
      null,
    [calendarDisplayItems, selectedDisplayItemId],
  )
  const isSaving = isEventSaving || calendarIsSaving
  const projectionIsLoading =
    events === undefined && (habitIsLoading || recurringTaskIsLoading)
  const projectionError = events === undefined ? habitError ?? recurringTaskError : null
  const activeFilterCount = countActiveCalendarFilters(filters)
  const hasFilters = hasActiveCalendarFilters(filters)
  const isCompactMonth = isCompact && calendarView === 'month'
  const saveAiEvents = useSaveAiEvents({
    personalGroups: resolvedPersonalGroups,
    subjects: resolvedSubjects,
  })

  const loadPeriod = useCallback(
    (viewKey: string, startAt: string, endAt: string, startDate: string, endDate: string) => {
      if (events !== undefined) return

      const rangeKey = `${viewKey}|${startAt}|${endAt}`
      if (lastRequestedCalendarRangeKey.current === rangeKey) return
      lastRequestedCalendarRangeKey.current = rangeKey

      void loadEvents({ endAt, startAt })
      void loadHabitRange({ endDate, startDate })
      void loadRecurringTasks()
    },
    [events, loadEvents, loadHabitRange, loadRecurringTasks],
  )

  useEffect(() => {
    if (events === undefined) {
      void loadCatalog()
    }
  }, [events, loadCatalog])

  useEffect(() => {
    if (events !== undefined) return
    let isActive = true
    void getCanvasConnection()
      .then((connection) => {
        if (isActive) setCanvasConnection(connection)
      })
      .catch(() => {
        if (isActive) setCanvasConnection(null)
      })
    return () => {
      isActive = false
    }
  }, [events])

  useEffect(() => {
    if (
      events === undefined &&
      !calendarIsLoaded &&
      !calendarIsLoading &&
      !habitIsLoading &&
      !recurringTaskIsLoading
    ) {
      lastRequestedCalendarRangeKey.current = null
    }
  }, [calendarIsLoaded, calendarIsLoading, events, habitIsLoading, recurringTaskIsLoading])

  useEffect(() => {
    if (events !== undefined || calendarView !== 'agenda') return

    lastRequestedCalendarRangeKey.current = null
    void loadAgenda(todayDate)
    void loadHabitRange({
      endDate: shiftDateKey(todayDate, AGENDA_PROJECTION_DAYS - 1),
      startDate: todayDate,
    })
    void loadRecurringTasks()
  }, [calendarView, events, loadAgenda, loadHabitRange, loadRecurringTasks, todayDate])

  const compactMonthDates = useMemo(
    () => (isCompactMonth ? getMonthGridDates(focusDate) : []),
    [focusDate, isCompactMonth],
  )
  const compactStart = compactMonthDates[0]
  const compactEnd = compactMonthDates.at(-1)

  useEffect(() => {
    if (!compactStart || !compactEnd) return

    loadPeriod(
      'compactMonth',
      localDateStartToIso(compactStart),
      localDateStartToIso(shiftDateKey(compactEnd, 1)),
      compactStart,
      compactEnd,
    )
  }, [compactEnd, compactStart, loadPeriod])

  const showPeriod = (view: CalendarView, dateKey: string) => {
    clearCalendarError()
    setFocusDate(dateKey)
    setCalendarView(view)

    if (view !== 'agenda') {
      calendarRef.current?.getApi().changeView(getGridViewType(view), dateKey)
    }
  }

  const handleShiftPeriod = (direction: -1 | 1) => {
    if (calendarView === 'agenda') return
    showPeriod(calendarView, shiftPeriod(calendarView, focusDate, direction, todayDate))
  }

  const handleCanvasSync = async () => {
    setIsCanvasSyncing(true)
    setCanvasSyncFeedback(null)
    try {
      const result = await synchronizeCanvas()
      const warningMessages = Array.isArray(result.counts.warningMessages)
        ? result.counts.warningMessages.filter((warning): warning is string => typeof warning === 'string')
        : []
      setCanvasSyncFeedback({
        kind: 'success',
        message: result.status === 'partial'
          ? warningMessages.length > 0
            ? `Canvas se sincronizó con avisos: ${warningMessages.join(' ')}`
            : 'Canvas se sincronizó con avisos. Consulta el historial de Canvas para conocer el detalle.'
          : 'Canvas se sincronizó correctamente.',
      })
      await refreshEvents()
    } catch (syncError) {
      setCanvasSyncFeedback({
        kind: 'error',
        message: syncError instanceof Error ? syncError.message : 'No se pudo sincronizar Canvas.',
      })
    } finally {
      setIsCanvasSyncing(false)
    }
  }

  const openCreateForm = (preset?: EventSchedulePreset) => {
    const suggestedDate =
      calendarView === 'agenda' || isDateInPeriod(calendarView, focusDate, todayDate)
        ? todayDate
        : focusDate

    clearCalendarError()
    setIsAiPromptOpen(false)
    setSelectedEventId(null)
    setSelectedDisplayItemId(null)
    setEditingEvent(null)
    setSchedulePreset(preset ?? { startDate: suggestedDate })
    setFormKind(resolvedSubjects.length > 0 ? 'academic' : 'personal')
  }

  const closeForm = () => {
    clearCalendarError()
    setEditingEvent(null)
    setFormKind(null)
  }

  const handleEditEvent = (event: CalendarEvent) => {
    setSelectedEventId(null)

    if (onEditEvent) {
      onEditEvent(event)
      return
    }

    clearCalendarError()
    setEditingEvent(event)
    setFormKind(event.kind)
  }

  const handleSaveEvent = async (input: EventInput) => {
    const savedEvent = editingEvent
      ? await updateEvent(editingEvent.id, input)
      : await createEvent(input)

    if (!savedEvent) return

    const startDate = getLocalDateKey(savedEvent.startAt, savedEvent.isAllDay)

    closeForm()
    setAnnouncement(
      editingEvent
        ? `Se guardaron los cambios de ${savedEvent.title}.`
        : `Se creó ${savedEvent.title}.`,
    )

    // Keep the saved event on screen instead of leaving it in another period.
    if (isCompactMonth || (calendarView !== 'agenda' && !isDateInPeriod(calendarView, focusDate, startDate))) {
      showPeriod(calendarView, startDate)
    }
  }

  const handleDeleteEvent = async (event: CalendarEvent) => {
    if (onDeleteEvent) {
      await onDeleteEvent(event)
      return
    }

    const deleted = await deleteEvent(event.id)

    if (!deleted) {
      throw new Error(
        useCalendarStore.getState().error ?? 'No se pudo eliminar el evento.',
      )
    }
  }

  const handleToggleEventStatus = async (event: CalendarEvent) => {
    if (onToggleEventStatus) {
      await onToggleEventStatus(event)
      return
    }

    const nextStatus: EventStatus =
      event.status === 'completed' ? 'pending' : 'completed'
    const updatedEvent = await updateEventStatus(event.id, nextStatus)
    if (updatedEvent) {
      setAnnouncement(
        `${event.title}: ${nextStatus === 'completed' ? 'completado' : 'pendiente'}.`,
      )
    }

    if (!updatedEvent) {
      throw new Error(
        useCalendarStore.getState().error ?? 'No se pudo actualizar el estado.',
      )
    }
  }

  const handleRowToggle = (event: CalendarEvent) => {
    // The page shows the store error next to the calendar.
    void handleToggleEventStatus(event).catch(() => undefined)
  }

  const handleSelectEvent = useCallback((event: CalendarEvent) => {
    setIsAiPromptOpen(false)
    setFormKind(null)
    setEditingEvent(null)
    setSelectedDisplayItemId(null)
    setSelectedEventId(event.id)
  }, [])

  const handleSelectDisplayItem = useCallback((item: CalendarDisplayItem) => {
    setIsAiPromptOpen(false)
    setFormKind(null)
    setEditingEvent(null)
    setSelectedEventId(null)
    setSelectedDisplayItemId(item.id)
  }, [])

  const handleCalendarDatesSet = useCallback(
    (info: DatesSetArg) => {
      loadPeriod(
        info.view.type,
        info.startStr,
        info.endStr,
        info.startStr.slice(0, 10),
        shiftDateKey(info.endStr.slice(0, 10), -1),
      )
    },
    [loadPeriod],
  )

  const handleSelectGridItem = (id: string) => {
    const displayItem = calendarDisplayItems.find((item) => item.id === id)
    if (displayItem) {
      handleSelectDisplayItem(displayItem)
      return
    }

    const event = resolvedEvents.find((item) => item.id === id)
    if (event) handleSelectEvent(event)
  }

  const openAiPrompt = () => {
    clearCalendarError()
    setSelectedEventId(null)
    setSelectedDisplayItemId(null)
    setEditingEvent(null)
    setFormKind(null)
    setIsAiPromptOpen(true)
  }

  const retryLoading = () => {
    clearCalendarError()
    clearHabitError()
    clearRecurringTaskError()
    void refreshEvents()
    void loadCatalog(true)
    void loadHabitRange(habitRange, true)
    void loadRecurringTasks(true)
  }

  const errorMessage = calendarError ?? catalogError ?? projectionError
  const isLoading = calendarIsLoading || projectionIsLoading
  const eventCount = filteredEvents.length
  const showsEmptyPeriod =
    !hasFilters &&
    !isCompactMonth &&
    calendarView !== 'agenda' &&
    calendarIsLoaded &&
    !isLoading &&
    resolvedEvents.length === 0
  const canSyncCanvas =
    canvasConnection?.status === 'connected' || canvasConnection?.status === 'error'

  return (
    <section
      className={`flex flex-col gap-4 ${
        calendarView === 'agenda' || isCompactMonth
          ? ''
          : 'h-[calc(100dvh-2.5rem-var(--bottom-nav-height)-var(--safe-area-inset-top)-var(--safe-area-inset-bottom))] min-h-[34rem] sm:h-[calc(100dvh-3rem-var(--bottom-nav-height)-var(--safe-area-inset-top)-var(--safe-area-inset-bottom))] lg:h-[calc(100dvh-3.75rem)]'
      }`}
    >
      <CalendarToolbar
        activeFilterCount={activeFilterCount}
        canvasSync={
          canSyncCanvas
            ? { isSyncing: isCanvasSyncing, run: () => void handleCanvasSync() }
            : null
        }
        focusDate={focusDate}
        isCompact={isCompact}
        isLoading={isLoading}
        onCreate={() => openCreateForm()}
        onCreateWithAi={openAiPrompt}
        onOpenFilters={() => setAreFiltersOpen(true)}
        onSearchChange={setSearch}
        onShiftPeriod={handleShiftPeriod}
        onToday={() => showPeriod(calendarView, todayDate)}
        onViewChange={(view) => showPeriod(view, focusDate)}
        search={filters.search}
        view={calendarView}
      />

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {events === undefined ? <PhoneCalendarStrip /> : null}

      {canvasSyncFeedback ? (
        <Notice tone={canvasSyncFeedback.kind === 'error' ? 'danger' : 'success'}>
          {canvasSyncFeedback.message}
        </Notice>
      ) : null}

      {errorMessage && !formKind && !isAiPromptOpen ? (
        <Notice
          action={
            <Button onClick={retryLoading} variant="danger-ghost">
              Intentar nuevamente
            </Button>
          }
          tone="danger"
        >
          {errorMessage}
        </Notice>
      ) : null}

      {hasFilters ? (
        <div className="flex min-h-11 items-center justify-between gap-3 rounded-control bg-brand-soft pl-4 pr-1 text-sm text-brand-strong">
          <p aria-live="polite">
            {eventCount === 0
              ? 'Ningún evento coincide'
              : `${eventCount} ${eventCount === 1 ? 'evento visible' : 'eventos visibles'}`}
          </p>
          <button
            className="min-h-11 rounded-control px-3 font-medium hover:underline"
            onClick={clearFilters}
            type="button"
          >
            Limpiar filtros
          </button>
        </div>
      ) : null}

      {showsEmptyPeriod ? (
        <p className="text-sm text-ink-muted">
          No hay eventos en este periodo. Toca un día para crear el primero.
        </p>
      ) : null}

      {calendarView === 'agenda' ? (
        !calendarIsLoaded && calendarIsLoading ? (
          <SkeletonRows label="Cargando agenda" rows={4} />
        ) : (
          <AgendaView
            displayItems={calendarDisplayItems}
            events={filteredEvents}
            hasFilters={hasFilters}
            isSaving={isSaving}
            onClearFilters={clearFilters}
            onCreate={() => openCreateForm()}
            onSelect={handleSelectEvent}
            onSelectDisplayItem={handleSelectDisplayItem}
            onToggleStatus={handleRowToggle}
            personalGroups={resolvedPersonalGroups}
            startDate={todayDate}
            subjects={resolvedSubjects}
          />
        )
      ) : isCompactMonth ? (
        <CompactMonth
          displayItems={calendarDisplayItems}
          events={filteredEvents}
          isSaving={isSaving}
          onCreate={(startDate) => openCreateForm({ startDate })}
          onSelect={handleSelectEvent}
          onSelectDate={setFocusDate}
          onSelectDisplayItem={handleSelectDisplayItem}
          onToggleStatus={handleRowToggle}
          personalGroups={resolvedPersonalGroups}
          selectedDate={focusDate}
          subjects={resolvedSubjects}
          todayKey={todayDate}
        />
      ) : (
        <div className="calendar-panel min-h-0 flex-1 overflow-hidden rounded-panel border border-border bg-surface">
          <CalendarGrid
            events={calendarEvents}
            initialDate={focusDate}
            onCreate={openCreateForm}
            onDatesSet={events === undefined ? handleCalendarDatesSet : undefined}
            onOpenDay={(dateKey) => showPeriod('day', dateKey)}
            onSelectEvent={handleSelectGridItem}
            ref={calendarRef}
            view={calendarView}
          />
        </div>
      )}

      {areFiltersOpen ? (
        <CalendarFiltersPanel
          filters={filters}
          onClear={clearFilters}
          onClose={() => setAreFiltersOpen(false)}
          onDateChange={(field, value) => setFilters({ [field]: value })}
          onSearchChange={isCompact ? setSearch : undefined}
          onToggle={toggleFilterValue}
          personalGroups={resolvedPersonalGroups}
          resultCount={eventCount}
          subjects={resolvedSubjects}
        />
      ) : null}

      {isAiPromptOpen ? (
        <AiEventPromptPanel
          onCancel={() => {
            clearCalendarError()
            setIsAiPromptOpen(false)
          }}
          onSave={saveAiEvents}
          personalGroups={resolvedPersonalGroups}
          subjects={resolvedSubjects}
        />
      ) : null}

      {formKind ? (
        <Sheet
          headerAction={
            editingEvent || !isCompact ? null : (
              <Button icon="assistant" onClick={openAiPrompt} variant="ghost">
                Con IA
              </Button>
            )
          }
          onClose={closeForm}
          title={editingEvent ? 'Editar evento' : 'Nuevo evento'}
        >
          {calendarError ? (
            <Notice className="mb-5" tone="danger">
              {calendarError}
            </Notice>
          ) : null}
          <EventForm
            event={editingEvent}
            isLoading={isSaving}
            key={editingEvent?.id ?? 'new-event'}
            kind={formKind}
            onCancel={closeForm}
            onKindChange={editingEvent ? undefined : setFormKind}
            onSubmit={handleSaveEvent}
            personalGroups={resolvedPersonalGroups}
            schedulePreset={schedulePreset}
            subjects={resolvedSubjects}
          />
        </Sheet>
      ) : null}

      {selectedDisplayItem ? (
        <CalendarDisplayDetail
          item={selectedDisplayItem}
          onClose={() => setSelectedDisplayItemId(null)}
        />
      ) : null}

      {selectedEvent ? (
        <EventDetail
          accentColor={getEventColor(selectedEvent, catalog)}
          event={selectedEvent}
          isLoading={isSaving}
          onClose={() => setSelectedEventId(null)}
          onDelete={handleDeleteEvent}
          onEdit={handleEditEvent}
          onToggleStatus={handleToggleEventStatus}
          personalGroups={resolvedPersonalGroups}
          subjects={resolvedSubjects}
        />
      ) : null}
    </section>
  )
}
