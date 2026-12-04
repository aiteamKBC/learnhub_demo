import type { HTMLAttributes, ReactNode } from 'react'

import { cn } from '@/lib/cn'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ui-card min-w-0 rounded-lg border border-border bg-surface shadow-sm', className)} {...props} />
}

export function CardHeader({
  title,
  description,
  action,
  className,
  level = 3,
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
  /** heading level: 2 for a card directly under the page's h1, so no level is skipped */
  level?: 2 | 3
}) {
  const H = level === 2 ? 'h2' : 'h3'
  return (
    <div className={cn('flex items-start justify-between gap-4 px-5 pt-5', className)}>
      <div className="min-w-0">
        <H className="text-[15px] font-semibold tracking-tight text-text">{title}</H>
        {description ? <p className="mt-0.5 text-[13px] text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />
}
