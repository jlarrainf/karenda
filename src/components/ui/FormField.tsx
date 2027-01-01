import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'

interface FieldProps {
  error?: string
  hint?: string
  id: string
  label: string
  /** Marks the field as optional; unmarked fields are required. */
  optional?: boolean
}

interface FormFieldProps extends FieldProps {
  children: ReactNode
}

interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'>, FieldProps {}

interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'>, FieldProps {
  children: ReactNode
}

interface TextAreaFieldProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'>, FieldProps {}

interface SwitchFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'> {
  hint?: string
  id: string
  label: string
}

function getDescribedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(
    (value): value is string => value !== null,
  )

  return ids.length > 0 ? ids.join(' ') : undefined
}

export function FieldMessages({ error, hint, id }: Pick<FieldProps, 'error' | 'hint' | 'id'>) {
  return (
    <>
      {hint ? (
        <p className="text-[0.8125rem] leading-5 text-ink-muted" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="text-[0.8125rem] leading-5 text-danger" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}

function FormField({ children, error, hint, id, label, optional }: FormFieldProps) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label className="block text-sm font-medium text-ink" htmlFor={id}>
        {label}
        {optional ? (
          <span className="ml-1.5 font-normal text-ink-subtle">(opcional)</span>
        ) : null}
      </label>
      {children}
      <FieldMessages error={error} hint={hint} id={id} />
    </div>
  )
}

function joinClassNames(...classNames: (string | undefined)[]): string {
  return classNames.filter(Boolean).join(' ')
}

export function TextField({
  className,
  error,
  hint,
  id,
  label,
  optional,
  ...inputProps
}: TextFieldProps) {
  return (
    <FormField error={error} hint={hint} id={id} label={label} optional={optional}>
      <input
        aria-describedby={getDescribedBy(id, hint, error)}
        aria-invalid={error ? true : undefined}
        {...inputProps}
        className={joinClassNames('field-control', className)}
        id={id}
      />
    </FormField>
  )
}

export function SelectField({
  children,
  className,
  error,
  hint,
  id,
  label,
  optional,
  ...selectProps
}: SelectFieldProps) {
  return (
    <FormField error={error} hint={hint} id={id} label={label} optional={optional}>
      <select
        {...selectProps}
        aria-describedby={getDescribedBy(id, hint, error)}
        aria-invalid={error ? true : undefined}
        className={joinClassNames('field-control', className)}
        id={id}
      >
        {children}
      </select>
    </FormField>
  )
}

export function TextAreaField({
  className,
  error,
  hint,
  id,
  label,
  optional,
  ...textareaProps
}: TextAreaFieldProps) {
  return (
    <FormField error={error} hint={hint} id={id} label={label} optional={optional}>
      <textarea
        {...textareaProps}
        aria-describedby={getDescribedBy(id, hint, error)}
        aria-invalid={error ? true : undefined}
        className={joinClassNames('field-control min-h-24 resize-y py-2.5 leading-6', className)}
        id={id}
      />
    </FormField>
  )
}

export function SwitchField({ hint, id, label, ...inputProps }: SwitchFieldProps) {
  return (
    <label
      className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm font-medium text-ink"
      htmlFor={id}
    >
      <span>
        {label}
        {hint ? (
          <span className="block text-[0.8125rem] font-normal leading-5 text-ink-muted">
            {hint}
          </span>
        ) : null}
      </span>
      <span className="relative inline-flex shrink-0 items-center">
        <input {...inputProps} className="peer sr-only" id={id} type="checkbox" />
        <span
          aria-hidden="true"
          className="h-6 w-10 rounded-full bg-border-strong transition-colors duration-state after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-surface after:shadow-raised after:transition-transform after:duration-state after:content-[''] peer-checked:bg-brand peer-checked:after:translate-x-4 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:opacity-60"
        />
      </span>
    </label>
  )
}

interface ChoiceChipProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  children: ReactNode
}

/** A checkbox shown as a chip, for short multi-selections such as weekdays. */
export function ChoiceChip({ children, className, ...inputProps }: ChoiceChipProps) {
  return (
    <label className={joinClassNames('relative inline-flex cursor-pointer', className)}>
      <input {...inputProps} className="peer sr-only" type="checkbox" />
      <span className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-border-strong bg-surface px-3.5 text-sm font-medium text-ink-muted transition-colors duration-state hover:border-ink-subtle hover:text-ink peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand-strong peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
        {children}
      </span>
    </label>
  )
}
