import { AlertTriangle, Building2, CalendarClock, Coins, ExternalLink, Receipt, RotateCcw, Search } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { CountUp } from '@/components/ui/count-up'
import { NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader, StatCard } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { day, Toolbar } from '@/features/console/money-ui'
import { gbpShort, LoadMore, useTabParam } from '@/features/console/ui'
import {
  type CompanyInstalmentFilters,
  type CompanyOrderFilters,
  type CompanyRefundFilters,
  useCompanyBilling,
  useCompanyInstalments,
  useCompanyOrders,
  useCompanyRefunds,
} from '@/features/finance/api'
import { useStaffPerm } from '@/features/identity/auth'
import { money } from '@/lib/format'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'
const TABS = ['orders', 'instalments', 'refunds'] as const

const ORDER_STATUS: Record<string, [string, Tone]> = {
  paid: ['Paid', 'success'], partial: ['Partly refunded', 'warning'], refunded: ['Refunded', 'neutral'],
  pending: ['Waiting for payment', 'warning'], expired: ['Not paid', 'neutral'], voided: ['Cancelled', 'neutral'],
}
const INSTALMENT_STATE: Record<string, [string, Tone]> = {
  pending: ['Not sent yet', 'neutral'], sent: ['Invoice sent', 'info'], paid: ['Paid', 'success'],
  failed: ['Payment failed', 'danger'], overdue: ['Overdue', 'danger'], void: ['Cancelled', 'neutral'],
}
const REFUND_STATUS: Record<string, [string, Tone]> = {
  submitted: ['To decide', 'warning'], under_review: ['Being reviewed', 'info'], approved: ['Refund to make', 'warning'],
  rejected: ['Turned down', 'neutral'], processed: ['Refunded', 'success'],
}
const REFUND_TYPE: Record<string, string> = { cohort_cancel: 'Cancelled live places', recorded_refund: 'Recorded package refund' }

function Pill({ map, value }: { map: Record<string, [string, Tone]>; value: string }) {
  const [label, tone] = map[value] ?? [value, 'neutral']
  return <Badge tone={tone}>{label}</Badge>
}

/** One row as a card (no table: it reads the same on a phone). */
function Row({ title, sub, meta, right }: { title: ReactNode; sub: ReactNode; meta: ReactNode; right: ReactNode }) {
  return (
    <li className="grid gap-2 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <span className="min-w-0">
        <span className="block font-semibold break-words">{title}</span>
        <span className="block text-sm break-words text-muted">{sub}</span>
        <span className="mt-1 block text-xs text-subtle">{meta}</span>
      </span>
      <span className="flex flex-wrap items-center gap-2 sm:justify-end">{right}</span>
    </li>
  )
}

function List<T>({ q, rows, noun, empty, render }: {
  q: { error: unknown; isLoading: boolean; hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown; refetch: () => unknown }
  rows: T[]
  noun: [string, string]
  empty: { title: string; body: string; filtered: boolean }
  render: (r: T) => ReactNode
}) {
  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
  if (q.isLoading)
    return (
      <div className="grid gap-3 p-4" aria-busy="true" aria-label={`Loading ${noun[1]}`}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    )
  if (!rows.length) return <EmptyState icon={empty.filtered ? <Search /> : <Receipt />} title={empty.title} body={empty.body} />
  return (
    <div className="animate-reveal">
      <ul className="stagger grid gap-3 p-3" aria-label={noun[1][0]!.toUpperCase() + noun[1].slice(1)}>
        {rows.map(render)}
      </ul>
      <LoadMore shown={rows.length} noun={rows.length === 1 ? noun[0] : noun[1]} hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onMore={() => void q.fetchNextPage()} />
    </div>
  )
}

