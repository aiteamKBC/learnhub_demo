import { CalendarCheck, CalendarDays, CalendarOff, ChevronLeft, ChevronRight, Video } from 'lucide-react'
import type { UseQueryResult } from '@tanstack/react-query'
import { type ReactNode, useMemo } from 'react'

import { BackLink } from '@/components/layout/BackLink'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Toolbar } from '@/features/console/money-ui'
import { type DeliveryCalendar, type DeliveryDayOff, type DeliveryEvent, useDeliveryCalendar, useDeliveryCohorts } from '@/features/curriculum/api'
import { useTutors } from '@/features/programs/api'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

type View = 'month' | 'week'
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Local calendar days as "YYYY-MM-DD" (the browser's own day, never shifted through UTC).
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date()
  return Number.isNaN(d.getTime()) ? new Date() : d
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const monday = (d: Date) => addDays(d, -((d.getDay() + 6) % 7))

function range(view: View, anchor: Date): { start: Date; end: Date; title: string } {
  if (view === 'week') {
    const start = monday(anchor)
    const end = addDays(start, 6)
    const fmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
    return { start, end, title: `${fmt.format(start)} – ${fmt.format(end)} ${end.getFullYear()}` }
  }
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  return { start: monday(first), end: addDays(monday(last), 6), title: first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) }
}

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const agendaDayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

function EventChip({ e, compact }: { e: DeliveryEvent; compact?: boolean }) {
  const cancelled = e.status === 'cancelled'
  const label = `${timeFmt.format(new Date(e.starts_at))} ${e.title}${e.group_name ? `, ${e.group_name}` : ''}${e.cohort_name ? `, ${e.cohort_name}` : ''}${cancelled ? ' (cancelled)' : ''}`
  const cls = cn(
    'block truncate rounded-md border-l-2 px-1.5 py-0.5 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
    e.kind === 'session' ? 'border-primary bg-primary-soft text-primary-soft-text' : 'border-info bg-info-soft text-text',
    e.url && (e.kind === 'session' ? 'hover:bg-primary-soft/70' : 'hover:bg-info-soft/70'),
    cancelled && 'line-through opacity-60',
  )
  const body = (
    <>
      <span className="tabular font-medium">{timeFmt.format(new Date(e.starts_at))}</span> {compact ? e.group_name ?? e.title : e.title}
    </>
  )
  // a workshop for someone who can't open Workshops: shown, not linked
  return e.url ? (
    <Link to={e.url} title={label} aria-label={label} className={cls}>
      {body}
    </Link>
  ) : (
    <span title={label} aria-label={label} role="note" className={cls}>
      {body}
    </span>
  )
}

function offFor(day: string, off: DeliveryDayOff[]) {
  return off.filter((o) => o.starts_on <= day && o.ends_on >= day)
}

/** /curriculum/delivery/calendar (M31): live sessions and workshops across every cohort, by month
 * or week, with bank holidays and closures shaded. A session opens its cohort. */
export function DeliveryCalendarPage() {
  const [cohort, setCohort] = useUrlState('cohort')
  const [tutor, setTutor] = useUrlState('tutor')
  const cohorts = useDeliveryCohorts({ status: 'current' })
  const tutors = useTutors('')
  const useRange: RangeHook = (start, end) => useDeliveryCalendar(start, end, cohort || undefined, tutor || undefined)
  return (
    <TimetableCalendar
      title="Timetables"
      description="Every live session and workshop across your cohorts. Bank holidays and closures are shaded."
      back={<BackLink fallback={{ to: '/curriculum/delivery', label: 'Delivery' }} />}
      useRange={useRange}
      note={tutor ? <span>Workshops are hidden while a tutor is picked.</span> : null}
      filters={
        <>
          <Select
            aria-label="Filter by cohort"
            value={cohort}
            onValueChange={setCohort}
            className="w-auto max-w-[14rem]"
            options={[
              { value: '', label: 'Every cohort' },
              ...(cohorts.data?.pages[0]?.items ?? []).map((c) => ({ value: c.id, label: `${c.name} · ${c.programme_title}` })),
            ]}
          />
          <Select
            aria-label="Filter by tutor"
            value={tutor}
            onValueChange={setTutor}
            className="w-auto max-w-[12rem]"
            options={[
              { value: '', label: 'Every tutor' },
              ...(tutors.data ?? []).map((t) => ({ value: t.id, label: t.name })),
            ]}
          />
        </>
      }
    />
  )
}

