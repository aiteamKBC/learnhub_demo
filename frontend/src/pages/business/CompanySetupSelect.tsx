import * as Select from '@radix-ui/react-select'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import type { ComponentProps } from 'react'

const EMPTY = '__empty__'

type Props = Omit<ComponentProps<typeof Select.Trigger>, 'children' | 'value' | 'onChange'> & {
  value: string
  onValueChange: (value: string) => void
  options: readonly { value: string; label: string }[]
  placeholder?: string
  autoComplete?: string
  allowEmpty?: boolean
}

/** Setup's billing requirements are checked by the form before moving on. */
export function CompanySetupSelect({ value, onValueChange, options, placeholder = 'Choose…', autoComplete, allowEmpty = false, ...props }: Props) {
  return (
    <Select.Root value={value || (allowEmpty ? EMPTY : '')} onValueChange={(next) => onValueChange(next === EMPTY ? '' : next)} autoComplete={autoComplete}>
      <Select.Trigger {...props} className="company-setup-select" data-empty={!value}>
        <Select.Value placeholder={placeholder} />
        <Select.Icon><ChevronDown className="size-4" aria-hidden /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={6} collisionPadding={12} className="option-menu company-setup-options">
          <Select.ScrollUpButton className="company-setup-options-scroll"><ChevronUp className="size-4" aria-hidden /></Select.ScrollUpButton>
          <Select.Viewport className="p-2">
            {allowEmpty ? <Select.Item value={EMPTY} className="option-menu__item company-setup-option">
              <Select.ItemText>{placeholder}</Select.ItemText>
              <Select.ItemIndicator><Check className="size-4" aria-hidden /></Select.ItemIndicator>
            </Select.Item> : null}
            {options.map((option) => (
              <Select.Item key={option.value} value={option.value} className="option-menu__item company-setup-option">
                <Select.ItemText>{option.label}</Select.ItemText>
                <Select.ItemIndicator><Check className="size-4" aria-hidden /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="company-setup-options-scroll"><ChevronDown className="size-4" aria-hidden /></Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}
