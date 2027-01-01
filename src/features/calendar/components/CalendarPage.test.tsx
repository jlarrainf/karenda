import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DatesSetArg } from '@fullcalendar/core'
import type { CalendarEvent, PersonalGroup, Subject } from '../../../types/domain.ts'
import { useCalendarStore } from '../../../stores/calendarStore.ts'
import { useCatalogStore } from '../../../stores/catalogStore.ts'
import { useHabitStore } from '../../../stores/habitStore.ts'
import { useRecurringTaskStore } from '../../../stores/recurringTaskStore.ts'
import { requestAiEventPlan } from '../../../services/aiEventService.ts'
import { CalendarPage } from './CalendarPage.tsx'

const canvasServiceMock = vi.hoisted(() => ({
  getCanvasConnection: vi.fn(),
  synchronizeCanvas: vi.fn(),
}))

vi.mock('../../../services/canvasService.ts', () => canvasServiceMock)

type FullCalendarMockProps = {
  dateClick?: (info: { allDay: boolean; date: Date; view: { type: string } }) => void
  datesSet?: (info: DatesSetArg) => void
}

const fullCalendarMock = vi.hoisted(() => ({
  props: null as FullCalendarMockProps | null,
}))

vi.mock('@fullcalendar/react', () => ({
  default: (props: FullCalendarMockProps) => {
    fullCalendarMock.props = props
    return <div data-testid="full-calendar" />
  },
}))

vi.mock('../../../services/aiEventService.ts', () => ({
  requestAiEventPlan: vi.fn(),
}))

const subjectId = '11111111-1111-4111-8111-111111111111'
const personalGroupId = '33333333-3333-4333-8333-333333333333'

const events: CalendarEvent[] = [
  {
    createdAt: '2026-08-30T10:00:00.000Z',
    description: 'Repasar derivadas.',
    endAt: null,
    id: 'event-academic',
    isAllDay: false,
    kind: 'academic',
    lateSubmissionDays: null,
    lateSubmissionPenaltyDescription: null,
    location: 'Sala 12',
    ownerId: '22222222-2222-4222-8222-222222222222',
    personalGroupId: null,
    startAt: '2099-09-02T10:00:00-03:00',
    status: 'pending',
    subjectId,
    title: 'Control de Álgebra',
    updatedAt: '2026-08-30T10:00:00.000Z',
  },
  {
    createdAt: '2026-08-30T10:00:00.000Z',
    description: null,
    endAt: null,
    id: 'event-personal',
    isAllDay: false,
    kind: 'personal',
    lateSubmissionDays: null,
    lateSubmissionPenaltyDescription: null,
    location: null,
    ownerId: '22222222-2222-4222-8222-222222222222',
    personalGroupId,
    startAt: '2099-09-03T10:00:00-03:00',
    status: 'completed',
    subjectId: null,
    title: 'Cita médica',
    updatedAt: '2026-08-30T10:00:00.000Z',
  },
]

