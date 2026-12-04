import { Children, isValidElement, type OptionHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import { Select } from './select'

type Option = { value: string; label: string; disabled?: boolean }

function optionText(children: ReactNode): string {
  return Children.toArray(children).map((child): string => {
    if (typeof child === 'string' || typeof child === 'number') return String(child)
    return isValidElement<{ children?: ReactNode }>(child) ? optionText(child.props.children) : ''
  }).join('')
}

function readOptions(children: ReactNode, disabled = false): Option[] {
  const options: Option[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement<OptionHTMLAttributes<HTMLOptionElement>>(child)) return
    if (child.type === 'option') {
      const label = child.props.label ?? optionText(child.props.children).replace(/\s+/g, ' ').trim()
      options.push({ value: String(child.props.value ?? label), label, disabled: disabled || child.props.disabled })
    } else {
      options.push(...readOptions(child.props.children, disabled || child.props.disabled))
    }
  })
  return options
}

/** Keeps existing select callers and native form events while showing a frosted popup. */
export function NativeSelect({ className, children, value, defaultValue, onChange, onInvalid, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = readOptions(children)
  const control = useRef<HTMLSelectElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const errorId = useId()
  const [selected, setSelected] = useState(() => String(value ?? defaultValue ?? options.find((option) => !option.disabled)?.value ?? ''))
  const [validationError, setValidationError] = useState('')

  // The browser resolves defaults and changing option lists for uncontrolled selects.
  useLayoutEffect(() => {
    if (control.current) setSelected(control.current.value)
  }, [children, value])

  useEffect(() => {
    const select = control.current
    const form = select?.form
    if (!select || !form) return
    const reset = () => queueMicrotask(() => {
      if (control.current !== select) return
      setSelected(select.value)
      setValidationError('')
    })
    form.addEventListener('reset', reset)
    return () => form.removeEventListener('reset', reset)
  }, [props.form])

  return (
    <>
      <select
        {...props}
        ref={control}
        id={undefined}
        value={value}
        defaultValue={defaultValue}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        autoFocus={false}
        onChange={(event) => {
          setSelected(event.currentTarget.value)
          setValidationError('')
          onChange?.(event)
        }}
        onInvalid={(event) => {
          onInvalid?.(event)
          if (event.defaultPrevented) return
          event.preventDefault()
          setValidationError(event.currentTarget.validationMessage)
          trigger.current?.focus()
        }}
        onFocus={() => trigger.current?.focus()}
      >
        {children}
      </select>
      <Select
        ref={trigger}
        id={props.id}
        className={className}
        value={value === undefined ? selected : String(value)}
        options={options}
        disabled={props.disabled}
        autoFocus={props.autoFocus}
        title={props.title}
        dir={props.dir === 'rtl' ? 'rtl' : props.dir === 'ltr' ? 'ltr' : undefined}
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-labelledby']}
        aria-required={props.required || props['aria-required']}
        aria-invalid={validationError ? true : props['aria-invalid']}
        aria-describedby={[props['aria-describedby'], validationError ? errorId : ''].filter(Boolean).join(' ') || undefined}
        onValueChange={(next) => {
          const select = control.current
          if (!select) return
          select.value = next
          select.dispatchEvent(new Event('change', { bubbles: true }))
        }}
      />
      {validationError ? <span id={errorId} role="alert" className="text-sm text-danger">{validationError}</span> : null}
    </>
  )
}
