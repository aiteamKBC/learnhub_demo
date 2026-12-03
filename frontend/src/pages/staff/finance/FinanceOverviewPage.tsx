import { AlertTriangle, BarChart3, Building2, CalendarClock, ClipboardCheck, Coins, CreditCard, Receipt, RotateCcw, Wallet, XCircle } from 'lucide-react'
import type { ComponentType } from 'react'

import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { CountUp } from '@/components/ui/count-up'
import { ErrorState, PageHeader, StatCard } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { AreaChart, BarList } from '@/features/console/charts'
import { DateRangeSelect, gbp, gbpShort, KpiCard, rangeLabel, useRangeParam } from '@/features/console/ui'
import { useFinanceOverview } from '@/features/finance/api'
import { useStaffPerm } from '@/features/identity/auth'
import { AreaHomeGrid, AttentionCard, type GoToLink, GoToCard } from '@/features/staff/hub'
import { cn } from '@/lib/cn'
import { Link } from '@/lib/router'

type Icon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

/** the server's attention keys (apps/platform/console/finance.py) */
const KEY_ICON: Record<string, Icon> = {
  payouts: Wallet,
  company_failed: XCircle,
  company_overdue: CalendarClock,
  plans_past_due: CalendarClock,
  refunds: RotateCcw,
  cases: ClipboardCheck,
  failed: XCircle,
}

function change(c: number | null) {
  return c === null ? 'no earlier figures' : `${c >= 0 ? '▲' : '▼'} ${Math.abs(c)}% on the period before`
}

/** /finance (M35): the Finance area's home. Revenue from every stream (learner orders,
 * subscriptions, company packages and programme seats) against the period before, refunds, and
 * what waits: payouts, failed or overdue instalments and company refunds. */
export function FinanceOverviewPage() {
  const [range, setRange] = useRangeParam()
  const q = useFinanceOverview(range)
  const d = q.data
  const payouts = useStaffPerm('payouts.manage')
  const vs = `Compared with the ${range.range === 'custom' ? 'period' : rangeLabel(range).replace('Last ', 'previous ')} before.`
  const goTo: GoToLink[] = [
    { to: '/finance/sales', label: 'Sales & orders', detail: 'Orders, refunds and invoices', Icon: Receipt },
    { to: '/finance/monthly-plans', label: 'Monthly plans', detail: 'Learners paying a programme monthly', Icon: CalendarClock, count: d?.waiting.learner_plans_past_due },
    { to: '/finance/company-billing', label: 'Company billing', detail: 'Company orders, instalments and refunds', Icon: Building2 },
    ...(payouts ? [{ to: '/finance/payouts?tab=requests', label: 'Payouts', detail: 'Instructor payout requests', Icon: Wallet, count: d?.waiting.payouts_pending }] : []),
    { to: '/finance/subscriptions', label: 'Subscriptions & tokens', detail: 'Plans, wallets and bundles', Icon: CreditCard },
    { to: '/finance/reports', label: 'Reports', detail: 'Sales, subscriptions and instructors', Icon: BarChart3 },
  ]
  return (
    <div className="grid gap-6">
      <PageHeader title="Finance" description="Money in from every stream, refunds, and what is waiting for a payment or a decision." actions={<DateRangeSelect value={range} onChange={setRange} />} />
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <section aria-label="Finance at a glance" className="grid gap-3">
            <div className={cn('grid grid-cols-2 gap-4 xl:grid-cols-4', d && 'stagger animate-reveal')}>
              {!d ? (
                Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)
              ) : (
                <>
                  <KpiCard label="Revenue" kpi={d.revenue} icon={<Coins />} format={gbpShort} />
                  <KpiCard label="Refunds" kpi={d.refunds} icon={<RotateCcw />} tone="danger" format={gbpShort} lowerIsBetter />
                  <StatCard label="Payouts waiting" value={d.waiting.payouts_pending} icon={<Wallet />} tone="warning" hint={<>{gbp(d.waiting.payouts_gbp_minor)} requested</>} />
                  <StatCard label="Companies still owe" value={<CountUp value={d.waiting.company_outstanding_gbp_minor} format={gbpShort} />} icon={<Building2 />} tone="info" hint={`${d.waiting.company_instalments_overdue} overdue, ${d.waiting.company_instalments_failed} failed`} />
                </>
              )}
            </div>
            {d ? <p className="text-xs text-muted">{vs} Amounts in pounds; other currencies converted.</p> : null}
          </section>

          <AreaHomeGrid
            main={
              !d ? (
                <>
                  <Skeleton className="h-48" />
                  <Skeleton className="h-[320px]" />
                </>
              ) : (
                <>
                  <AttentionCard
                    description="Money waiting for a decision or a payment."
                    done="Nothing is waiting. Payouts are paid and every instalment is on time."
                    items={d.attention.map((a) => ({ key: a.key, title: a.title, detail: a.detail, to: a.url, tone: a.tone, Icon: KEY_ICON[a.key] ?? AlertTriangle }))}
                  />
                  <Card className={cn('min-w-0', q.isFetching && 'opacity-80 transition-opacity duration-200')}>
                    <CardHeader
                      level={2}
                      title="Revenue per day"
                      description="Every stream together."
                      action={
                        <Link to="/finance/sales" className="shrink-0 text-[13px] font-medium text-primary hover:underline">
                          See orders
                        </Link>
                      }
                    />
                    <CardBody>
                      <AreaChart points={d.series} format={gbpShort} label="Revenue per day" height={220} />
                    </CardBody>
                  </Card>
                  <Card className={cn('min-w-0', q.isFetching && 'opacity-80 transition-opacity duration-200')}>
                    <CardHeader level={2} title="Revenue by stream" description="Where the money came from in this period." />
                    <CardBody>
                      <BarList rows={d.streams.map((s) => ({ label: s.label, value: s.value.value, hint: change(s.value.change_pct) }))} format={gbpShort} />
                    </CardBody>
                  </Card>
                </>
              )
            }
            aside={<GoToCard links={goTo} />}
          />
        </>
      )}
    </div>
  )
}
