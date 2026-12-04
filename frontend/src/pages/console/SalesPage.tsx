import { BarChart3, Coins, CreditCard, Download, ExternalLink, FileText, Receipt, RotateCcw, ShoppingCart, TrendingUp, Undo2, User, Wallet } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AreaChart, Donut } from '@/features/console/charts'
import { dateTime, PaymentMethod, SearchBox, Toolbar } from '@/features/console/money-ui'
import {
  type ConsoleOrderDetail,
  type ConsoleOrderRow,
  METHOD_LABEL,
  ORDER_STATUSES,
  type OrderFilters,
  ordersCsvPath,
  useConsoleInvoices,
  useConsoleOrder,
  useConsoleOrders,
  useConsoleRefund,
  useConsoleRefunds,
  useSalesFacets,
  useSalesOverview,
} from '@/features/console/sales'
import { ConfirmDialog, DateRangeSelect, DetailActions, DetailSheet, ExportButton, gbp, gbpShort, InfoRow, KpiCard, LoadMore, type RangeQuery, StatusPill, useOptionalRangeParam, useParam, usePatchParams, useRangeParam, useTabParam } from '@/features/console/ui'
import { useDebounced } from '@/features/org/ui'
import { cn } from '@/lib/cn'
import { money } from '@/lib/format'
import { useUrlState } from '@/lib/url-state'

const TABS = ['overview', 'orders', 'refunds', 'invoices'] as const

// ---------------------------------------------------------------- overview
function Overview() {
  const [range, setRange] = useRangeParam()
  const q = useSalesOverview(range)
  const d = q.data
  if (q.error) return <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
  const total = d ? d.by_type.reduce((s, x) => s + x.value, 0) : 0
  return (
    <div className="grid gap-6">
      <div className="flex justify-end sm:hidden">
        <DateRangeSelect value={range} onChange={setRange} />
      </div>
      <section aria-label="Sales figures" className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6', d && 'stagger')}>
        {!d ? (
          Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)
        ) : (
          <>
            <KpiCard label="Total sales" kpi={d.kpis.total_sales} icon={<ShoppingCart />} />
            <KpiCard label="Total revenue" kpi={d.kpis.revenue} icon={<Coins />} format={gbp} tone="success" />
            <KpiCard label="Course sales" kpi={d.kpis.course_sales} icon={<Receipt />} format={gbp} tone="info" />
            <KpiCard label="Subscriptions" kpi={d.kpis.subscriptions} icon={<CreditCard />} format={gbp} />
            <KpiCard label="Refunds" kpi={d.kpis.refunds} icon={<RotateCcw />} format={gbp} tone="danger" lowerIsBetter />
            <KpiCard label="Average order value" kpi={d.kpis.average_order} icon={<Wallet />} format={gbp} tone="warning" />
          </>
        )}
      </section>
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader title="Sales trend" description="Courses and subscriptions, in pounds per day." />
          <CardBody>{!d ? <Skeleton className="h-[220px]" /> : <AreaChart points={d.series} format={gbpShort} label="Revenue per day" />}</CardBody>
        </Card>
        <Card className="lg:col-span-4">
          <CardHeader title="Sales by product type" />
          <CardBody>
            {!d ? (
              <Skeleton className="h-[220px]" />
            ) : total === 0 ? (
              <EmptyState icon={<BarChart3 />} title="No sales in this period" className="py-6" />
            ) : (
              <Donut
                slices={d.by_type.map((x, i) => ({ label: x.label, value: x.value, color: i ? 'var(--chart-5)' : 'var(--chart-1)', hint: `${Math.round((x.value * 100) / total)}%` }))}
                centre={gbpShort(total)}
                centreLabel="Total revenue"
                format={gbp}
              />
            )}
          </CardBody>
        </Card>
      </div>
      <OrdersCard range={range} />
      <p className="text-xs text-muted">Everything here follows the date range. Sales count on the day they were paid. The order list shows orders placed in the range, newest first.</p>
    </div>
  )
}

// ---------------------------------------------------------------- orders
/** A usable range for the API: a custom range needs both dates. */
const ready = (r: RangeQuery | null) => (r && (r.range !== 'custom' || (r.start && r.end)) ? r : null)

/** The orders list. On the overview, `range` is the page's date range (no range control here);
 * on the Orders tab the list has its own range filter, "All dates" until someone picks one. */
