import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

export type FilterChip<K extends string> = { key: K; label: ReactNode; count?: number | string }

/** A row of pill toggles that filter a list (one is always chosen). Each shows its count when
 * given. Pills are 40 px tall on a phone so they're easy to tap. */
export function FilterChips<K extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  className,
}: {
  options: readonly FilterChip<K>[]
  value: K
  onChange: (key: K) => void
  /** What the group filters, read out by screen readers. */
  label: string
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap', size === 'sm' ? 'gap-1.5' : 'gap-2', className)} role="group" aria-label={label}>
      {options.map((o) => {
        const on = o.key === value
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.key)}
            className={cn(
              'rounded-full border font-medium transition-colors duration-150 max-sm:min-h-10 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]',
              on ? 'border-primary bg-primary text-on-primary' : 'border-border bg-surface text-muted hover:text-text',
            )}
          >
            {o.label}
            {o.count !== undefined ? <span className="tabular opacity-80"> ({o.count})</span> : null}
          </button>
        )
      })}
    </div>
  )
}
