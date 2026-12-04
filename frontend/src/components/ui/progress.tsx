import * as P from '@radix-ui/react-progress'

import { cn } from '@/lib/cn'
import { useFill, useInView } from '@/lib/motion'

import './progress.css'

/** Fills from empty when it scrolls into view. */
export function Progress({ value, className, label, title = 'Course progress', showLabel = true }: {
  value: number
  className?: string
  /** Accessible context can be more detailed than the visible title. */
  label?: string
  title?: string
  /** Rating distributions already have labels beside their bars. */
  showLabel?: boolean
}) {
  const v = Number.isNaN(value) ? 0 : Math.max(0, Math.min(100, value))
  const [ref, seen] = useInView<HTMLDivElement>()
  const shown = useFill(v, seen)
  return (
    <div ref={ref} className={cn('progress w-full min-w-0', className)}>
      {showLabel ? (
        <div className="progress-heading" aria-hidden="true">
          <span className="progress-title">{title}</span>
          <span className="progress-value tabular">{Math.round(v)}%</span>
        </div>
      ) : null}
      <P.Root value={v} aria-label={label ?? title} className="progress-track">
        <P.Indicator className="progress-fill transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${shown}%` }} />
      </P.Root>
    </div>
  )
}
