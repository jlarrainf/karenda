import { SelectField } from '../../../components/ui/FormField.tsx'
import type { PersonalGroup, Subject } from '../../../types/domain.ts'

export interface RelationValue {
  personalGroupId: string | null
  subjectId: string | null
}

interface RelationFieldProps {
  error?: string
  id: string
  onChange: (relation: RelationValue) => void
  personalGroups: Pick<PersonalGroup, 'id' | 'name'>[]
  subjects: Pick<Subject, 'id' | 'name'>[]
  value: { personalGroupId?: string | null; subjectId?: string | null }
}

export function RelationField({
  error,
  id,
  onChange,
  personalGroups,
  subjects,
  value,
}: RelationFieldProps) {
  return (
    <SelectField
      error={error}
      id={id}
      label="Asignatura o grupo"
      onChange={(event) => {
        const [kind, relationId = null] = event.target.value.split(':')
        onChange({
          personalGroupId: kind === 'group' ? relationId : null,
          subjectId: kind === 'subject' ? relationId : null,
        })
      }}
      optional
      value={
        value.subjectId
          ? `subject:${value.subjectId}`
          : value.personalGroupId
            ? `group:${value.personalGroupId}`
            : ''
      }
    >
      <option value="">Sin relación</option>
      {subjects.length > 0 ? (
        <optgroup label="Asignaturas">
          {subjects.map((subject) => (
            <option key={subject.id} value={`subject:${subject.id}`}>
              {subject.name}
            </option>
          ))}
        </optgroup>
      ) : null}
      {personalGroups.length > 0 ? (
        <optgroup label="Grupos personales">
          {personalGroups.map((group) => (
            <option key={group.id} value={`group:${group.id}`}>
              {group.name}
            </option>
          ))}
        </optgroup>
      ) : null}
    </SelectField>
  )
}
