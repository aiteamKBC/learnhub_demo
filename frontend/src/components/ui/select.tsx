import * as S from '@radix-ui/react-select'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { type ComponentProps, useId } from 'react'

import { cn } from '@/lib/cn'

type SelectProps = Omit<ComponentProps<typeof S.Trigger>, 'children' | 'value' | 'defaultValue' | 'onChange' | 'dir'> & {
  value: string
  onValueChange: (value: string) => void
  options: readonly { value: string; label: string; disabled?: boolean }[]
  name?: string
  required?: boolean
  dir?: 'ltr' | 'rtl'
}

/** A keyboard-accessible select using the shared frosted menu surface. */
export function Select({ value, onValueChange, options, className, name, required, disabled, dir, ...props }: SelectProps) {
  // Radix reserves an empty value for placeholders; filters use it for "Every…".
  const emptyValue = useId()
  return (
    <S.Root value={value === '' ? emptyValue : value} onValueChange={(next) => onValueChange(next === emptyValue ? '' : next)} name={name} required={required} disabled={disabled} dir={dir}>
      <S.Trigger
        {...props}
        className={cn('ui-field flex h-10 w-full min-w-0 items-center justify-between gap-3 rounded-md border border-border bg-surface px-3 text-base text-text shadow-sm transition-colors hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger sm:text-sm [&>span:first-child]:truncate', className)}
      >
        <S.Value />
        <S.Icon className="shrink-0 text-muted"><ChevronDown className="size-4" aria-hidden /></S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className="menu-surface z-50 max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-24px)] overflow-hidden rounded-lg border border-border shadow-lg"
        >
          <S.ScrollUpButton className="flex h-6 items-center justify-center text-muted"><ChevronUp className="size-4" aria-hidden /></S.ScrollUpButton>
          <S.Viewport className="p-1">
            {options.map((option) => (
              <S.Item
                key={option.value}
                value={option.value === '' ? emptyValue : option.value}
                disabled={option.disabled}
                className="relative flex cursor-default items-center rounded-md py-2 pr-9 pl-3 text-sm text-text outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-primary/10 data-[state=checked]:font-medium data-[state=checked]:text-primary"
              >
                <S.ItemText>{option.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2.5"><Check className="size-4" aria-hidden /></S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
          <S.ScrollDownButton className="flex h-6 items-center justify-center text-muted"><ChevronDown className="size-4" aria-hidden /></S.ScrollDownButton>
        </S.Content>
      </S.Portal>
    </S.Root>
  )
}
