import { CalendarClock, Search } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { day, Toolbar } from '@/features/console/money-ui'
import { LoadMore } from '@/features/console/ui'
import { type MonthlyPlanFilters, type MonthlyPlanRow, useMonthlyPlans } from '@/features/finance/api'
import { money } from '@/lib/format'
import { useUrlState } from '@/lib/url-state'

type Status = NonNullable<MonthlyPlanFilters['status']>
const STATUS: Record<string, [string, 'success' | 'warning' | 'danger' | 'info' | 'neutral']> = {
  pending: ['Waiting for the first payment', 'neutral'],
  active: ['Paying', 'info'],
  past_due: ['Payment overdue', 'danger'],
  completed: ['Paid in full', 'success'],
  cancelled: ['Cancelled', 'neutral'],
}

function Row({ p }: { p: MonthlyPlanRow }) {
  const [label, tone] = STATUS[p.status] ?? [p.status, 'neutral' as const]
  const pct = p.count ? (100 * p.paid_count) / p.count : 0
  return (
    <li className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_14rem] sm:items-center">
      <span className="min-w-0">
        <span className="block font-semibold break-words">{p.name || p.email}</span>
        <span className="block text-sm break-all text-muted">{p.name ? p.email : null}</span>
        <span className="block text-sm break-words">{p.titles.join(', ') || 'Programme place'}</span>
        <span className="mt-1 block text-xs text-subtle">
          Started {day(p.created_at)}
          {p.status === 'past_due' && p.last_failed_at ? ` · payment failed ${day(p.last_failed_at)}` : ''}
          {p.status === 'past_due' && p.grace_until ? ` · access pauses ${day(p.grace_until)}` : ''}
        </span>
      </span>
      <span className="grid gap-1.5">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold tabular">{money(p.amount_minor, p.currency, p.exponent)} a month</span>
          <Badge tone={tone}>{label}</Badge>
        </span>
        <Progress value={pct} tone={p.status === 'past_due' ? 'danger' : 'primary'} label={`${p.paid_count} of ${p.count} payments made`} />
        <span className="text-xs text-muted tabular">
          {p.paid_count} of {p.count} payments made
        </span>
      </span>
    </li>
  )
}

/** /finance/monthly-plans (M35): learners paying a programme place month by month (M21). Overdue
 * plans keep access for the grace period, then pause until paid; Stripe retries meanwhile. */
export function MonthlyPlansPage() {
  const [status, setStatus] = useStatus()
  const q = useMonthlyPlans({ status })
  const rows = q.data?.pages.flatMap((p) => p.items) ?? []
  return (
    <div className="grid gap-6">
      <PageHeader title="Monthly plans" description="Learners paying for a programme place month by month." />
      <Card className="min-w-0">
        <Toolbar>
          <NativeSelect aria-label="Plan status" value={status} onChange={(e) => setStatus(e.target.value as Status)} className="w-auto">
            <option value="">Every plan</option>
            <option value="active">Paying</option>
            <option value="past_due">Payment overdue</option>
            <option value="pending">Waiting for the first payment</option>
            <option value="completed">Paid in full</option>
            <option value="cancelled">Cancelled</option>
          </NativeSelect>
        </Toolbar>
        {q.error ? (
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        ) : q.isLoading ? (
          <div className="grid gap-3 p-4" aria-busy="true" aria-label="Loading plans">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState icon={status ? <Search /> : <CalendarClock />} title={status ? 'No plans here' : 'No monthly plans yet'} body="A learner who chooses to pay a programme place monthly appears here." />
        ) : (
          <div className="animate-reveal">
            <ul className="stagger grid gap-3 p-3" aria-label="Plans">
              {rows.map((p) => (
                <Row key={p.id} p={p} />
              ))}
            </ul>
            <LoadMore shown={rows.length} noun={rows.length === 1 ? 'plan' : 'plans'} hasMore={!!q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => void q.fetchNextPage()} />
          </div>
        )}
      </Card>
    </div>
  )
}

function useStatus() {
  return useUrlState<Status>('status', '', { allowed: ['', 'pending', 'active', 'past_due', 'completed', 'cancelled'] })
}
