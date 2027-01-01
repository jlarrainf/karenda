import { useForm, useWatch } from 'react-hook-form'
import type { PersonalGroup } from '../../../types/domain.ts'
import {
  personalGroupInputSchema,
  type PersonalGroupInput,
} from '../../../services/validation.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { ColorField } from '../../../components/ui/ColorField.tsx'
import { ColorTile } from '../../../components/ui/ColorTile.tsx'
import { TextField } from '../../../components/ui/FormField.tsx'
import { SheetFooter } from '../../../components/ui/Sheet.tsx'
import { NEUTRAL_ITEM_COLOR } from '../../../lib/color/color.ts'

interface PersonalGroupFormProps {
  group: PersonalGroup | null
  isLoading: boolean
  onCancel: () => void
  onSubmit: (input: PersonalGroupInput) => Promise<void>
}

interface PersonalGroupFormValues {
  color: string | null
  name: string
}

export function PersonalGroupForm({
  group,
  isLoading,
  onCancel,
  onSubmit,
}: PersonalGroupFormProps) {
  const {
    control,
    register: registerField,
    handleSubmit,
    clearErrors,
    setError,
    setFocus,
    setValue,
    formState: { errors },
  } = useForm<PersonalGroupFormValues>({
    defaultValues: {
      color: group?.color ?? null,
      name: group?.name ?? '',
    },
    mode: 'onBlur',
  })

  const [color, name] = useWatch({ control, name: ['color', 'name'] })

  const handleFormSubmit = async (values: PersonalGroupFormValues) => {
    clearErrors()
    const parsed = personalGroupInputSchema.safeParse(values)

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0]

        if (field === 'name' || field === 'color') {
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
        void handleSubmit(handleFormSubmit, (formErrors) => {
          if (formErrors.name) setFocus('name')
        })(event)
      }
    >
      <div className="flex items-center gap-4 rounded-control bg-surface-subtle p-4">
        <ColorTile
          className="size-14 text-xl"
          color={color ?? NEUTRAL_ITEM_COLOR}
          text={name.trim().charAt(0).toLocaleUpperCase('es')}
        />
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">
            {name.trim() || 'Nombre del grupo'}
          </p>
          <p className="text-[0.8125rem] leading-5 text-ink-muted">
            Así lo reconocerás en el calendario.
          </p>
        </div>
      </div>

      <TextField
        autoComplete="off"
        data-initial-focus
        error={errors.name?.message}
        id="personal-group-name"
        label="Nombre"
        maxLength={160}
        placeholder="Salud, familia, trabajo…"
        required
        {...registerField('name')}
      />

      <ColorField
        allowsNone
        error={errors.color?.message}
        hint={color ? undefined : 'Sin color se usará un tono neutro.'}
        id="personal-group-color"
        label="Color"
        onChange={(nextColor) => setValue('color', nextColor, { shouldDirty: true })}
        value={color}
      />

      <SheetFooter>
        <Button disabled={isLoading} onClick={onCancel} variant="ghost">
          Cancelar
        </Button>
        <Button isLoading={isLoading} loadingLabel="Guardando…" type="submit">
          {group ? 'Guardar cambios' : 'Guardar grupo'}
        </Button>
      </SheetFooter>
    </form>
  )
}
