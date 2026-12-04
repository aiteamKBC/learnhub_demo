import { AlertOctagon, ArrowLeftRight, BellRing, CalendarClock, ChevronRight, Download, GraduationCap, Mail, ReceiptText, ShieldAlert, ShieldCheck, UserPlus, Users, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { toast } from 'sonner'

import { ApiError } from '@/api/client'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { EmptyState, ErrorState, PageHeader, StatCard } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Ring } from '@/components/ui/ring'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { Tooltip } from '@/components/ui/tooltip'
import { type Dashboard, downloadExport, type RequirementSummary, STATUS, type StatusKey, useDashboard, useRemind, useSummary } from '@/features/compliance/api'
import { SetupChecklistCard } from '@/features/corporate/SetupChecklist'
import { useNavWho } from '@/features/identity/nav-access'
import { useWorkspace } from '@/features/identity/workspace'
import { useOrgNavCounts } from '@/features/org/api'
import { UpcomingIntakesCard } from '@/features/org/UpcomingIntakes'
import { businessNav } from '@/features/org/nav'
import { cn } from '@/lib/cn'
import { relativeDate } from '@/lib/format'
import { useFill, useInView } from '@/lib/motion'
import { visibleNav, waitingFor } from '@/lib/nav'
import { Link } from '@/lib/router'

const ORDER: StatusKey[] = ['compliant', 'expiring_soon', 'in_progress', 'not_started', 'overdue', 'expired', 'exempt']

function toneFor(pct: number) {
  return pct >= 85 ? 'success' : pct >= 65 ? 'warning' : 'danger'
}
const toneText = { success: 'text-success', warning: 'text-warning', danger: 'text-danger' } as const
const toneFill = { success: 'var(--chart-2)', warning: 'var(--chart-3)', danger: 'var(--chart-4)' } as const

