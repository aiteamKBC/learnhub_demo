import { CalendarPlus, CalendarRange, Radio } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { useUpcomingIntakes } from '@/features/org/api'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'
import { day } from '@/lib/schedule'

type Row = NonNullable<ReturnType<typeof useUpcomingIntakes>['data']>['items'][number]

function booking(r: Row) {
  const today = new Date().toLocaleDateString('en-CA')
  if (r.booking_open && !r.has_groups) return 'Opens soon'
  if (r.booking_open) return r.booking_closes_on ? `Booking closes ${day(r.booking_closes_on)}` : 'Booking open'
  return r.booking_opens_on && r.booking_opens_on > today ? `Booking opens ${day(r.booking_opens_on)}` : 'Booking closed'
}

/** M37 (live intakes plan L4): announced live intakes of the programmes this company buys seats
 * on, soonest first. Admins can also ask for an intake of their own (M40).
 * Hidden for a company with no programme seats (nothing to tell it about). */
export function UpcomingIntakesCard() {
  const q = useUpcomingIntakes()
  if (q.data && !q.data.has_programmes) return null
  return (
    <Card>
      <CardHeader
        title="Upcoming live intakes"
        description="New dates for the programmes your company buys"
        action={
          q.data?.can_book ? (
            <Button size="sm" variant="secondary" asChild>
              <Link to="/business/intake-requests?new=1">
                <CalendarPlus /> Request your own intake
              </Link>
            </Button>
          ) : null
        }
      />
      <CardBody>
        {q.error ? (
          <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
        ) : !q.data ? (
          <div className="grid gap-2" aria-busy="true">
            {Array.from({ length: 2 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
        ) : q.data.items.length === 0 ? (
          <EmptyState className="py-6" icon={<CalendarRange />} title="No live intakes announced" body="When a programme you buy seats on announces new dates, they show here." />
        ) : (
          <ul className="stagger grid gap-2" aria-label="Upcoming live intakes">
            {q.data.items.map((r) => (
              <li key={r.cohort_id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-border px-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-text">
                  <Radio className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <Link to={`/courses/${r.program_slug}`} className="block truncate text-sm font-semibold hover:text-primary">
                    {r.program_title}
                  </Link>
                  <span className="block text-[13px] text-muted">
                    {r.name}, starts {day(r.start_date)}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge tone={r.booking_open && r.has_groups ? 'success' : 'neutral'}>{booking(r)}</Badge>
                    {r.has_groups && r.places_left != null ? <span className={cn(r.places_left === 0 && 'text-danger')}>{r.places_left === 0 ? 'Fully booked' : `${r.places_left} places left`}</span> : null}
                  </span>
                </span>
                {q.data.can_book && r.booking_open && r.places_left !== 0 ? (
                  r.has_groups ? (
                    <Button size="sm" asChild className="max-sm:w-full">
                      <Link to="/business/program-seats/buy">Book seats</Link>
                    </Button>
                  ) : (
                    <span className="text-xs text-muted">Seats open once the weekly groups are set</span>
                  )
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}
