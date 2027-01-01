import { ColorDot } from '../../../components/ui/ColorTile.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'
import type { NoteFilter, PersonalGroup, Subject } from '../../../types/domain.ts'

export type NoteSection = NoteFilter | { targetType: 'habits' }

interface NoteTargetNavigationProps {
  onSelect: (section: NoteSection) => void
  personalGroups: Pick<PersonalGroup, 'color' | 'id' | 'name'>[]
  section: NoteSection | null
  subjects: Pick<Subject, 'color' | 'id' | 'name'>[]
}

interface TargetChip {
  color?: string
  key: string
  label: string
  section: NoteSection
}

function getSectionKey(section: NoteSection | null): string | null {
  if (!section) return null
  return 'targetId' in section
    ? `${section.targetType}:${section.targetId}`
    : section.targetType
}

export function NoteTargetNavigation({
  onSelect,
  personalGroups,
  section,
  subjects,
}: NoteTargetNavigationProps) {
  const chips: TargetChip[] = [
    {
      key: 'all_subjects',
      label: 'Todos los ramos',
      section: { targetType: 'all_subjects' },
    },
    ...subjects.map((subject) => ({
      color: subject.color,
      key: `subject:${subject.id}`,
      label: subject.name,
      section: { targetId: subject.id, targetType: 'subject' as const },
    })),
    ...personalGroups.map((group) => ({
      color: group.color ?? NEUTRAL_ITEM_COLOR,
      key: `personal_group:${group.id}`,
      label: group.name,
      section: { targetId: group.id, targetType: 'personal_group' as const },
    })),
    { key: 'habits', label: 'Hábitos', section: { targetType: 'habits' } },
  ]
  const selectedKey = getSectionKey(section)

  return (
    <div
      aria-label="Destinos de notas"
      className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0"
      role="group"
    >
      {chips.map((chip) => (
        <button
          aria-pressed={chip.key === selectedKey}
          className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control border px-3.5 text-sm font-medium transition-colors duration-state ${
            chip.key === selectedKey
              ? 'border-brand bg-brand-soft text-brand-strong'
              : 'border-border-strong bg-surface text-ink-muted hover:border-ink-subtle hover:text-ink'
          }`}
          key={chip.key}
          onClick={() => onSelect(chip.section)}
          type="button"
        >
          {chip.color ? <ColorDot color={chip.color} /> : null}
          {chip.label}
        </button>
      ))}
    </div>
  )
}