/** One requirement: its stacked status bar grows in from the left when it scrolls into view. */
function RequirementRow({ r }: { r: RequirementSummary }) {
  const [ref, seen] = useInView<HTMLLIElement>()
  const k = useFill(1, seen)
  return (
    <li ref={ref}>
      <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate font-medium">{r.requirement__name}</span>
        <span className="shrink-0 text-muted">
          {r.total} {r.total === 1 ? 'person' : 'people'} <span className={cn('ml-2 font-semibold tabular', toneText[toneFor(r.compliance_pct)])}>{r.compliance_pct.toFixed(0)}%</span>
        </span>
      </div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${r.requirement__name}: ${r.compliance_pct}% compliant`}>
        {ORDER.map((key) => {
          const n = r[key]
          return n ? (
            <Tooltip key={key} content={`${STATUS[key].label}: ${n}`}>
              <span className="h-full transition-[width] duration-300 ease-out motion-reduce:transition-none first:rounded-l-full last:rounded-r-full" style={{ width: `${((n / r.total) * 100) * k}%`, background: STATUS[key].color }} />
            </Tooltip>
          ) : null
        })}
      </div>
    </li>
  )
}

function ByRequirement() {
  const { data, isLoading } = useSummary()
  return (
    <Card>
      <CardHeader title="By requirement" description="Where each required course stands across your people" />
      <CardBody>
        {isLoading || !data ? (
          <div className="grid gap-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : data.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck />}
            title="No requirements yet"
            body="Choose the training your people must complete, and progress shows up here."
            action={
              <Button asChild>
                <Link to="/business/requirements">Add a requirement</Link>
              </Button>
            }
          />
        ) : (
          <>
            <ul className="stagger grid gap-5">
              {data.map((r) => (
                <RequirementRow key={r.requirement_id} r={r} />
              ))}
            </ul>
            <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-4 text-xs text-muted">
              {ORDER.map((k) => (
                <li key={k} className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm" style={{ background: STATUS[k].color }} /> {STATUS[k].label}
                </li>
              ))}
            </ul>
          </>
        )}
      </CardBody>
    </Card>
  )
}

function Attention({ rows }: { rows: Dashboard['attention'] }) {
  const remind = useRemind()
  return (
    <Card>
      <CardHeader
        title="Overdue and expired"
        description="The oldest first. Send a reminder, or open the matrix to record or extend."
        action={
          <Button variant="link" size="sm" asChild>
            <Link to="/business/matrix">Open the matrix</Link>
          </Button>
        }
      />
      <div className="mt-3">
        {rows.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title="Everyone is up to date" body="Nobody has overdue or expired training. New gaps show here first." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Person</Th>
                <Th>Requirement</Th>
                <Th>Status</Th>
                <Th className="hidden sm:table-cell">Due</Th>
                <Th className="text-right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody className="stagger">
              {rows.slice(0, 8).map((r) => {
                const s = STATUS[r.status as StatusKey] ?? STATUS.overdue
                return (
                  <Tr key={r.id}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar name={r.member__user__full_name} size="sm" />
                        <span className="font-medium whitespace-nowrap">{r.member__user__full_name}</span>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-muted">{r.requirement__name}</Td>
                    <Td>
                      <Badge tone={s.tone} dot>
                        {s.label}
                      </Badge>
                    </Td>
                    <Td className="hidden whitespace-nowrap text-muted sm:table-cell">{r.due_at ? relativeDate(r.due_at) : '–'}</Td>
                    <Td className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={remind.isPending && remind.variables === r.id}
                        onClick={() =>
                          remind.mutate(r.id, {
                            onSuccess: () => toast.success(`Reminder sent to ${r.member__user__full_name}`),
                            onError: (e) => toast.error((e as Error).message),
                          })
                        }
                      >
                        <BellRing /> Remind
                      </Button>
                    </Td>
                  </Tr>
                )
              })}
            </tbody>
          </Table>
        )}
        {rows.length > 8 ? (
          <p className="border-t border-border px-5 py-3 text-[13px] text-muted">
            Showing 8 of {rows.length}.{' '}
            <Link to="/business/matrix" className="font-medium text-primary hover:underline">
              See everyone in the training matrix
            </Link>
          </p>
        ) : null}
      </div>
    </Card>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// The menu badges' work, other than overdue training (the table below covers that). Seat
// swaps need a decision here; requests and refunds wait for the training provider's reply.
const WAITING: Record<string, { Icon: LucideIcon; title: (n: number) => string; detail: string; act?: boolean }> = {
  swaps_waiting: { Icon: ArrowLeftRight, title: (n) => plural(n, 'seat swap needs', 'seat swaps need') + ' your approval', detail: 'Someone in your company asked to pass on a program seat.', act: true },
  invites_pending: { Icon: Mail, title: (n) => plural(n, 'invitation', 'invitations') + ' not accepted yet', detail: 'Send them again, or cancel the ones not needed.' },
  requests_pending: { Icon: CalendarClock, title: (n) => plural(n, 'training request', 'training requests') + ' sent', detail: 'Waiting for a reply from the training provider.' },
  cancellations_open: { Icon: ReceiptText, title: (n) => plural(n, 'refund or change request', 'refund or change requests') + ' sent', detail: 'Waiting for a decision from the training provider.' },
}

/** What is waiting outside the compliance numbers, from the counts the menu already loaded.
 * Only pages this person can open are listed (managers see seat swaps in their area). */
function Waiting() {
  const who = useNavWho()
  const groups = useMemo(() => visibleNav(businessNav, who), [who])
  const { data } = useOrgNavCounts()
  const items = waitingFor(groups, { values: (data ?? {}) as Record<string, number | undefined>, labels: {} }).filter((w) => w.key in WAITING)
  if (!items.length) return null
  return (
    <Card>
      <CardHeader title="Also waiting" description="Other things that need a look" />
      <CardBody>
    <ul className="stagger grid gap-2" aria-label="Also waiting">
      {items.map((w) => {
        const { Icon, title, detail, act } = WAITING[w.key]!
        return (
          <li key={w.key} className="min-w-0">
            <Link to={w.to} className="group flex h-full items-center gap-3 rounded-lg border border-border bg-surface p-3 transition-colors duration-150 hover:border-primary/40 hover:bg-surface-2 motion-reduce:transition-none">
              <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full [&_svg]:size-[18px]', act ? 'bg-warning-soft text-warning' : 'bg-info-soft text-info')}>
                <Icon aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{title(w.n)}</span>
                <span className="block text-[13px] text-muted">{detail}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
            </Link>
          </li>
        )
      })}
    </ul>
      </CardBody>
    </Card>
  )
}

export function ComplianceDashboard() {
  const { org } = useWorkspace()
  const { data: d, isLoading, error, refetch } = useDashboard()

  return (
    <>
      <PageHeader
        title="Compliance overview"
        description={org ? `Where training stands for everyone you manage at ${org.name}.` : undefined}
        actions={
          <>
            <Button variant="secondary" onClick={() => downloadExport().catch((e: Error) => toast.error(e.message))}>
              <Download /> Download CSV
            </Button>
            <Button asChild>
              <Link to="/business/assign">
                <UserPlus /> Assign training
              </Link>
            </Button>
          </>
        }
      />
      <SetupChecklistCard />
      {error instanceof ApiError && error.code === 'no_units' ? (
        // a manager nobody has given a team yet (often just invited): nothing is wrong
        <Card className="animate-reveal">
          <EmptyState
            icon={<Users />}
            title="You don't manage a team yet"
            body="An owner or admin can make you the manager of a location or team. Their training will show here."
            action={
              <Button variant="secondary" asChild>
                <Link to="/learn">Go to my learning</Link>
              </Button>
            }
          />
        </Card>
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={() => void refetch()} />
      ) : (
        <div className="grid gap-6">
          <div className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.3fr_1fr_1fr_1fr]', d && 'stagger')}>
            <Card className="flex items-center gap-6 p-5 sm:col-span-2 xl:col-span-1">
              {isLoading || !d ? <Skeleton className="size-[132px] rounded-full" /> : <Ring value={d.compliance_pct} label="compliant" color={toneFill[toneFor(d.compliance_pct)]} />}
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-muted">Overall compliance</p>
                <p className="mt-1 text-sm">{d ? `${d.ok} of ${d.total - d.exempt} required trainings are complete and in date.` : <Skeleton className="h-10 w-40" />}</p>
                {d ? (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted">
                    <Users className="size-3.5" /> {d.headcount} people
                  </p>
                ) : null}
              </div>
            </Card>
            {isLoading || !d ? (
              Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[132px] rounded-lg" />)
            ) : (
              <>
                <StatCard label="Overdue" value={d.overdue} icon={<AlertOctagon />} tone="danger" hint="past their due date" />
                <StatCard label="Expired" value={d.expired} icon={<ShieldAlert />} tone="warning" hint="certificates out of date" />
                <StatCard label="Due in 30 days" value={d.due_30 + d.expiring_30} icon={<CalendarClock />} tone="info" hint={`${d.expiring_30} renewals coming up`} />
              </>
            )}
          </div>

          {/* what to act on first, then where things stand */}
          <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
            {d ? <Attention rows={d.attention} /> : <Skeleton className="h-80 rounded-lg" />}
            <div className="grid gap-6">
              <Waiting />
              <UpcomingIntakesCard />
              <Card>
                <CardHeader title="Learning activity" description="Across everyone you manage" />
                <CardBody>
                  {d ? (
                    <dl className="stagger grid grid-cols-3 gap-3 text-center">
                      {[
                        ['Learning in the last 30 days', d.learning.active_30],
                        ['Courses in progress', d.learning.in_progress],
                        ['Finished in the last 30 days', d.learning.completed_30],
                      ].map(([label, n]) => (
                        <div key={label as string} className="flex flex-col-reverse gap-1 rounded-lg bg-surface-2 p-3">
                          <dt className="text-xs text-muted">{label}</dt>
                          <dd className="text-xl font-semibold tabular">{n}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <Skeleton className="h-20" />
                  )}
                </CardBody>
              </Card>
            </div>
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
            <ByRequirement />
            <Card>
              <CardHeader title="By location" description="Compliance in each location or team" />
              <CardBody className={cn('grid gap-5', d && 'stagger')}>
                {isLoading || !d ? (
                  Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-10" />)
                ) : d.units.length === 0 ? (
                  <EmptyState
                    icon={<Users />}
                    title="No locations yet"
                    body="Group people by site or team to compare them here."
                    action={
                      <Button variant="secondary" asChild>
                        <Link to="/business/units">Add a location</Link>
                      </Button>
                    }
                  />
                ) : (
                  d.units.map((u) => (
                    <div key={u.unit_id}>
                      <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-medium">{u.name}</span>
                        <span className={cn('font-semibold tabular', toneText[toneFor(u.compliance_pct)])}>{u.compliance_pct.toFixed(0)}%</span>
                      </div>
                      <Progress value={u.compliance_pct} tone={toneFor(u.compliance_pct)} className="h-2" label={`${u.name} compliance`} />
                      <p className="mt-1.5 text-xs text-muted">{u.overdue_or_expired ? `${u.overdue_or_expired} overdue or expired` : 'All in date'}</p>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>
          </div>

          <p className="flex items-center justify-center gap-2 text-xs text-subtle">
            <GraduationCap className="size-3.5" /> Statuses change when people finish a course, and again every night.
          </p>
        </div>
      )}
    </>
  )
}