function Orders({ manage }: { manage: boolean }) {
  const [state, setState] = useUrlState<NonNullable<CompanyOrderFilters['state']>>('state', '', { allowed: ['', 'paid', 'pending', 'refunded', 'expired'] })
  const [kind, setKind] = useUrlState<NonNullable<CompanyOrderFilters['kind']>>('kind', '', { allowed: ['', 'package', 'programme'] })
  const q = useCompanyOrders({ state, kind })
  const rows = q.data?.pages.flatMap((p) => p.items) ?? []
  return (
    <>
      <Toolbar>
        <NativeSelect aria-label="What was bought" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="w-auto">
          <option value="">Packages and programme seats</option>
          <option value="package">Course packages</option>
          <option value="programme">Programme seats</option>
        </NativeSelect>
        <NativeSelect aria-label="Payment" value={state} onChange={(e) => setState(e.target.value as typeof state)} className="w-auto">
          <option value="">Any payment state</option>
          <option value="paid">Paid</option>
          <option value="pending">Waiting for payment</option>
          <option value="refunded">Refunded</option>
          <option value="expired">Not paid or cancelled</option>
        </NativeSelect>
      </Toolbar>
      <List
        q={q}
        rows={rows}
        noun={['order', 'orders']}
        empty={{ title: state || kind ? 'No orders match' : 'No company orders yet', body: 'Companies buy course packages and programme seats from the Marketplace or a quote.', filtered: !!(state || kind) }}
        render={(o) => (
          <Row
            key={o.id}
            title={o.org_name}
            sub={`${o.kind === 'programme' ? 'Programme seats' : 'Course package'}: ${o.title} · ${o.seats} ${o.seats === 1 ? 'seat' : 'seats'}`}
            meta={`Ordered ${day(o.created_at)}${o.paid_at ? ` · paid ${day(o.paid_at)}` : ''}${o.payment_plan === 'instalments' ? ' · by instalments' : ''}`}
            right={
              <>
                <span className="font-semibold tabular">{money(o.total_minor, o.currency, o.exponent)}</span>
                <Pill map={ORDER_STATUS} value={o.status} />
                {manage && o.kind === 'package' ? (
                  <Link to="/finance/company-packages?tab=purchases" className="inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">
                    Manage <ExternalLink className="size-3.5" aria-hidden />
                  </Link>
                ) : null}
              </>
            }
          />
        )}
      />
    </>
  )
}

function Instalments() {
  const [state, setState] = useUrlState<NonNullable<CompanyInstalmentFilters['state']>>('state', '', { allowed: ['', 'upcoming', 'overdue', 'failed', 'paid'] })
  const q = useCompanyInstalments({ state })
  const rows = q.data?.pages.flatMap((p) => p.items) ?? []
  return (
    <>
      <Toolbar>
        <NativeSelect aria-label="Instalments" value={state} onChange={(e) => setState(e.target.value as typeof state)} className="w-auto">
          <option value="">Every instalment</option>
          <option value="upcoming">Coming up</option>
          <option value="overdue">Overdue</option>
          <option value="failed">Payment failed</option>
          <option value="paid">Paid</option>
        </NativeSelect>
      </Toolbar>
      <List
        q={q}
        rows={rows}
        noun={['instalment', 'instalments']}
        empty={{ title: state ? 'No instalments here' : 'No instalment plans yet', body: 'A company paying a package by instalments shows each payment here, by due date.', filtered: !!state }}
        render={(i) => (
          <Row
            key={i.id}
            title={i.org_name}
            sub={`${i.title} · payment ${i.sequence}`}
            meta={i.paid_at ? `Due ${day(i.due_at)} · paid ${day(i.paid_at)}` : `Due ${day(i.due_at)}`}
            right={
              <>
                <span className="font-semibold tabular">{money(i.amount_minor, i.currency, i.exponent)}</span>
                <Pill map={INSTALMENT_STATE} value={i.state} />
              </>
            }
          />
        )}
      />
    </>
  )
}

