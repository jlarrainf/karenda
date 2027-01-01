import { useCalendarStore } from '../../../stores/calendarStore.ts'
import { useCatalogStore } from '../../../stores/catalogStore.ts'
import { eventInputSchema, type EventInput } from '../../../services/validation.ts'
import type { AiEventDraft } from '../../../types/aiEvents.ts'
import type { PersonalGroup, Subject } from '../../../types/domain.ts'
import type { AiEventSaveResult } from '../components/AiEventPromptPanel.tsx'

interface SaveAiEventsCatalog {
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  subjects: Pick<Subject, 'id' | 'name'>[]
}

function normalizeCatalogName(value: string): string {
  return value
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
}

function deriveSubjectCode(name: string): string {
  const words = normalizeCatalogName(name)
    .replace(/[^a-z0-9áéíóúüñ]+/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const initials = words.map((word) => word[0]).join('').toLocaleUpperCase()
  const firstWord = words[0]?.toLocaleUpperCase() ?? 'NUEVA'

  return (words.length > 1 ? initials : firstWord).slice(0, 40) || 'NUEVA'
}

function deriveSubjectAbbreviation(name: string): string {
  return deriveSubjectCode(name).slice(0, 12)
}

function hasOnlyMissingSubjectError(input: EventInput): boolean {
  const result = eventInputSchema.safeParse(input)

  return (
    !result.success &&
    result.error.issues.every((issue) => issue.path[0] === 'subjectId')
  )
}

/** Creates the confirmed subjects and groups first, then the reviewed events. */
export function useSaveAiEvents({
  personalGroups,
  subjects,
}: SaveAiEventsCatalog): (drafts: AiEventDraft[]) => Promise<AiEventSaveResult> {
  const createEvent = useCalendarStore((state) => state.createEvent)
  const createPersonalGroup = useCatalogStore((state) => state.createPersonalGroup)
  const createSubject = useCatalogStore((state) => state.createSubject)

  return async (drafts) => {
    const invalidDraft = drafts.find((draft) => {
      const parsed = eventInputSchema.safeParse(draft.input)
      const proposedSubjectName = draft.newSubjectName?.trim() ?? ''
      const proposedGroupName = draft.newPersonalGroupName?.trim() ?? ''

      return (
        (!parsed.success &&
          !(proposedSubjectName !== '' && hasOnlyMissingSubjectError(draft.input))) ||
        (proposedSubjectName !== '' &&
          (draft.input.kind !== 'academic' || draft.input.subjectId !== null)) ||
        (proposedGroupName !== '' &&
          (draft.input.kind !== 'personal' || draft.input.personalGroupId !== null))
      )
    })

    if (invalidDraft) {
      return {
        created: 0,
        failedIndexes: drafts.map((_, index) => index),
        errorMessage: 'Revisa los borradores antes de guardarlos.',
      }
    }

    const subjectIdsByName = new Map<string, string>()
    let createdSubjects = 0

    for (const draft of drafts) {
      const proposedName = draft.newSubjectName?.trim() ?? ''

      if (!proposedName) {
        continue
      }

      const normalizedName = normalizeCatalogName(proposedName)

      if (subjectIdsByName.has(normalizedName)) {
        continue
      }

      const existingSubject = subjects.find(
        (subject) => normalizeCatalogName(subject.name) === normalizedName,
      )

      if (existingSubject) {
        subjectIdsByName.set(normalizedName, existingSubject.id)
        continue
      }

      const createdSubject = await createSubject({
        abbreviation: deriveSubjectAbbreviation(proposedName),
        code: deriveSubjectCode(proposedName),
        color: '#2F625A',
        name: proposedName,
      })

      if (!createdSubject) {
        const catalogErrorMessage = useCatalogStore.getState().error
        const createdSubjectMessage = createdSubjects
          ? ` Se crearon ${createdSubjects} asignaturas; ningún evento de esta operación se guardó todavía.`
          : ''

        return {
          created: 0,
          createdSubjects,
          failedIndexes: drafts.map((_, index) => index),
          errorMessage:
            (catalogErrorMessage ?? 'No se pudieron crear las asignaturas.') +
            createdSubjectMessage,
        }
      }

      subjectIdsByName.set(normalizedName, createdSubject.id)
      createdSubjects += 1
    }

    const groupIdsByName = new Map<string, string>()
    let createdGroups = 0

    for (const draft of drafts) {
      const proposedName = draft.newPersonalGroupName?.trim() ?? ''

      if (!proposedName) {
        continue
      }

      const normalizedName = normalizeCatalogName(proposedName)

      if (groupIdsByName.has(normalizedName)) {
        continue
      }

      const existingGroup = personalGroups.find(
        (group) => normalizeCatalogName(group.name) === normalizedName,
      )

      if (existingGroup) {
        groupIdsByName.set(normalizedName, existingGroup.id)
        continue
      }

      const createdGroup = await createPersonalGroup({ name: proposedName, color: null })

      if (!createdGroup) {
        const catalogErrorMessage = useCatalogStore.getState().error
        const createdGroupMessage = createdGroups
          ? ` Se crearon ${createdGroups} grupos; ningún evento de esta operación se guardó todavía.`
          : ''

        return {
          created: 0,
          createdSubjects,
          createdGroups,
          failedIndexes: drafts.map((_, index) => index),
          errorMessage:
            (catalogErrorMessage ?? 'No se pudieron crear los grupos personales.') +
            createdGroupMessage,
        }
      }

      groupIdsByName.set(normalizedName, createdGroup.id)
      createdGroups += 1
    }

    const inputs = drafts.map((draft) => {
      const proposedSubjectName = draft.newSubjectName?.trim() ?? ''
      const proposedName = draft.newPersonalGroupName?.trim() ?? ''
      const subjectId = proposedSubjectName
        ? subjectIdsByName.get(normalizeCatalogName(proposedSubjectName))
        : undefined
      const groupId = proposedName
        ? groupIdsByName.get(normalizeCatalogName(proposedName))
        : undefined

      return {
        ...draft.input,
        ...(subjectId ? { subjectId } : {}),
        ...(groupId ? { personalGroupId: groupId } : {}),
      }
    })

    const invalidInput = inputs.find((input) => !eventInputSchema.safeParse(input).success)

    if (invalidInput) {
      return {
        created: 0,
        createdSubjects,
        createdGroups,
        failedIndexes: drafts.map((_, index) => index),
        errorMessage: 'Revisa los borradores antes de guardarlos.',
      }
    }

    let created = 0
    let failedIndexes: number[] = []
    let errorMessage: string | undefined

    for (let index = 0; index < inputs.length; index += 1) {
      const savedEvent = await createEvent(inputs[index]!)

      if (!savedEvent) {
        const eventError = useCalendarStore.getState().error ?? 'No se pudo guardar el evento.'
        errorMessage = createdGroups
          ? `${eventError} También se crearon ${createdGroups} grupos personales; los eventos pendientes conservan esa asociación.`
          : createdSubjects
            ? `${eventError} También se crearon ${createdSubjects} asignaturas; los eventos pendientes conservan esa asociación.`
            : eventError
        failedIndexes = Array.from(
          { length: inputs.length - index },
          (_, offset) => index + offset,
        )
        break
      }

      created += 1
    }

    return { created, createdGroups, createdSubjects, errorMessage, failedIndexes }
  }
}