export type RangeHook = (start: string, end: string) => Pick<UseQueryResult<DeliveryCalendar>, 'data' | 'error' | 'refetch' | 'isPlaceholderData'>

/** The month and week calendar (M31), shared with Teaching's Timetable (M32): the page passes its
 * own data hook (called with the shown range) and filters. */
export function TimetableCalendar({ title, description, back, useRange, filters, note, emptyHint = 'Sessions appear once a group’s timetable is planned on its cohort page.' }: { title: string; description: string; back?: ReactNode; useRange: RangeHook; filters?: ReactNode; note?: ReactNode; emptyHint?: string }) {
  const [view, setView] = useUrlState<View>('view', 'month', { allowed: ['month', 'week'] })
  const [at, setAt] = useUrlState('d')
  const anchor = useMemo(() => (at ? parse(at) : new Date()), [at])
  const r = range(view, anchor)
  const cal = useRange(iso(r.start), iso(r.end))
  const today = iso(new Date())

  const days: string[] = []
  for (let d = r.start; d <= r.end; d = addDays(d, 1)) days.push(iso(d))
  const byDay = new Map<string, DeliveryEvent[]>()
  for (const e of cal.data?.events ?? []) {
    const k = iso(new Date(e.starts_at))
    byDay.set(k, [...(byDay.get(k) ?? []), e])
  }
  const off = cal.data?.days_off ?? []
  const month = anchor.getMonth()
  const step = (n: number) => setAt(iso(view === 'week' ? addDays(anchor, 7 * n) : new Date(anchor.getFullYear(), anchor.getMonth() + n, 1)))
  const agenda = days.filter((d) => byDay.has(d) || offFor(d, off).length)

  return (
    <div className="grid gap-6">
      <PageHeader title={title} description={description} back={back} />
      <Card>
        <Toolbar>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label={view === 'week' ? 'Previous week' : 'Previous month'} onClick={() => step(-1)}>
              <ChevronLeft />
            </Button>
            <Button variant="ghost" size="icon" aria-label={view === 'week' ? 'Next week' : 'Next month'} onClick={() => step(1)}>
              <ChevronRight />
            </Button>
            <h2 className="ml-1 min-w-[10rem] text-base font-semibold" aria-live="polite">
              {r.title}
            </h2>
            <Button variant="secondary" size="icon" className="ml-2" aria-label="Go to today" title="Today" onClick={() => setAt('')}>
              <CalendarCheck aria-hidden />
            </Button>
          </div>
          <Tabs value={view} onValueChange={(v) => setView(v as View)}>
            <TabsList aria-label="Calendar view">
              <TabsTrigger value="month">Month</TabsTrigger>
              <TabsTrigger value="week">Week</TabsTrigger>
            </TabsList>
          </Tabs>
          {filters}
        </Toolbar>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-primary" aria-hidden /> Live session
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-info" aria-hidden /> Workshop
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-warning-soft ring-1 ring-warning/40" aria-hidden /> Bank holiday or closure
          </span>
          {note}
        </div>
        {cal.error ? (
          <ErrorState message={(cal.error as Error).message} onRetry={() => void cal.refetch()} />
        ) : !cal.data ? (
          <div className="p-4" aria-busy="true" aria-label="Loading the calendar">
            <Skeleton className="h-[28rem]" />
          </div>
        ) : (
          <div className={cn('animate-reveal transition-opacity duration-200', cal.isPlaceholderData && 'opacity-60')}>
            {cal.data.truncated ? <p className="mx-5 mb-3 rounded-lg bg-warning-soft p-3 text-sm">There are too many events to show at once. Pick a cohort or a tutor to narrow it down.</p> : null}
            {/* phones: a list of the days that have something on */}
            <div className="md:hidden">
              {!agenda.length ? (
                <EmptyState icon={<CalendarDays />} title="Nothing planned" body={`No sessions or workshops ${view === 'week' ? 'this week' : 'this month'}.`} />
              ) : (
                <ol className="stagger divide-y divide-border">
                  {agenda.map((d) => (
                    <li key={d} className="grid gap-2 px-4 py-3">
                      <p className={cn('text-sm font-semibold', d === today && 'text-primary')}>{agendaDayFmt.format(parse(d))}</p>
                      {offFor(d, off).map((o) => (
                        <p key={`${o.kind}-${o.starts_on}-${o.title}-${o.cohort_name ?? ''}`} className="inline-flex items-center gap-1.5 text-xs text-warning">
                          <CalendarOff className="size-3.5" aria-hidden /> {o.title}
                          {o.cohort_name ? ` (${o.cohort_name})` : ''}
                        </p>
                      ))}
                      {(byDay.get(d) ?? []).map((e) => (
                        <div key={e.id} className="grid gap-0.5">
                          <EventChip e={e} />
                          <p className="truncate pl-2 text-xs text-muted">
                            {[e.cohort_name, e.tutor_name].filter(Boolean).join(' · ') || e.programme_title}
                            {e.online ? ' · online' : ''}
                          </p>
                        </div>
                      ))}
                    </li>
                  ))}
                </ol>
              )}
            </div>
            {/* wider screens: the grid */}
            <div className="hidden px-3 pb-3 md:block">
              <div className="grid grid-cols-7 gap-px overflow-hidden rounded-t-lg border border-b-0 border-border bg-border" aria-hidden>
                {DAY_NAMES.map((n) => (
                  <div key={n} className="bg-surface-2 px-2 py-1.5 text-xs font-medium text-muted">
                    {n}
                  </div>
                ))}
              </div>
              <ol className="grid grid-cols-7 gap-px overflow-hidden rounded-b-lg border border-border bg-border" aria-label={r.title}>
                {days.map((d) => {
                  const date = parse(d)
                  const events = byDay.get(d) ?? []
                  const dayOff = offFor(d, off)
                  const outside = view === 'month' && date.getMonth() !== month
                  const max = view === 'week' ? 12 : 3
                  return (
                    <li
                      key={d}
                      aria-label={`${agendaDayFmt.format(date)}: ${events.length} ${events.length === 1 ? 'event' : 'events'}${dayOff.length ? `, ${dayOff.map((o) => o.title).join(', ')}` : ''}`}
                      className={cn('flex min-w-0 flex-col gap-1 bg-surface p-1.5', view === 'week' ? 'min-h-[22rem]' : 'min-h-[7.5rem]', dayOff.length && 'bg-warning-soft/60', outside && 'opacity-50')}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span className={cn('tabular inline-flex size-6 items-center justify-center rounded-full text-xs', d === today ? 'bg-primary font-semibold text-on-primary' : 'text-muted')}>{date.getDate()}</span>
                        {dayOff.length ? (
                          <span className="truncate text-[11px] text-warning" title={dayOff.map((o) => o.title).join(', ')}>
                            {dayOff[0].title}
                          </span>
                        ) : null}
                      </span>
                      {events.slice(0, max).map((e) => (
                        <EventChip key={e.id} e={e} compact={view === 'month'} />
                      ))}
                      {events.length > max ? (
                        <button type="button" className="rounded px-1.5 text-left text-xs font-medium text-primary hover:text-primary-hover" onClick={() => (setView('week'), setAt(d))}>
                          {events.length - max} more
                        </button>
                      ) : null}
                    </li>
                  )
                })}
              </ol>
              {!cal.data.events.length ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted">
                  <Video className="size-4" aria-hidden /> No sessions or workshops {view === 'week' ? 'this week' : 'this month'}. {emptyHint}
                </p>
              ) : null}
            </div>
          </div>
        )}
      </Card>
      {cal.data && cal.data.events.some((e) => e.status === 'cancelled') ? (
        <p className="text-xs text-muted">
          <Badge tone="neutral">Struck through</Badge> means the session was cancelled.
        </p>
      ) : null}
    </div>
  )
}