function OrdersCard({ range }: { range?: RangeQuery }) {
  const compact = !!range
  const [ownRange, setOwnRange] = useOptionalRangeParam()
  const r = ready(range ?? ownRange)
  const [, setOrder] = useParam('order')
  const patchParams = usePatchParams()
  const [user, setUser] = useParam('user')
  const [status, setStatus] = useParam('status') // the dashboard links to ?tab=orders&status=failed
  const [text, setText] = useUrlState('q')
  const [method, setMethod] = useUrlState('method')
  const [currency, setCurrency] = useUrlState('currency')
  const q = useDebounced(text, 300)
  const filters: OrderFilters = { method: method || undefined, currency: currency || undefined, status: status || undefined, q: q.trim() || undefined, user: user || undefined, range: r?.range, start: r?.start, end: r?.end }
  const list = useConsoleOrders(filters)
  const facets = useSalesFacets()
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  const total = list.data?.pages[0]?.total ?? 0

  return (
    <Card>
      <CardHeader
        title={`${compact ? 'Orders in this period' : 'Orders'}${list.data ? ` (${total.toLocaleString('en-GB')})` : ''}`}
        description={user ? 'Showing one customer’s orders.' : undefined}
        action={user ? <Button size="sm" variant="secondary" onClick={() => setUser('')}>Show all customers</Button> : <ExportButton path={ordersCsvPath(filters)} filename="orders.csv" label="Export this list" />}
      />
      <Toolbar>
        <SearchBox value={text} onChange={setText} label="Search orders" placeholder="Order number, customer or email" className="sm:max-w-xs" />
        <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-full sm:w-44">
          <option value="">All statuses</option>
          {Object.entries(ORDER_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Payment method" value={method} onChange={(e) => setMethod(e.target.value)} className="w-full sm:w-48">
          <option value="">All payment methods</option>
          {(facets.data?.methods ?? []).map((m) => <option key={m} value={m}>{METHOD_LABEL[m] ?? m}</option>)}
          <option value="unknown">{METHOD_LABEL.unknown}</option>
        </NativeSelect>
        <NativeSelect aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full sm:w-40">
          <option value="">All currencies</option>
          {(facets.data?.currencies ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
        </NativeSelect>
        {compact ? null : <DateRangeSelect value={ownRange} onChange={setOwnRange} allLabel="All dates" onAll={() => setOwnRange(null)} />}
      </Toolbar>
      {list.error ? (
        <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
      ) : !list.data ? (
        <div className="grid gap-2 px-5 pb-5">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : rows.length === 0 ? (
        user || status || text || method || currency || (!compact && ownRange) ? (
          <EmptyState icon={<Receipt />} title="No orders match" body={compact ? 'No orders in this period match. Try another search or date range.' : 'Try another search, or clear the filters to see every order.'} action={<Button variant="secondary" onClick={() => (setText(''), setMethod(''), setCurrency(''), patchParams(compact ? { status: '', user: '' } : { status: '', user: '', range: '', start: '', end: '' }))}>Clear filters</Button>} />
        ) : compact ? (
          <EmptyState icon={<Receipt />} title="No orders in this period" body="Choose a longer date range to see older orders." />
        ) : (
          <EmptyState icon={<Receipt />} title="No orders yet" body="Orders appear here as soon as someone buys a course." />
        )
      ) : (
        <>
          <Table className="animate-reveal">
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th>Products</Th>
                <Th className="text-right">Amount</Th>
                <Th>Payment method</Th>
                <Th>Status</Th>
                <Th>Date</Th>
              </tr>
            </thead>
            <tbody className="stagger">
              {rows.map((o) => <OrderRow key={o.id} o={o} onOpen={() => setOrder(o.id)} />)}
            </tbody>
          </Table>
          <LoadMore shown={rows.length} noun="orders" hasMore={list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
        </>
      )}
    </Card>
  )
}

function OrderRow({ o, onOpen }: { o: ConsoleOrderRow; onOpen: () => void }) {
  return (
    <Tr className="cursor-pointer" onClick={onOpen}>
      <Td>
        <button type="button" className="font-semibold text-primary hover:underline focus-visible:underline focus-visible:outline-none" onClick={(e) => (e.stopPropagation(), onOpen())}>
          {o.number}
        </button>
      </Td>
      <Td>
        <span className="block max-w-48 truncate font-medium">{o.name || o.email}</span>
        <span className="block max-w-48 truncate text-xs text-muted">{o.email}</span>
      </Td>
      <Td className="max-w-56 truncate">{o.products}</Td>
      <Td className="text-right font-medium whitespace-nowrap tabular">{money(o.total_minor, o.currency, o.exponent)}</Td>
      <Td><PaymentMethod method={o.payment_method} brand={o.card_brand} last4={o.card_last4} /></Td>
      <Td><StatusPill status={o.status} label={ORDER_STATUSES[o.status]} /></Td>
      <Td className="whitespace-nowrap text-muted">{dateTime(o.created_at)}</Td>
    </Tr>
  )
}

function OrderSheet() {
  const [id, setId] = useParam('order')
  const q = useConsoleOrder(id)
  return (
    <DetailSheet open={!!id} onOpenChange={(o) => !o && setId('')} title={q.data?.order.number ?? 'Order details'} description="Items, discounts, payment and refunds.">
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <div className="grid gap-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
      ) : (
        <OrderDetail d={q.data} />
      )}
    </DetailSheet>
  )
}

function OrderDetail({ d }: { d: ConsoleOrderDetail }) {
  const o = d.order
  const patchParams = usePatchParams()
  const [refundItem, setRefundItem] = useState<ConsoleOrderDetail['items'][number] | null>(null)
  const refund = useConsoleRefund(o.id)
  const m = (v: number) => money(v, o.currency, o.exponent)
  const open = d.items.filter((i) => !i.refunded_at)
  return (
    <div className="grid gap-5 animate-reveal">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{dateTime(o.created_at)}</p>
        <StatusPill status={o.status} label={ORDER_STATUSES[o.status]} />
      </div>
      <section aria-labelledby="order-customer">
        <h3 id="order-customer" className="mb-2 flex items-center gap-2 text-sm font-semibold"><User className="size-4 text-primary" aria-hidden /> Customer</h3>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{o.name || '—'}</p>
            <p className="truncate text-sm text-muted">{o.email}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => patchParams({ order: '', tab: 'orders', user: o.user_id })}>
            All their orders ({d.customer_orders})
          </Button>
        </div>
      </section>
      <section aria-labelledby="order-items">
        <h3 id="order-items" className="mb-2 flex items-center gap-2 text-sm font-semibold"><Receipt className="size-4 text-primary" aria-hidden /> Order items ({d.items.length})</h3>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {d.items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{i.course_title}</p>
                {i.discount_minor ? <p className="text-xs text-muted">List price {m(i.list_minor)}</p> : null}
                {i.refunded_at ? <p className="text-xs text-danger">Refunded {dateTime(i.refunded_at)}{i.refund_reason ? `: ${i.refund_reason}` : ''}</p> : null}
              </div>
              <span className="font-semibold tabular">{m(i.gross_minor)}</span>
              {d.refundable && !i.refunded_at && open.length > 1 ? (
                <Button size="sm" variant="secondary" onClick={() => setRefundItem(i)}>
                  <Undo2 /> Refund
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Totals" className="rounded-lg bg-surface-2 p-4">
        <InfoRow label="Subtotal">{m(d.subtotal_minor)}</InfoRow>
        <InfoRow label={d.discount_label ? `Discount (${d.discount_label})` : 'Discount'}>
          <span className={d.discount_minor ? 'text-success' : undefined}>{d.discount_minor ? `−${m(d.discount_minor)}` : m(0)}</span>
        </InfoRow>
        <InfoRow label={d.prices_include_tax ? 'VAT (included in prices)' : 'VAT'}>{m(d.tax_minor)}</InfoRow>
        <div className="mt-2 flex items-center justify-between border-t border-border-strong pt-3 text-base font-semibold">
          <span>Total paid</span>
          <span className="tabular">{m(o.total_minor)}</span>
        </div>
      </section>
      <section aria-labelledby="order-payment">
        <h3 id="order-payment" className="mb-1 flex items-center gap-2 text-sm font-semibold"><CreditCard className="size-4 text-primary" aria-hidden /> Payment information</h3>
        <InfoRow label="Payment method"><PaymentMethod method={o.payment_method} brand={o.card_brand} last4={o.card_last4} /></InfoRow>
        <InfoRow label="Stripe reference"><span className="font-mono text-xs break-all">{o.payment_intent || '—'}</span></InfoRow>
        <InfoRow label="Currency">{o.currency}{d.country ? ` (regional price, ${d.country})` : ''}</InfoRow>
        <InfoRow label="Payment status"><StatusPill status={d.payment_status} /></InfoRow>
        {o.currency !== 'GBP' ? <InfoRow label="Value in pounds">{gbp(o.gbp_total_minor)}</InfoRow> : null}
      </section>
      <DetailActions
        danger={
          d.refundable && open.length === 1 ? (
            <Button size="sm" variant="secondary" className="text-danger hover:bg-danger-soft" onClick={() => setRefundItem(open[0] ?? null)}>
              <Undo2 /> Refund order
            </Button>
          ) : null
        }
      >
        {d.invoice_url ? (
          <Button size="sm" variant="secondary" asChild>
            <a href={d.invoice_url} target="_blank" rel="noopener noreferrer">
              <Download /> Download invoice <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </Button>
        ) : (
          <Button size="sm" variant="secondary" disabled title="Stripe hasn’t sent an invoice for this order">
            <FileText /> No invoice yet
          </Button>
        )}
        {d.refundable && open.length > 1 ? <p className="text-xs text-muted">To refund, use the Refund button next to each course.</p> : null}
      </DetailActions>
      <ConfirmDialog
        open={!!refundItem}
        onOpenChange={(v) => !v && setRefundItem(null)}
        title={refundItem ? `Refund ${m(refundItem.gross_minor)}?` : 'Refund this course?'}
        body={refundItem ? <>We refund <strong>{m(refundItem.gross_minor)}</strong> for “{refundItem.course_title}” to the customer’s card through Stripe, and their access to the course ends. They get a notification. This can’t be undone.</> : null}
        reason="required"
        reasonLabel="Reason (kept on record)"
        confirmLabel={refundItem ? `Refund ${m(refundItem.gross_minor)}` : 'Refund'}
        loading={refund.isPending}
        onConfirm={(reason) =>
          refundItem &&
          refund.mutate(
            { itemId: refundItem.id, reason },
            { onSuccess: () => (toast.success('Refunded. The customer has been told.'), setRefundItem(null)), onError: (e) => toast.error((e as Error).message) },
          )
        }
      />
    </div>
  )
}

// ---------------------------------------------------------------- refunds & invoices
function RefundsCard() {
  const [text, setText] = useUrlState('refunds_q')
  const q = useDebounced(text, 300)
  const list = useConsoleRefunds(q.trim())
  const [, setOrder] = useParam('order')
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  return (
    <Card>
      <CardHeader title="Refunds" description="Every refund, who asked for it and why." />
      <Toolbar>
        <SearchBox value={text} onChange={setText} label="Search refunds" placeholder="Customer email or course" className="sm:max-w-xs" />
      </Toolbar>
      {list.error ? (
        <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
      ) : !list.data ? (
        <div className="grid gap-2 px-5 pb-5">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState icon={<RotateCcw />} title={q.trim() ? 'No refunds match' : 'No refunds yet'} body={q.trim() ? 'Try another email or course.' : 'Refunds made by learners or by staff appear here.'} />
      ) : (
        <>
          <Table className="animate-reveal">
            <thead>
              <tr><Th>Order</Th><Th>Customer</Th><Th>Course</Th><Th className="text-right">Amount</Th><Th>Reason</Th><Th>By</Th><Th>Status</Th><Th>Date</Th></tr>
            </thead>
            <tbody className="stagger">
              {rows.map((r) => (
                <Tr key={r.id}>
                  <Td><button type="button" className="font-semibold text-primary hover:underline" onClick={() => setOrder(r.order_id)}>{r.order_number}</button></Td>
                  <Td className="max-w-48 truncate">{r.name || r.email}</Td>
                  <Td className="max-w-56 truncate">{r.course_title}</Td>
                  <Td className="text-right whitespace-nowrap tabular">{money(r.amount_minor, r.currency, r.exponent)}</Td>
                  <Td className="max-w-64 truncate text-muted" title={r.reason}>{r.reason || '—'}</Td>
                  <Td>{r.by_staff ? 'Staff' : 'Learner'}</Td>
                  <Td><StatusPill status={r.status} /></Td>
                  <Td className="whitespace-nowrap text-muted">{dateTime(r.created_at)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <LoadMore shown={rows.length} noun="refunds" hasMore={list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
        </>
      )}
    </Card>
  )
}

/** With `plans`, a plan filter is shown (kept in the URL as ?payments_plan=). */
export function InvoicesCard({ kind = '', title = 'Invoices', description = 'Stripe invoices for orders and subscriptions.', plans }: { kind?: '' | 'order' | 'subscription'; title?: string; description?: string; plans?: { id: string; name: string }[] }) {
  const [text, setText] = useUrlState('invoices_q')
  const [type, setType] = useUrlState('invoices_type')
  const [planParam, setPlan] = useUrlState('payments_plan')
  const plan = plans ? planParam : ''
  const k = kind || type
  const q = useDebounced(text, 300)
  const list = useConsoleInvoices(q.trim(), k, plan)
  const rows = list.data?.pages.flatMap((p) => p.items) ?? []
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <Toolbar>
        <SearchBox value={text} onChange={setText} label="Search invoices" placeholder="Invoice number or email" className="sm:max-w-xs" />
        {kind ? null : (
          <NativeSelect aria-label="Invoice type" value={k} onChange={(e) => setType(e.target.value)} className="w-full sm:w-48">
            <option value="">Orders and subscriptions</option>
            <option value="order">Orders</option>
            <option value="subscription">Subscriptions</option>
          </NativeSelect>
        )}
        {plans ? (
          <NativeSelect aria-label="Plan" value={plan} onChange={(e) => setPlan(e.target.value)} className="w-full sm:w-48">
            <option value="">All plans</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </NativeSelect>
        ) : null}
      </Toolbar>
      {list.error ? (
        <ErrorState message={(list.error as Error).message} onRetry={() => void list.refetch()} />
      ) : !list.data ? (
        <div className="grid gap-2 px-5 pb-5">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : rows.length === 0 ? (
        text || plan || (!kind && type) ? (
          <EmptyState icon={<FileText />} title="No invoices match" body="Try another search, or clear the filters." action={<Button variant="secondary" onClick={() => (setText(''), setPlan(''), setType(''))}>Clear filters</Button>} />
        ) : (
          <EmptyState icon={<FileText />} title="No invoices yet" body="Stripe sends an invoice for every paid order and subscription payment." />
        )
      ) : (
        <>
          <Table className="animate-reveal">
            <thead>
              <tr><Th>Invoice</Th><Th>Type</Th><Th>Customer</Th><Th className="text-right">Amount</Th><Th>Status</Th><Th>Issued</Th><Th><span className="sr-only">Download</span></Th></tr>
            </thead>
            <tbody className="stagger">
              {rows.map((i) => (
                <Tr key={i.id}>
                  <Td className="font-medium">{i.number}</Td>
                  <Td>{i.kind === 'order' ? 'Order' : 'Subscription'}</Td>
                  <Td className="max-w-48 truncate">{i.name || i.email}</Td>
                  <Td className="text-right whitespace-nowrap tabular">{money(i.amount_minor, i.currency, i.exponent)}</Td>
                  <Td><StatusPill status={i.status} /></Td>
                  <Td className="whitespace-nowrap text-muted">{dateTime(i.issued_at)}</Td>
                  <Td className="text-right">
                    {i.url ? (
                      <Button size="sm" variant="ghost" asChild>
                        <a href={i.url} target="_blank" rel="noopener noreferrer" aria-label={`Download invoice ${i.number}`}><Download /></a>
                      </Button>
                    ) : null}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <LoadMore shown={rows.length} noun="invoices" hasMore={list.hasNextPage} loading={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />
        </>
      )}
    </Card>
  )
}

export function ConsoleSalesPage() {
  const [tab, setTab] = useTabParam(TABS, 'overview')
  const [range, setRange] = useRangeParam()
  return (
    <>
      <PageHeader
        title="Sales & orders"
        description="See what sells, find any order, and handle refunds and invoices."
        actions={
          <>
            {tab === 'overview' ? <div className="hidden sm:flex sm:gap-2"><DateRangeSelect value={range} onChange={setRange} /></div> : null}
            <ExportButton path={ordersCsvPath({})} filename="orders.csv" label="Export all orders" />
          </>
        }
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as (typeof TABS)[number])}>
        <TabsList aria-label="Sales sections">
          <TabsTrigger value="overview"><TrendingUp aria-hidden /> Sales overview</TabsTrigger>
          <TabsTrigger value="orders"><ShoppingCart aria-hidden /> All orders</TabsTrigger>
          <TabsTrigger value="refunds"><RotateCcw aria-hidden /> Refunds</TabsTrigger>
          <TabsTrigger value="invoices"><FileText aria-hidden /> Invoices</TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><Overview /></TabsContent>
        <TabsContent value="orders"><OrdersCard /></TabsContent>
        <TabsContent value="refunds"><RefundsCard /></TabsContent>
        <TabsContent value="invoices"><InvoicesCard /></TabsContent>
      </Tabs>
      <OrderSheet />
    </>
  )
}