function Refunds({ manage }: { manage: boolean }) {
  const [state, setState] = useUrlState<NonNullable<CompanyRefundFilters['state']>>('state', '', { allowed: ['', 'to_refund', 'to_review', 'refunded', 'rejected'] })
  const q = useCompanyRefunds({ state })
  const rows = q.data?.pages.flatMap((p) => p.items) ?? []
  return (
    <>
      <Toolbar>
        <NativeSelect aria-label="Refunds" value={state} onChange={(e) => setState(e.target.value as typeof state)} className="w-auto">
          <option value="">Every request</option>
          <option value="to_review">To decide</option>
          <option value="to_refund">Refund to make</option>
          <option value="refunded">Refunded</option>
          <option value="rejected">Turned down</option>
        </NativeSelect>
        {manage ? (
          <Link to="/finance/refunds" className="text-[13px] font-medium text-primary hover:underline sm:ml-auto">
            Decide and refund in Refunds and departures
          </Link>
        ) : null}
      </Toolbar>
      <List
        q={q}
        rows={rows}
        noun={['request', 'requests']}
        empty={{ title: state ? 'No requests here' : 'No refund requests', body: 'Companies ask to cancel places or refund a package from their workspace.', filtered: !!state }}
        render={(r) => (
          <Row
            key={r.id}
            title={r.org_name}
            sub={`${REFUND_TYPE[r.type] ?? r.type}${r.reason ? `: ${r.reason}` : ''}`}
            meta={`Asked ${day(r.created_at)}${r.refunded_at ? ` · refunded ${day(r.refunded_at)}` : ''}`}
            right={
              <>
                {r.amount_minor !== null ? <span className="font-semibold tabular">{money(r.amount_minor, r.currency, r.exponent)}</span> : null}
                <Pill map={REFUND_STATUS} value={r.status} />
              </>
            }
          />
        )}
      />
    </>
  )
}

/** /finance/company-billing (M35): everything companies pay, in one place. Orders (course
 * packages and programme seats), instalments across every purchase, and refund requests. Read
 * only: changes stay on Company packages and Refunds and departures. */
export function CompanyBillingPage() {
  const [tab, setTab] = useTabParam(TABS, 'orders', { clear: ['state', 'kind'] })
  const s = useCompanyBilling()
  const manage = useStaffPerm('companies.manage')
  const d = s.data
  return (
    <div className="grid gap-6">
      <PageHeader title="Company billing" description="What companies have bought, what they still owe and the refunds they asked for." />
      {s.error ? (
        <ErrorState message={(s.error as Error).message} onRetry={() => void s.refetch()} />
      ) : (
        <section aria-label="Company billing figures" className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {!d ? (
            Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)
          ) : (
            <>
              <StatCard label="Paid in the last 12 months" value={<CountUp value={d.paid_12m_gbp_minor} format={gbpShort} />} icon={<Coins />} tone="success" hint="In pounds, other currencies converted" />
              <StatCard label="Still owed" value={<CountUp value={d.outstanding_gbp_minor} format={gbpShort} />} icon={<CalendarClock />} tone="info" hint={`${d.instalments_unpaid} unpaid ${d.instalments_unpaid === 1 ? 'instalment' : 'instalments'}`} />
              <StatCard label="Overdue or failed" value={d.instalments_overdue + d.instalments_failed} icon={<AlertTriangle />} tone={d.instalments_overdue + d.instalments_failed ? 'danger' : 'primary'} hint={`${d.awaiting_payment} ${d.awaiting_payment === 1 ? 'order' : 'orders'} waiting for payment`} />
              <StatCard label="Refunds to make" value={d.refunds_to_process} icon={<RotateCcw />} tone="warning" hint={`${d.refunds_to_review} ${d.refunds_to_review === 1 ? 'request' : 'requests'} to decide`} />
            </>
          )}
        </section>
      )}
      <Card className="min-w-0">
        <Tabs value={tab} onValueChange={(t) => setTab(t as (typeof TABS)[number])}>
          <div className="overflow-x-auto px-5 pt-3">
            <TabsList aria-label="Company billing">
              <TabsTrigger value="orders">
                <Building2 /> Orders
              </TabsTrigger>
              <TabsTrigger value="instalments">
                <CalendarClock /> Instalments
              </TabsTrigger>
              <TabsTrigger value="refunds">
                <RotateCcw /> Refunds
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="orders" className="pt-0">
            <Orders manage={manage} />
          </TabsContent>
          <TabsContent value="instalments" className="pt-0">
            <Instalments />
          </TabsContent>
          <TabsContent value="refunds" className="pt-0">
            <Refunds manage={manage} />
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}
