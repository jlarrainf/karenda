import { useForm, useWatch, type FieldErrors } from 'react-hook-form'
import type { Subject } from '../../../types/domain.ts'
import { subjectInputSchema, type SubjectInput } from '../../../services/validation.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { ColorField } from '../../../components/ui/ColorField.tsx'
import { ColorTile } from '../../../components/ui/ColorTile.tsx'
import { TextField } from '../../../components/ui/FormField.tsx'
import { SheetFooter } from '../../../components/ui/Sheet.tsx'
import type { CanvasCourseLink } from '../../../types/canvas.ts'

interface SubjectFormProps {
  isLoading: boolean
  onCancel: () => void
  onSubmit: (input: SubjectInput) => Promise<void>
  subject: Subject | null
  canvasLinks?: CanvasCourseLink[]
  onUnlinkCanvasCourse?: (link: CanvasCourseLink) => void
}

interface SubjectFormValues {
  abbreviation: string
  code: string
  color: string
  name: string
}

const subjectFieldOrder: (keyof SubjectFormValues)[] = ['name', 'code', 'abbreviation']

function focusFirstSubjectError(
  errors: FieldErrors<SubjectFormValues>,
  setFocus: (name: keyof SubjectFormValues) => void,
) {
  const firstField = subjectFieldOrder.find((field) => errors[field])

  if (firstField) {
    setFocus(firstField)
  }
}

export function SubjectForm({
  isLoading,
  onCancel,
  onSubmit,
  subject,
  canvasLinks = [],
  onUnlinkCanvasCourse,
}: SubjectFormProps) {
  const {
    control,
    register: registerField,
    handleSubmit,
    clearErrors,
    setError,
    setFocus,
    setValue,
    formState: { errors },
  } = useForm<SubjectFormValues>({
    defaultValues: {
      abbreviation: subject?.abbreviation ?? '',
      code: subject?.code ?? '',
      color: subject?.color ?? '#2F625A',
      name: subject?.name ?? '',
    },
    mode: 'onBlur',
  })

  const [abbreviation, color, name] = useWatch({
    control,
    name: ['abbreviation', 'color', 'name'],
  })

  const handleFormSubmit = async (values: SubjectFormValues) => {
    clearErrors()
    const parsed = subjectInputSchema.safeParse(values)

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0]

        if (
          field === 'name' ||
          field === 'code' ||
          field === 'abbreviation' ||
          field === 'color'
        ) {
          setError(field, { message: issue.message, type: 'manual' })
        }
      }
      return
    }

    await onSubmit(parsed.data)
  }

  return (
    <form
      aria-busy={isLoading}
      className="space-y-5"
      noValidate
      onSubmit={(event) =>
        void handleSubmit(handleFormSubmit, (formErrors) =>
          focusFirstSubjectError(formErrors, setFocus),
        )(event)
      }
    >
      <div className="flex items-center gap-4 rounded-control bg-surface-subtle p-4">
        <ColorTile className="size-14" color={color} text={abbreviation.trim()} />
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">
            {name.trim() || 'Nombre de la asignatura'}
          </p>
          <p className="text-[0.8125rem] leading-5 text-ink-muted">
            Así la reconocerás en el calendario.
          </p>
        </div>
      </div>

      <TextField
        autoComplete="off"
        data-initial-focus
        error={errors.name?.message}
        id="subject-name"
        label="Nombre"
        maxLength={160}
        required
        {...registerField('name')}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          autoComplete="off"
          error={errors.code?.message}
          id="subject-code"
          label="Sigla"
          maxLength={40}
          placeholder="MAT1610"
          required
          {...registerField('code')}
        />
        <TextField
          autoComplete="off"
          error={errors.abbreviation?.message}
          id="subject-abbreviation"
          label="Abreviación"
          maxLength={40}
          placeholder="CAL"
          required
          {...registerField('abbreviation')}
        />
      </div>
      <ColorField
        error={errors.color?.message}
        id="subject-color"
        label="Color"
        onChange={(nextColor) =>
          setValue('color', nextColor ?? color, { shouldDirty: true })
        }
        value={color}
      />

      {canvasLinks.length > 0 ? (
        <fieldset className="border-t border-border pt-5">
          <legend className="sr-only">Vínculos Canvas</legend>
          <p className="text-sm font-medium text-ink">Vínculos Canvas</p>
          <p className="mt-1 text-[0.8125rem] leading-5 text-ink-muted">
            Desvincular conserva los eventos y el historial en Karenda.
          </p>
          <ul className="mt-2 divide-y divide-border">
            {canvasLinks.map((link) => (
              <li className="flex items-center justify-between gap-3 py-1.5" key={link.id}>
                <span className="min-w-0 text-sm text-ink">
                  <span className="block break-words">{link.canvasName}</span>
                  {link.canvasCode ? (
                    <span className="block text-ink-muted">{link.canvasCode}</span>
                  ) : null}
                </span>
                {onUnlinkCanvasCourse ? (
                  <Button
                    onClick={() => onUnlinkCanvasCourse(link)}
                    variant="danger-ghost"
                  >
                    Desvincular
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </fieldset>
      ) : null}

      <SheetFooter>
        <Button disabled={isLoading} onClick={onCancel} variant="ghost">
          Cancelar
        </Button>
        <Button isLoading={isLoading} loadingLabel="Guardando…" type="submit">
          {subject ? 'Guardar cambios' : 'Guardar asignatura'}
        </Button>
      </SheetFooter>
    </form>
  )
}
