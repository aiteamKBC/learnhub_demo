import { Armchair, ArrowLeftRight, CalendarDays, Check, Plus, ShoppingCart, Undo2, UserPlus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, NativeSelect, Textarea } from '@/components/ui/input'
import { ErrorState, PageHeader } from '@/components/ui/misc'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import {
  type SeatHolder,
  type SeatLine,
  type SeatSlotRow,
  type SeatSwap,
  useChooseSeatSlot,
  useCancelSwap,
  useDecideSwap,
  useGiveSeat,
  useReleaseSeat,
  useRequestSwap,
  useSeatHolders,
  useSeatOrders,
  useSeatSlots,
  useSeatSwaps,
} from '@/features/corporate/programSeats'
import { InviteTeam, TopUpDialog } from '@/features/corporate/InviteTeam'
import { PersonPicker, QueryBlock, StatusBadge } from '@/features/corporate/ui'
import { cn } from '@/lib/cn'
import { money, shortDate } from '@/lib/format'
import { Link } from '@/lib/router'

const ORDER_STATUS = {
  draft: { label: 'Being built', tone: 'neutral' },
  pending: { label: 'Waiting for payment', tone: 'warning' },
  quote: { label: 'Own intake, waiting for payment', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  expired: { label: 'Not paid', tone: 'neutral' },
} as const
const HOLDER_STATUS = {
  active: { label: 'Has the seat', tone: 'success' },
  released: { label: 'Released', tone: 'neutral' },
  swapped: { label: 'Swapped', tone: 'neutral' },
} as const
const SWAP_STATUS = {
  pending_company: { label: 'Waiting for your company', tone: 'warning' },
  pending_provider: { label: 'Waiting for the provider', tone: 'info' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Not approved', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
} as const

const lineTitle = (l: SeatLine) => `${l.program_title}${l.module_title ? `: ${l.module_title}` : ''}`

function LineCard({ line, selected, onSelect }: { line: SeatLine; selected: boolean; onSelect: () => void }) {
  const free = line.seats - line.used
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'grid gap-3 rounded-lg border bg-surface p-4 text-left transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        selected ? 'border-primary shadow-sm ring-1 ring-primary' : 'border-border hover:shadow-sm',
      )}
    >
      <span className="line-clamp-2 font-semibold break-words">{lineTitle(line)}</span>
      <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Badge tone={line.mode === 'live' ? 'info' : 'neutral'}>{line.mode === 'live' ? 'Live' : 'Recorded'}</Badge>
        {line.cohort_name ? (
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" /> {line.cohort_name}
            {line.cohort_start ? `, ${shortDate(line.cohort_start)}` : ''}
          </span>
        ) : null}
      </span>
      <Progress title="Seats taken" value={line.seats ? Math.round((line.used / line.seats) * 100) : 0} label={`${line.used} of ${line.seats} seats taken`} />
      <span className="flex justify-between text-sm">
        <span className="text-muted">
          {line.used} of {line.seats} taken
        </span>
        <span className={free ? 'font-medium text-success' : 'text-muted'}>{free} free</span>
      </span>
    </button>
  )
}

function GiveSeat({ line, holders }: { line: SeatLine; holders: string[] }) {
  const [open, setOpen] = useState(false)
  const give = useGiveSeat()
  const full = line.used >= line.seats
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button size="sm" onClick={() => setOpen(true)} disabled={full} title={full ? 'No free seats left' : undefined}>
        <UserPlus /> Give a seat
      </Button>
      <DialogContent title={`Give a seat: ${lineTitle(line)}`} description={line.cohort_name ? `They join ${line.cohort_name} in the group with the most room.` : 'They can start straight away.'}>
        <PersonPicker
          label="Who should get it?"
          exclude={holders}
          disabled={give.isPending}
          onPick={(p) =>
            give.mutate(
              { line_id: line.id, user_id: p.user_id },
              {
                onSuccess: () => {
                  toast.success(`${p.name || p.email} has a seat`)
                  setOpen(false)
                },
                onError: (e) => toast.error((e as Error).message),
              },
            )
          }
        />
      </DialogContent>
    </Dialog>
  )
}

