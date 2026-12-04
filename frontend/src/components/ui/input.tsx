import { forwardRef, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, useId } from 'react'

import { cn } from '@/lib/cn'

const field =
  'ui-field w-full rounded-md border border-border bg-surface px-3 text-base text-text shadow-sm sm:text-sm transition-colors placeholder:text-subtle hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode }>(
  function Input({ className, icon, ...props }, ref) {
    if (!icon) return <input ref={ref} className={cn(field, 'h-10', className)} {...props} />
    return (
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-subtle [&_svg]:size-4">
          {icon}
        </span>
        <input ref={ref} className={cn(field, 'h-10 pl-9', className)} {...props} />
      </div>
    )
  },
)

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(field, 'min-h-24 py-2.5', className)} {...props} />
}

export { NativeSelect } from './native-select'

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-sm font-medium text-text', className)} {...props} />
}

/** Label + control + hint/error, wired with ids for screen readers. */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
}) {
  const id = useId()
  const describedBy = error || hint ? `${id}-desc` : undefined
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {error ? (
        <p id={describedBy} className="text-[13px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={describedBy} className="text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
