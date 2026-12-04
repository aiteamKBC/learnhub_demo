import { Building2, CalendarPlus, FileText, X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { EmptyState, LoadError, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toMajor, toMinor } from '@/features/console/money-ui'
import { StatusBadge } from '@/features/corporate/ui'
import { type ConsoleIntakeRequest, useBuildPrivateIntake, useQuoteIntake, useRefuseIntake, useStaffIntakeRequests } from '@/features/programs/api'
import { money, shortDate } from '@/lib/format'
import { Link } from '@/lib/router'

const INTAKE_REQUEST_STATUS = {
  submitted: { label: 'Waiting for a quote', tone: 'warning' },
  quoted: { label: 'Quote sent', tone: 'info' },
  accepted: { label: 'Accepted, not paid', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
  declined: { label: 'Quote declined', tone: 'neutral' },
  refused: { label: 'Not possible', tone: 'danger' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
} as const

const OPEN = ['submitted', 'quoted']
const err = (e: unknown) => toast.error((e as Error).message)
const iso = (d: Date) => d.toLocaleDateString('en-CA')
const addDays = (isoDay: string, n: number) => {
  const d = new Date(`${isoDay}T12:00:00`)
  d.setDate(d.getDate() + n)
  return iso(d)
}

function BuildDialog({ r, onClose }: { r: ConsoleIntakeRequest; onClose: () => void }) {
  const build = useBuildPrivateIntake()
  const [name, setName] = useState(`${r.org_name}, ${new Date(`${r.earliest_start}T12:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`)
  const [start, setStart] = useState(r.earliest_start)
  const [closes, setCloses] = useState('')
  const [tomorrow] = useState(() => addDays(iso(new Date()), 1))
  const submit = (e: FormEvent) => {
    e.preventDefault()
    build.mutate(
      { id: r.id, name: name.trim(), start_date: start, booking_closes_on: closes || null },
      {
        onSuccess: () => {
          toast.success('Private intake built. Add its weekly groups, then send the quote.')
          onClose()
        },
        onError: err,
      },
    )
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title="Build the private intake" description={`Only ${r.org_name} can see and book it. It holds ${r.seats} places and is never announced.`}>
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Intake name">{(p) => <Input {...p} required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Start date" hint={`They asked to start from ${shortDate(r.earliest_start)}.`}>
            {(p) => <Input {...p} type="date" required min={tomorrow} value={start} onChange={(e) => setStart(e.target.value)} />}
          </Field>
          <Field label="Booking closes (optional)" hint="The last day the company can name people for a place.">
            {(p) => <Input {...p} type="date" max={start} value={closes} onChange={(e) => setCloses(e.target.value)} />}
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={build.isPending}>
              <CalendarPlus /> Build intake
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function QuoteDialog({ r, onClose }: { r: ConsoleIntakeRequest; onClose: () => void }) {
  const quote = useQuoteIntake()
  const [perSeat, setPerSeat] = useState(r.quote_per_seat)
  const [amount, setAmount] = useState(r.quote_minor ? toMajor(r.quote_per_seat ? r.quote_minor / r.seats : r.quote_minor, r.exponent) : '')
  const lastDay = r.cohort_start ? addDays(r.cohort_start, -1) : undefined
  const [valid, setValid] = useState(() => {
    const two = addDays(iso(new Date()), 14)
    return lastDay && two > lastDay ? lastDay : two
  })
  const [note, setNote] = useState(r.quote_note)
  const [today] = useState(() => iso(new Date()))
  const minor = toMinor(amount, r.exponent)
  const total = minor == null ? null : perSeat ? minor * r.seats : minor
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!minor || minor <= 0) return void toast.error('Enter a price above zero.')
    quote.mutate(
      { id: r.id, amount_minor: minor, per_seat: perSeat, valid_until: valid, note: note.trim() },
      {
        onSuccess: () => {
          toast.success(`Quote sent to ${r.org_name}`)
          onClose()
        },
        onError: err,
      },
    )
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={r.status === 'quoted' ? 'Send a new quote' : 'Send the quote'} description={`${r.program_title}${r.module_title ? `: ${r.module_title}` : ''}, ${r.seats} seats on ${r.cohort_name}. The company's admins are told straight away.`}>
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Priced as">
            {(p) => (
              <NativeSelect {...p} value={perSeat ? 'seat' : 'total'} onChange={(e) => setPerSeat(e.target.value === 'seat')}>
                <option value="total">One total</option>
                <option value="seat">A price per seat</option>
              </NativeSelect>
            )}
          </Field>
          <Field label={perSeat ? `Price per seat (${r.currency})` : `Total price (${r.currency})`} hint={total != null && total > 0 ? `The company pays ${money(total, r.currency, r.exponent)} in total.` : undefined}>
            {(p) => <Input {...p} inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} />}
          </Field>
          <Field label="Valid until" hint="Must be before the intake starts.">
            {(p) => <Input {...p} type="date" required min={today} max={lastDay} value={valid} onChange={(e) => setValid(e.target.value)} />}
          </Field>
          <Field label="Note to the company (optional)">{(p) => <Textarea {...p} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={quote.isPending}>
              <FileText /> Send quote
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function RefuseDialog({ r, onClose }: { r: ConsoleIntakeRequest; onClose: () => void }) {
  const refuse = useRefuseIntake()
  const [note, setNote] = useState('')
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        title="Say this isn't possible?"
        description={`${r.org_name} sees your reason. ${r.status === 'accepted' ? 'Their unpaid payment is cancelled. ' : ''}An empty private intake is cancelled.`}
      >
        <div className="grid gap-4">
          <Field label="Reason for the company" hint="At least a sentence.">
            {(p) => <Textarea {...p} rows={3} minLength={10} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={note.trim().length < 10}
              loading={refuse.isPending}
              onClick={() =>
                refuse.mutate(
                  { id: r.id, note: note.trim() },
                  {
                    onSuccess: () => {
                      toast.success('Company told')
                      onClose()
                    },
                    onError: err,
                  },
                )
              }
            >
              <X /> Not possible
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

type Open = { kind: 'build' | 'quote' | 'refuse'; r: ConsoleIntakeRequest }

function RequestCard({ r, canBuild, onOpen }: { r: ConsoleIntakeRequest; canBuild: boolean; onOpen: (o: Open) => void }) {
  const open = OPEN.includes(r.status)
  return (
    <Card className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <div className="grid min-w-0 gap-1.5">
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <Building2 className="size-3.5" aria-hidden /> {r.org_name}, asked {shortDate(r.created_at)} by {r.requested_by}
        </p>
        <p className="font-medium break-words">
          {r.program_title}
          {r.module_title ? `: ${r.module_title}` : ''}
          <span className="text-sm font-normal text-muted">
            {' '}
            ({r.seats} seats, from {shortDate(r.earliest_start)})
          </span>
        </p>
        {r.times ? <p className="text-sm break-words">Days and times: {r.times}</p> : null}
        {r.notes ? <p className="text-sm break-words text-muted">“{r.notes}”</p> : null}
        <p className="flex flex-wrap items-center gap-2 text-sm">
          {r.cohort_id ? (
            <Link to={`/curriculum/cohorts/${r.cohort_id}`} className="font-medium text-primary hover:underline">
              {r.cohort_name}, starts {shortDate(r.cohort_start!)}
            </Link>
          ) : (
            <span className="text-muted">No intake built yet</span>
          )}
          {r.quote_minor != null ? (
            <Badge tone="neutral">
              {money(r.quote_minor, r.currency, r.exponent)}
              {r.quote_valid_until ? `, valid to ${shortDate(r.quote_valid_until)}` : ''}
            </Badge>
          ) : null}
          {r.pay_by ? <Badge tone="neutral">{r.pay_by === 'invoice' ? 'Paying by invoice' : 'Paying by card'}</Badge> : null}
        </p>
        {r.staff_note ? <p className="text-xs break-words text-muted">Reason given: {r.staff_note}</p> : null}
      </div>
      <div className="flex flex-wrap items-start gap-2 sm:flex-col sm:items-end">
        <StatusBadge map={INTAKE_REQUEST_STATUS} status={r.status} />
        {open && !r.cohort_id && canBuild ? (
          <Button size="sm" onClick={() => onOpen({ kind: 'build', r })}>
            <CalendarPlus /> Build intake
          </Button>
        ) : null}
        {open && r.cohort_id ? (
          <Button size="sm" variant={r.status === 'quoted' ? 'secondary' : 'primary'} onClick={() => onOpen({ kind: 'quote', r })}>
            <FileText /> {r.status === 'quoted' ? 'New quote' : 'Send quote'}
          </Button>
        ) : null}
        {open || r.status === 'accepted' ? (
          <Button size="sm" variant="ghost" onClick={() => onOpen({ kind: 'refuse', r })}>
            <X /> Not possible
          </Button>
        ) : null}
      </div>
    </Card>
  )
}

/** Curriculum › Private intakes (M40, live intakes plan L5 and L9): companies asking for their
 * own intake of a programme. Build the private intake, add its groups on the intake page, then
 * quote. Needs companies.manage; building also needs cohorts.manage (the server checks both). */
export function ConsoleIntakeRequestsPage() {
  const [tab, setTab] = useState('open')
  const q = useStaffIntakeRequests(tab === 'open' ? 'open' : '')
  const [dialog, setDialog] = useState<Open | null>(null)
  const items = tab === 'open' ? q.data?.items : q.data?.items.filter((r) => !OPEN.includes(r.status))
  return (
    <>
      <PageHeader title="Private intakes" description="Companies asking for their own intake of a programme. Build it, add its groups, then send a quote." />
      <Tabs value={tab} onValueChange={setTab} className="mb-4">
        <TabsList>
          <TabsTrigger value="open">Waiting for you</TabsTrigger>
          <TabsTrigger value="closed">Answered</TabsTrigger>
        </TabsList>
      </Tabs>
      {q.error ? (
        <LoadError error={q.error} need="Manage companies" onRetry={() => void q.refetch()} />
      ) : !items ? (
        <div className="grid gap-4" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      ) : !items.length ? (
        <EmptyState
          icon={<Building2 />}
          title={tab === 'open' ? 'No requests waiting' : 'Nothing answered yet'}
          body={tab === 'open' ? 'When a company asks for its own intake, it shows here.' : 'Quotes that were accepted, paid, declined or refused are kept here.'}
        />
      ) : (
        <div className="stagger grid gap-4 animate-reveal">
          {items.map((r) => (
            <RequestCard key={r.id} r={r} canBuild={q.data!.can_build} onOpen={setDialog} />
          ))}
        </div>
      )}
      {dialog?.kind === 'build' ? <BuildDialog r={dialog.r} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'quote' ? <QuoteDialog r={dialog.r} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'refuse' ? <RefuseDialog r={dialog.r} onClose={() => setDialog(null)} /> : null}
    </>
  )
}
