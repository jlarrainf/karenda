import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Note } from '../../../types/domain.ts'
import { useCatalogStore } from '../../../stores/catalogStore.ts'
import { useNoteStore } from '../../../stores/noteStore.ts'
import { createNote, listAllSubjectNotes, listNotes } from '../../../services/noteService.ts'
import { NotesPage } from './NotesPage.tsx'

vi.mock('../../../services/noteService.ts', () => ({
  createNote: vi.fn(),
  deleteNote: vi.fn(),
  listAllSubjectNotes: vi.fn(),
  listNotes: vi.fn(),
  updateNote: vi.fn(),
}))

vi.mock('../../../services/subjectService.ts', () => ({
  createSubject: vi.fn(),
  deleteSubject: vi.fn(),
  listSubjects: vi.fn(),
  updateSubject: vi.fn(),
}))

vi.mock('../../../services/personalGroupService.ts', () => ({
  createPersonalGroup: vi.fn(),
  deletePersonalGroup: vi.fn(),
  listPersonalGroups: vi.fn(),
  updatePersonalGroup: vi.fn(),
}))

const subjectId = '11111111-1111-4111-8111-111111111111'
const groupId = '33333333-3333-4333-8333-333333333333'
const target = { targetId: subjectId, targetType: 'subject' as const }

const note: Note = {
  contentMarkdown: '# Repaso',
  createdAt: '2026-08-30T10:00:00.000Z',
  id: '44444444-4444-4444-8444-444444444444',
  ownerId: '22222222-2222-4222-8222-222222222222',
  targetId: subjectId,
  targetType: 'subject',
  title: 'Repaso de Álgebra',
  updatedAt: '2026-08-30T10:00:00.000Z',
}

const mockedListNotes = vi.mocked(listNotes)
const mockedListAllSubjectNotes = vi.mocked(listAllSubjectNotes)

describe('NotesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useCatalogStore.getState().reset()
    useNoteStore.getState().reset()
    useCatalogStore.setState({
      isLoaded: true,
      isLoading: false,
      personalGroups: [
        {
          color: null,
          createdAt: note.createdAt,
          id: groupId,
          name: 'Salud',
          ownerId: note.ownerId,
          updatedAt: note.updatedAt,
        },
      ],
      subjects: [
        {
          abbreviation: 'ALG',
          code: 'MAT-101',
          color: '#2F625A',
          createdAt: note.createdAt,
          id: subjectId,
          name: 'Álgebra',
          ownerId: note.ownerId,
          updatedAt: note.updatedAt,
        },
      ],
    })
    useNoteStore.setState({
      isLoaded: true,
      target,
      notes: [note],
    })
    mockedListNotes.mockImplementation(async (targetType, targetId) =>
      targetType === target.targetType && targetId === target.targetId ? [note] : [],
    )
    mockedListAllSubjectNotes.mockResolvedValue([note])
  })

  it('opens the first note, lists every subject and explains an empty destination', async () => {
    const user = userEvent.setup()

    render(<NotesPage />)

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Repaso de Álgebra' }),
    ).toBeVisible()
    expect(screen.queryByLabelText(/^Contenido/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Todos los ramos' }))

    await waitFor(() => expect(mockedListAllSubjectNotes).toHaveBeenCalledOnce())
    expect(screen.getByRole('button', { name: 'Todos los ramos' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(screen.getByRole('button', { name: 'Salud' }))

    expect(
      await screen.findByRole('heading', { name: 'Este destino todavía no tiene notas' }),
    ).toBeVisible()
  })

  it('creates a note for the destination chosen in the editor', async () => {
    const user = userEvent.setup()
    const created = { ...note, id: 'note-2', title: 'Matrices' }
    vi.mocked(createNote).mockResolvedValue(created)
    useNoteStore.setState({ target: { targetType: 'all_subjects' } })

    render(<NotesPage />)

    await user.click(await screen.findByRole('button', { name: 'Nueva nota' }))
    await user.type(screen.getByLabelText('Título'), 'Matrices')
    await user.type(screen.getByLabelText('Contenido'), 'Producto de matrices.')
    await user.click(screen.getByRole('button', { name: 'Guardar nota' }))

    expect(screen.getByText('Elige una asignatura o un grupo personal.')).toBeVisible()
    expect(createNote).not.toHaveBeenCalled()

    await user.selectOptions(screen.getByLabelText('Asignatura o grupo'), 'Álgebra')
    await user.click(screen.getByRole('button', { name: 'Guardar nota' }))

    expect(await screen.findByText('Nota guardada.')).toBeVisible()
    expect(createNote).toHaveBeenCalledWith({
      contentMarkdown: 'Producto de matrices.',
      targetId: subjectId,
      targetType: 'subject',
      title: 'Matrices',
    })
    expect(useNoteStore.getState().target).toEqual({ targetType: 'all_subjects' })
  })

  it('asks before discarding unsaved changes', async () => {
    const user = userEvent.setup()

    render(<NotesPage />)

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.type(screen.getByLabelText('Contenido'), ' con ejemplos')
    await user.click(screen.getByRole('button', { name: 'Salud' }))

    const dialog = screen.getByRole('alertdialog', { name: '¿Descartar los cambios?' })
    await user.click(within(dialog).getByRole('button', { name: 'Seguir editando' }))

    expect(screen.getByLabelText('Contenido')).toHaveValue('# Repaso con ejemplos')

    await user.click(screen.getByRole('button', { name: 'Salud' }))
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }))

    expect(screen.queryByLabelText('Contenido')).not.toBeInTheDocument()
    expect(mockedListNotes).toHaveBeenCalledWith('personal_group', groupId)
  })
})