function SwapDialog({ holder, holders, onClose }: { holder: SeatHolder; holders: string[]; onClose: () => void }) {
  const swap = useRequestSwap()
  const [to, setTo] = useState<{ user_id: string; name: string; email: string } | null>(null)
  const [reason, setReason] = useState('')
  const needsReason = holder.past_cutoff && reason.trim().length < 10
  const send = () =>
    to &&
    swap.mutate(
      { id: holder.id, to_user_id: to.user_id, reason: reason.trim() },
      {
        onSuccess: (s) => {
          toast.success(s.status === 'pending_provider' ? 'Swap sent to your training provider' : 'Swap sent for your company to approve')
          onClose()
        },
        onError: (e) => toast.error((e as Error).message),
      },
    )
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Swap ${holder.name}'s seat`} description="Your company and then your training provider approve the swap. Their progress stays on record.">
        <div className="grid gap-4">
          {to ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
              <span className="flex min-w-0 items-center gap-3">
                <Avatar name={to.name || to.email} size="sm" />
                <span className="min-w-0 truncate text-sm font-medium">{to.name || to.email}</span>
              </span>
              <Button size="sm" variant="ghost" onClick={() => setTo(null)}>
                Change
              </Button>
            </div>
          ) : (
            <PersonPicker label="Who should take the seat?" exclude={holders} onPick={setTo} />
          )}
          <Field label={holder.past_cutoff ? 'Why does the seat need to move?' : 'Reason (optional)'} hint={holder.past_cutoff ? 'This seat is past the swap cut-off, so a reason is needed.' : undefined}>
            {(p) => <Textarea {...p} rows={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={send} loading={swap.isPending} disabled={!to || needsReason}>
              <ArrowLeftRight /> Request swap
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Holders({ line, canBuy, exponent }: { line: SeatLine; canBuy: boolean; exponent: number }) {
  const q = useSeatHolders(line.id)
  const [topUp, setTopUp] = useState(false)
  const release = useReleaseSeat()
  const [swapping, setSwapping] = useState<SeatHolder | null>(null)
  const active = (q.data?.items ?? []).filter((h) => h.status === 'active').map((h) => h.user_id)
  return (
    <Card>
      <CardHeader
        title={lineTitle(line)}
        description={line.held ? `People with one of these seats. ${line.held} kept for people you invited.` : 'People with one of these seats'}
        action={
          <span className="flex flex-wrap justify-end gap-2">
            {canBuy ? (
              <Button size="sm" variant={line.used >= line.seats ? 'primary' : 'secondary'} onClick={() => setTopUp(true)}>
                <Plus /> Add seats
              </Button>
            ) : null}
            {canBuy ? <GiveSeat line={line} holders={active} /> : null}
          </span>
        }
      />
      {topUp ? <TopUpDialog line={line} wanted={1} exponent={exponent} onClose={() => setTopUp(false)} /> : null}
      <QueryBlock query={{ ...q, data: q.data?.items }} empty={{ icon: <Armchair />, title: 'No seats given yet', body: 'Give a seat to someone in your company to start them.' }}>
        {(items) => (
          <Table>
            <thead>
              <tr>
                <Th>Person</Th>
                <Th className="hidden sm:table-cell">Progress</Th>
                <Th className="hidden md:table-cell">Status</Th>
                <Th className="w-24">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody className="stagger">
              {items.map((h) => (
                <Tr key={h.id}>
                  <Td>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={h.name} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{h.name}</span>
                        <span className="block truncate text-xs text-muted">{h.email}</span>
                      </span>
                    </span>
                  </Td>
                  <Td className="hidden w-40 sm:table-cell">
                    <Progress value={h.progress_pct} label={`${Math.round(h.progress_pct)}% done`} />
                  </Td>
                  <Td className="hidden md:table-cell">
                    {h.open_swap_id ? <Badge tone="warning">Swap waiting</Badge> : <StatusBadge map={HOLDER_STATUS} status={h.status} />}
                  </Td>
                  <Td>
                    {h.status === 'active' ? (
                      <span className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" aria-label={`Swap ${h.name}'s seat`} title="Swap seat" disabled={!!h.open_swap_id} onClick={() => setSwapping(h)}>
                          <ArrowLeftRight />
                        </Button>
                        {q.data?.can_release && !h.started ? (
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Take back ${h.name}'s seat`}
                            title="Take back (not started yet)"
                            disabled={release.isPending || !!h.open_swap_id}
                            onClick={() => release.mutate(h.id, { onSuccess: () => toast.success('Seat taken back'), onError: (e) => toast.error((e as Error).message) })}
                          >
                            <Undo2 />
                          </Button>
                        ) : null}
                      </span>
                    ) : null}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </QueryBlock>
      {swapping ? <SwapDialog holder={swapping} holders={active} onClose={() => setSwapping(null)} /> : null}
    </Card>
  )
}

function SwapRow({ s }: { s: SeatSwap }) {
  const decide = useDecideSwap()
  const cancel = useCancelSwap()
  const done = (msg: string) => ({ onSuccess: () => toast.success(msg), onError: (e: unknown) => toast.error((e as Error).message) })
  return (
    <li className="grid gap-2 border-b border-border px-5 py-4 last:border-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="text-sm font-medium break-words">
          {s.from_name} → {s.to_name}
        </p>
        <p className="text-xs text-muted break-words">
          {s.program_title}
          {s.module_title ? `: ${s.module_title}` : ''} · asked by {s.requested_by_name}
          {s.after_cutoff ? ' · past the cut-off' : ''}
        </p>
        {s.reason ? <p className="mt-1 text-sm break-words">“{s.reason}”</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge map={SWAP_STATUS} status={s.status} />
        {s.can_decide ? (
          <>
            <Button size="sm" onClick={() => decide.mutate({ id: s.id, approve: true, note: '' }, done('Swap approved. It now goes to your training provider.'))} loading={decide.isPending}>
              <Check /> Approve
            </Button>
            <Button size="sm" variant="secondary" onClick={() => decide.mutate({ id: s.id, approve: false, note: '' }, done('Swap turned down'))} disabled={decide.isPending}>
              <X /> Turn down
            </Button>
          </>
        ) : null}
        {s.can_cancel ? (
          <Button size="sm" variant="ghost" onClick={() => cancel.mutate(s.id, done('Swap cancelled'))} loading={cancel.isPending}>
            Cancel swap
          </Button>
        ) : null}
      </div>
    </li>
  )
}

/** /business/program-seats (M22): the company's program seat orders, who holds each seat,
 * seat swaps waiting for someone, and "Buy more seats". */
/** M38 (Q-L4): the admin picks the weekly class time for each person on a live intake. Anyone
 * without one by the slot deadline gets the time with the most room. Hidden when nobody holds
 * a live seat on an intake that hasn't started. */
function WeeklySlots() {
  const q = useSeatSlots()
  const rows = q.data?.items ?? []
  if (q.isPending) return <Skeleton className="h-24" />
  if (q.isError)
    return (
      <Card>
        <ErrorState message="The weekly class times didn’t load." onRetry={() => q.refetch()} />
      </Card>
    )
  if (!rows.length) return null
  const missing = rows.filter((r) => !r.slot && r.slots.length).length
  return (
    <Card className="animate-reveal">
      <CardHeader
        title="Weekly class times"
        description={
          missing
            ? `${missing} ${missing === 1 ? 'person needs' : 'people need'} a class time. Anyone without one by the deadline gets the time with the most room.`
            : 'Everyone on a live intake has a weekly class time. You can change it until the intake starts.'
        }
      />
      <Table>
        <thead>
          <tr>
            <Th>Person</Th>
            <Th className="hidden md:table-cell">Intake</Th>
            <Th>Class time</Th>
          </tr>
        </thead>
        <tbody className="stagger">
          {rows.map((r) => (
            <SlotRow key={r.enrollment_id} r={r} canChoose={!!q.data?.can_choose} />
          ))}
        </tbody>
      </Table>
    </Card>
  )
}

function SlotRow({ r, canChoose }: { r: SeatSlotRow; canChoose: boolean }) {
  const choose = useChooseSeatSlot()
  const pick = (groupId: string) =>
    choose.mutate({ enrollment_id: r.enrollment_id, group_id: groupId }, { onSuccess: () => toast.success(`Class time saved for ${r.name}`), onError: (e) => toast.error((e as Error).message) })
  return (
    <Tr>
      <Td>
        <p className="font-medium">{r.name}</p>
        <p className="text-xs text-muted md:hidden">
          {r.program}, {r.intake}
        </p>
      </Td>
      <Td className="hidden md:table-cell">
        <p>{r.program}</p>
        <p className="text-xs text-muted">
          {r.intake}, starts {shortDate(r.start_date)}
          {r.slot_deadline && !r.slot ? `. Choose by ${shortDate(r.slot_deadline)}` : ''}
        </p>
      </Td>
      <Td>
        {!r.slots.length ? (
          <span className="text-[13px] text-muted">Times not set yet</span>
        ) : canChoose ? (
          <NativeSelect aria-label={`Class time for ${r.name}`} value={r.group_id ?? ''} disabled={choose.isPending} onChange={(e) => e.target.value && pick(e.target.value)} className="min-w-44">
            {!r.group_id ? <option value="">Choose a time</option> : null}
            {r.slots.map((g) => (
              <option key={g.id} value={g.id} disabled={g.full && g.id !== r.group_id}>
                {g.label}
                {g.tutor_name ? `, with ${g.tutor_name}` : ''}
                {g.full && g.id !== r.group_id ? ' (full)' : ''}
              </option>
            ))}
          </NativeSelect>
        ) : (
          <span className={cn('text-[13px]', !r.slot && 'text-warning')}>{r.slot ?? 'Not chosen yet'}</span>
        )}
      </Td>
    </Tr>
  )
}

export function ProgramSeatsPage() {
  const [params] = useSearchParams()
  const orders = useSeatOrders()
  const swaps = useSeatSwaps(true)
  // a refunded line (its intake was cancelled, M38) has no seats left to give
  const lines = (orders.data?.items ?? []).filter((o) => o.status === 'paid').flatMap((o) => o.lines.filter((l) => !l.refunded_at))
  const [selected, setSelected] = useState<string | null>(null)
  const line = lines.find((l) => l.id === selected) ?? lines[0]
  const waiting = (orders.data?.items ?? []).some((o) => o.status === 'pending')
  const paid = params.get('paid') === '1'
  const refetch = orders.refetch
  useEffect(() => {
    if (!paid || !waiting) return
    const t = setInterval(() => void refetch(), 3000) // the webhook lands a moment after Stripe sends you back
    return () => clearInterval(t)
  }, [paid, waiting, refetch])
  const buy = orders.data?.can_buy ? (
    <Button asChild>
      <Link to="/business/marketplace">
        <ShoppingCart /> Buy more seats
      </Link>
    </Button>
  ) : undefined

  return (
    <>
      <PageHeader title="Programme seats" description="Seats on programmes and modules. Choose one to see who has a seat, give out the rest or swap them." actions={buy} />
      <div className="grid gap-6">
      {paid && waiting ? (
        <Card className="p-4 text-sm" role="status">
          Confirming your payment. Your new seats appear here in a moment.
        </Card>
      ) : null}
      {swaps.data?.items.length ? (
        <Card className="animate-reveal">
          <CardHeader title="Seat swaps waiting" description="A swap needs your company's approval first, then your training provider's." />
          <ul className="stagger mt-2">
            {swaps.data.items.map((s) => (
              <SwapRow key={s.id} s={s} />
            ))}
          </ul>
        </Card>
      ) : null}
      <WeeklySlots />
      <QueryBlock query={{ ...orders, data: orders.data ? lines : undefined }} empty={{ icon: <Armchair />, title: 'No program seats yet', body: 'Buy seats on a program or a module, then give them to your people.', action: buy }}>
        {() => (
          // the seat lines on the left, the chosen line's holders beside them
          <div className="grid items-start gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
            <section aria-label="What you have bought" className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {lines.map((l) => (
                <LineCard key={l.id} line={l} selected={l.id === line?.id} onSelect={() => setSelected(l.id)} />
              ))}
            </section>
            {line ? <Holders key={line.id} line={line} canBuy={!!orders.data?.can_buy} exponent={orders.data?.exponent ?? 2} /> : null}
          </div>
        )}
      </QueryBlock>
      {lines.length && orders.data?.can_buy ? (
        <section className="grid gap-3" aria-labelledby="invite-with-seats">
          <div>
            <h2 id="invite-with-seats" className="text-base font-semibold">
              Invite new people onto a seat
            </h2>
            <p className="text-[13px] text-muted">For people not in your company yet. They get an email to join, with their seat waiting for them.</p>
          </div>
          <InviteTeam />
        </section>
      ) : null}
      {orders.data?.items.length ? (
        <Card>
          <CardHeader title="Order history" description="Every seat order, newest first" />
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th className="hidden sm:table-cell">Seats</Th>
                <Th>Total</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {orders.data.items.map((o) => (
                <Tr key={o.id}>
                  <Td className="whitespace-nowrap">{shortDate(o.paid_at ?? o.created_at)}</Td>
                  <Td className="hidden sm:table-cell">{o.lines.reduce((n, l) => n + l.seats, 0)} seats</Td>
                  <Td className="tabular">{money(o.total_minor, o.currency, orders.data?.exponent)}</Td>
                  <Td>
                    {o.lines.some((l) => l.refunded_at) ? (
                      <Badge tone="neutral">{o.lines.every((l) => l.refunded_at) ? 'Refunded' : 'Partly refunded'}</Badge>
                    ) : (
                      <StatusBadge map={ORDER_STATUS} status={o.status} />
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : null}
      </div>
    </>
  )
}