describe('CalendarPage', () => {
  beforeEach(() => {
    useCalendarStore.getState().reset()
    useCatalogStore.getState().reset()
    useHabitStore.getState().reset()
    useRecurringTaskStore.getState().reset()
    fullCalendarMock.props = null
    vi.resetAllMocks()
    canvasServiceMock.getCanvasConnection.mockResolvedValue(null)
    canvasServiceMock.synchronizeCanvas.mockResolvedValue({
      counts: {},
      runId: 'run-1',
      status: 'completed',
    })
  })

  it('shows and executes the Canvas sync action when the connection is active', async () => {
    const user = userEvent.setup()
    const loadEvents = vi.fn().mockResolvedValue(undefined)

    canvasServiceMock.getCanvasConnection.mockResolvedValue({
      authMode: 'personal_access_token',
      canvasBaseUrl: 'https://cursos.canvas.uc.cl',
      id: 'connection-1',
      lastErrorCode: null,
      lastErrorMessage: null,
      lastSyncAt: null,
      nextSyncAt: null,
      status: 'connected',
      timeZone: 'America/Santiago',
      tokenExpiresAt: '2099-09-01T00:00:00.000Z',
    })
    useCalendarStore.setState({ load: loadEvents })

    render(<CalendarPage />)

    await user.click(await screen.findByRole('button', { name: 'Sincronizar Canvas' }))

    expect(canvasServiceMock.synchronizeCanvas).toHaveBeenCalledOnce()
    expect(await screen.findByText('Canvas se sincronizó correctamente.')).toBeVisible()
  })

  it('loads a visible range once when FullCalendar reports it repeatedly', () => {
    const loadEvents = vi.fn().mockResolvedValue(undefined)
    const loadHabitRange = vi.fn().mockResolvedValue(undefined)
    const loadRecurringTasks = vi.fn().mockResolvedValue(undefined)
    const loadCatalog = vi.fn().mockResolvedValue(undefined)
    const originalLoadEvents = useCalendarStore.getState().load
    const originalLoadHabitRange = useHabitStore.getState().loadRange
    const originalLoadRecurringTasks = useRecurringTaskStore.getState().load
    const originalLoadCatalog = useCatalogStore.getState().load

    useCalendarStore.setState({ load: loadEvents })
    useHabitStore.setState({ loadRange: loadHabitRange })
    useRecurringTaskStore.setState({ load: loadRecurringTasks })
    useCatalogStore.setState({ load: loadCatalog })

    try {
      render(<CalendarPage />)

      expect(loadHabitRange).not.toHaveBeenCalled()
      expect(loadRecurringTasks).not.toHaveBeenCalled()

      const datesSet = fullCalendarMock.props?.datesSet
      expect(datesSet).toEqual(expect.any(Function))

      const info = {
        endStr: '2026-10-12T00:00:00-03:00',
        startStr: '2026-08-31T00:00:00-03:00',
        view: { type: 'dayGridMonth' },
      } as DatesSetArg

      datesSet?.(info)
      datesSet?.(info)

      expect(loadEvents).toHaveBeenCalledOnce()
      expect(loadEvents).toHaveBeenCalledWith({
        endAt: info.endStr,
        startAt: info.startStr,
      })
      expect(loadHabitRange).toHaveBeenCalledOnce()
      expect(loadHabitRange).toHaveBeenCalledWith({
        endDate: '2026-10-11',
        startDate: '2026-08-31',
      })
      expect(loadRecurringTasks).toHaveBeenCalledOnce()
    } finally {
      useCalendarStore.setState({ load: originalLoadEvents })
      useHabitStore.setState({ loadRange: originalLoadHabitRange })
      useRecurringTaskStore.setState({ load: originalLoadRecurringTasks })
      useCatalogStore.setState({ load: originalLoadCatalog })
    }
  })

  it('opens the form with the date and time chosen in the grid', () => {
    render(<CalendarPage events={[]} />)

    act(() =>
      fullCalendarMock.props?.dateClick?.({
        allDay: false,
        date: new Date(2026, 8, 10, 15, 30),
        view: { type: 'timeGridWeek' },
      }),
    )

    expect(screen.getByRole('heading', { name: 'Nuevo evento' })).toBeVisible()
    expect(screen.getByLabelText(/^Fecha de inicio/)).toHaveValue('2026-09-10')
    expect(screen.getByLabelText(/^Hora de inicio/)).toHaveValue('15:30')
  })

  it('shares search and filters with the Agenda view', async () => {
    const user = userEvent.setup()

    render(
      <CalendarPage
        events={events}
        personalGroups={[{ color: '#8A5A20', id: personalGroupId, name: 'Salud' }]}
        subjects={[
          {
            abbreviation: 'ALG',
            code: 'MAT-101',
            color: '#2F625A',
            id: subjectId,
            name: 'Álgebra',
          },
        ]}
      />,
    )

    expect(screen.queryByText('2 eventos visibles')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Buscar eventos'), 'algebra')
    expect(screen.getByText('1 evento visible')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Agenda' }))

    expect(screen.getByRole('heading', { name: 'Agenda' })).toBeVisible()
    expect(screen.queryByRole('group', { name: 'Navegación de agenda' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ir a la agenda anterior' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ir a la agenda siguiente' })).not.toBeInTheDocument()
    expect(screen.getByText('Control de Álgebra')).toBeVisible()
    expect(screen.queryByText('Cita médica')).not.toBeInTheDocument()
  })

  it('applies a category filter and clears it from the toolbar', async () => {
    const user = userEvent.setup()

    render(
      <CalendarPage
        events={events}
        personalGroups={[{ color: '#8A5A20', id: personalGroupId, name: 'Salud' }]}
        subjects={[
          {
            abbreviation: 'ALG',
            code: 'MAT-101',
            color: '#2F625A',
            id: subjectId,
            name: 'Álgebra',
          },
        ]}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Filtros' }))
    await user.click(screen.getByLabelText('Personales'))
    await user.click(screen.getByRole('button', { name: 'Ver 1 evento' }))
    await user.click(screen.getByRole('button', { name: 'Agenda' }))

    expect(screen.getByText('1 evento visible')).toBeVisible()
    expect(screen.queryByText('Control de Álgebra')).not.toBeInTheDocument()
    expect(screen.getByText('Cita médica')).toBeVisible()

    await user.click(screen.getAllByRole('button', { name: 'Limpiar filtros' })[0]!)

    expect(screen.queryByText('1 evento visible')).not.toBeInTheDocument()
    expect(screen.getByText('Control de Álgebra')).toBeVisible()
    expect(screen.getByText('Cita médica')).toBeVisible()
  })

  it('creates one confirmed group and associates repeated proposals with it', async () => {
    const user = userEvent.setup()
    const groupId = '44444444-4444-4444-8444-444444444444'
    const createdGroup: PersonalGroup = {
      color: null,
      createdAt: '2026-09-01T10:00:00.000Z',
      id: groupId,
      name: 'Salud',
      ownerId: '22222222-2222-4222-8222-222222222222',
      updatedAt: '2026-09-01T10:00:00.000Z',
    }
    const createPersonalGroup = vi.fn().mockResolvedValue(createdGroup)
    const createEvent = vi.fn().mockResolvedValue(events[0])
    const originalCreatePersonalGroup = useCatalogStore.getState().createPersonalGroup
    const originalCreateEvent = useCalendarStore.getState().createEvent

    useCatalogStore.setState({ createPersonalGroup })
    useCalendarStore.setState({ createEvent })
    vi.mocked(requestAiEventPlan).mockResolvedValue([
      {
        draftId: 'ai-draft-1',
        input: {
          description: null,
          endAt: null,
          isAllDay: true,
          kind: 'personal',
          location: null,
          personalGroupId: null,
          startAt: '2099-09-04',
          status: 'pending',
          subjectId: null,
          title: 'Cita médica',
        },
        newSubjectName: null,
        newPersonalGroupName: 'Salud',
        reviewFlags: ['new_personal_group'],
      },
      {
        draftId: 'ai-draft-2',
        input: {
          description: null,
          endAt: null,
          isAllDay: true,
          kind: 'personal',
          location: null,
          personalGroupId: null,
          startAt: '2099-09-05',
          status: 'pending',
          subjectId: null,
          title: 'Control médico',
        },
        newSubjectName: null,
        newPersonalGroupName: ' salud ',
        reviewFlags: ['new_personal_group'],
      },
    ])

    render(<CalendarPage events={[]} />)

    await user.click(screen.getByRole('button', { name: 'Agregar con IA' }))
    await user.type(screen.getByLabelText('Describe tus eventos'), 'Dos citas médicas.')
    await user.click(screen.getByRole('button', { name: 'Preparar borradores' }))
    await screen.findByText('Revisa tus borradores')
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar eventos (2)' }))

    expect(createPersonalGroup).toHaveBeenCalledOnce()
    expect(createPersonalGroup).toHaveBeenCalledWith({ color: null, name: 'Salud' })
    expect(createEvent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ personalGroupId: groupId }),
    )
    expect(createEvent).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ personalGroupId: groupId }),
    )

    useCatalogStore.setState({ createPersonalGroup: originalCreatePersonalGroup })
    useCalendarStore.setState({ createEvent: originalCreateEvent })
  })

  it('creates one confirmed subject and associates a proposed academic event with it', async () => {
    const user = userEvent.setup()
    const newSubjectId = '55555555-5555-4555-8555-555555555555'
    const createdSubject: Subject = {
      abbreviation: 'CALCULO',
      code: 'CALCULO',
      color: '#2F625A',
      createdAt: '2026-09-01T10:00:00.000Z',
      id: newSubjectId,
      name: 'Cálculo',
      ownerId: '22222222-2222-4222-8222-222222222222',
      updatedAt: '2026-09-01T10:00:00.000Z',
    }
    const createSubject = vi.fn().mockResolvedValue(createdSubject)
    const createEvent = vi.fn().mockResolvedValue(events[0])
    const originalCreateSubject = useCatalogStore.getState().createSubject
    const originalCreateEvent = useCalendarStore.getState().createEvent

    useCatalogStore.setState({ createSubject })
    useCalendarStore.setState({ createEvent })
    vi.mocked(requestAiEventPlan).mockResolvedValue([
      {
        draftId: 'ai-draft-1',
        input: {
          description: null,
          endAt: null,
          isAllDay: true,
          kind: 'academic',
          location: null,
          personalGroupId: null,
          startAt: '2099-09-04',
          status: 'pending',
          subjectId: null,
          title: 'Control de Cálculo',
        },
        newSubjectName: 'Cálculo',
        newPersonalGroupName: null,
        reviewFlags: ['new_subject', 'missing_subject'],
      },
    ])

    render(<CalendarPage events={[]} />)

    await user.click(screen.getByRole('button', { name: 'Agregar con IA' }))
    await user.type(screen.getByLabelText('Describe tus eventos'), 'Control de cálculo.')
    await user.click(screen.getByRole('button', { name: 'Preparar borradores' }))
    await screen.findByText('Revisa tus borradores')
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar eventos (1)' }))

    expect(createSubject).toHaveBeenCalledOnce()
    expect(createSubject).toHaveBeenCalledWith({
      abbreviation: 'CALCULO',
      code: 'CALCULO',
      color: '#2F625A',
      name: 'Cálculo',
    })
    expect(createEvent).toHaveBeenCalledWith(
      expect.objectContaining({ subjectId: newSubjectId }),
    )

    useCatalogStore.setState({ createSubject: originalCreateSubject })
    useCalendarStore.setState({ createEvent: originalCreateEvent })
  })
})
