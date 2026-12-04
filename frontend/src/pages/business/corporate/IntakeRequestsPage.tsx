import { CalendarPlus, Check, CreditCard, FileText, Radio, Undo2, X } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import {
  type SeatIntakeRequest,
  type SeatIntakeRequests,
  useAcceptIntakeQuote,
  useDeclineIntakeQuote,
  useIntakeRequests,
  usePayIntakeQuote,
  useRequestIntake,
  useSendIntakeInvoice,
  useWithdrawIntake,
} from '@/features/corporate/programSeats'
import { StatusBadge } from '@/features/corporate/ui'
import { money, shortDate } from '@/lib/format'
import { Link } from '@/lib/router'

const STATUS = {
  submitted: { label: 'Waiting for a quote', tone: 'warning' },
  quoted: { label: 'Quote ready', tone: 'info' },
  accepted: { label: 'Waiting for payment', tone: 'warning' },
  paid: { label: 'Booked', tone: 'success' },
  declined: { label: 'You declined', tone: 'neutral' },
  refused: { label: 'Not possible', tone: 'danger' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
} as const

const err = (e: unknown) => toast.error((e as Error).message)
const weekAhead = () => {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return d.toLocaleDateString('en-CA')
}

function RequestDialog({ data, onClose }: { data: SeatIntakeRequests; onClose: () => void }) {
  const ask = useRequestIntake()
  const [offerId, setOfferId] = useState(data.offers[0]?.offer_id ?? '')
  const offer = data.offers.find((o) => o.offer_id === offerId)
  const [seats, setSeats] = useState(String(offer?.min_seats ?? 1))
  const [start, setStart] = useState(weekAhead())
  const [times, setTimes] = useState('')
  const [notes, setNotes] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask.mutate(
      { offer_id: offerId, seats: Number(seats), earliest_start: start, times: times.trim(), notes: notes.trim() },
      {
        onSuccess: () => {
          toast.success('Request sent. We will build your intake and send you a quote.')
          onClose()
        },
        onError: err,
      },
    )
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title="Request your own intake" description="A live intake only your company can see and book. We set it up around you, then send you a quote.">
        <form className="grid gap-4" onSubmit={submit}>
          <Field label="Programme">
            {(p) => (
              <NativeSelect
                {...p}
                required
                value={offerId}
                onChange={(e) => {
                  setOfferId(e.target.value)
                  const next = data.offers.find((o) => o.offer_id === e.target.value)
                  if (next && Number(seats) < next.min_seats) setSeats(String(next.min_seats))
                }}
              >
                {data.offers.map((o) => (
                  <option key={o.offer_id} value={o.offer_id}>
                    {o.program_title}
                    {o.module_title ? `: ${o.module_title}` : ' (whole programme)'}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Seats" hint={offer ? `At least ${offer.min_seats}.` : undefined}>
            {(p) => <Input {...p} type="number" required min={offer?.min_seats ?? 1} max={500} value={seats} onChange={(e) => setSeats(e.target.value)} />}
          </Field>
          <Field label="Start no earlier than">{(p) => <Input {...p} type="date" required min={weekAhead()} value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
          <Field label="Days and times that suit you (optional)" hint="For example: Tuesday mornings, or any weekday after 2pm.">
            {(p) => <Input {...p} maxLength={300} value={times} onChange={(e) => setTimes(e.target.value)} />}
          </Field>
          <Field label="Anything else (optional)">{(p) => <Textarea {...p} rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={ask.isPending} disabled={!offerId}>
              <CalendarPlus /> Send request
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function AcceptDialog({ r, onClose }: { r: SeatIntakeRequest; onClose: () => void }) {
  const exponent = r.exponent
  const accept = useAcceptIntakeQuote()
  const pay = usePayIntakeQuote()
  const [payBy, setPayBy] = useState<'card' | 'invoice'>('card')
  const go = () =>
    accept.mutate(
      { id: r.id, pay_by: payBy, quoted_at: r.quoted_at! },
      {
        onSuccess: () => {
          if (payBy === 'invoice') {
            toast.success('Quote accepted. Your invoice is on its way by email.')
            onClose()
            return
          }
          pay.mutate(r.id, { onSuccess: (s) => window.location.assign(s.checkout_url), onError: (e) => (err(e), onClose()) })
        },
        onError: (e) => (err(e), onClose()),
      },
    )
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title="Accept this quote?" description={`${r.seats} seats on ${r.cohort_name}, starting ${shortDate(r.cohort_start!)}, for ${money(r.quote_minor!, r.currency, exponent)}.`}>
        <div className="grid gap-4">
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">How will you pay?</legend>
            {(
              [
                ['card', 'Card, now', 'You go to a secure payment page.', CreditCard],
                ['invoice', 'Invoice', 'We email an invoice to your billing contact. Your places are booked once it is paid.', FileText],
              ] as const
            ).map(([value, label, hint, Icon]) => (
              <label key={value} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary-soft/40">
                <input type="radio" name="pay-by" value={value} checked={payBy === value} onChange={() => setPayBy(value)} className="mt-1 accent-[var(--color-primary)]" />
                <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <span className="grid gap-0.5">
                  <span className="text-sm font-medium">{label}</span>
                  <span className="text-xs text-muted">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button loading={accept.isPending || pay.isPending} onClick={go}>
              <Check /> {payBy === 'card' ? 'Accept and pay' : 'Accept and send invoice'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function DeclineDialog({ r, onClose }: { r: SeatIntakeRequest; onClose: () => void }) {
  const decline = useDeclineIntakeQuote()
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title="Decline this quote?" description="We cancel the intake we set up for you. You can ask again later.">
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Keep the quote
          </Button>
          <Button
            variant="danger"
            loading={decline.isPending}
            onClick={() =>
              decline.mutate(r.id, {
                onSuccess: () => {
                  toast.success('Quote declined')
                  onClose()
                },
                onError: err,
              })
            }
          >
            <X /> Decline quote
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function RequestCard({ r, onAccept, onDecline }: { r: SeatIntakeRequest; onAccept: () => void; onDecline: () => void }) {
  const exponent = r.exponent
  const withdraw = useWithdrawIntake()
  const pay = usePayIntakeQuote()
  const resend = useSendIntakeInvoice()
  const quoted = r.status === 'quoted'
  return (
    <Card className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
      <div className="grid min-w-0 gap-1.5">
        <p className="text-xs text-muted">Asked {shortDate(r.created_at)}</p>
        <p className="font-medium break-words">
          {r.program_title}
          {r.module_title ? `: ${r.module_title}` : ''}
          <span className="text-sm font-normal text-muted">
            {' '}
            ({r.seats} seats, from {shortDate(r.earliest_start)})
          </span>
        </p>
        {r.cohort_name && r.cohort_start ? (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <Radio className="size-3.5 text-primary" aria-hidden />
            {r.cohort_name}, starts {shortDate(r.cohort_start)}
          </p>
        ) : null}
        {r.quote_minor != null && ['quoted', 'accepted', 'paid'].includes(r.status) ? (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-lg font-semibold tabular-nums">{money(r.quote_minor, r.currency, exponent)}</span>
            {r.quote_per_seat ? <span className="text-muted">({money(Math.round(r.quote_minor / r.seats), r.currency, exponent)} a seat)</span> : null}
            {quoted && r.quote_valid_until ? <Badge tone={r.quote_expired ? 'danger' : 'neutral'}>{r.quote_expired ? 'Expired' : `Valid until ${shortDate(r.quote_valid_until)}`}</Badge> : null}
          </p>
        ) : null}
        {r.quote_note && quoted ? <p className="text-sm break-words text-muted">“{r.quote_note}”</p> : null}
        {r.staff_note ? <p className="text-sm break-words text-muted">{r.staff_note}</p> : null}
        {r.status === 'paid' ? (
          <p className="text-sm">
            Give the seats to your people on{' '}
            <Link to="/business/program-seats" className="font-medium text-primary hover:underline">
              Programme seats
            </Link>
            .
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-start gap-2 sm:flex-col sm:items-end">
        <StatusBadge map={STATUS} status={r.status} />
        {quoted && !r.quote_expired ? (
          <Button size="sm" onClick={onAccept}>
            <Check /> Accept quote
          </Button>
        ) : null}
        {quoted ? (
          <Button size="sm" variant="secondary" onClick={onDecline}>
            <X /> Decline
          </Button>
        ) : null}
        {r.status === 'submitted' ? (
          <Button size="sm" variant="ghost" loading={withdraw.isPending} onClick={() => withdraw.mutate(r.id, { onSuccess: () => toast.success('Request withdrawn'), onError: err })}>
            <Undo2 /> Withdraw
          </Button>
        ) : null}
        {r.status === 'accepted' && r.pay_by === 'card' ? (
          <Button size="sm" loading={pay.isPending} onClick={() => pay.mutate(r.id, { onSuccess: (s) => window.location.assign(s.checkout_url), onError: err })}>
            <CreditCard /> Pay now
          </Button>
        ) : null}
        {r.status === 'accepted' && r.pay_by === 'invoice' && !r.invoice_url ? (
          <Button size="sm" variant="secondary" loading={resend.isPending} onClick={() => resend.mutate(r.id, { onSuccess: () => toast.success('Invoice sent'), onError: err })}>
            <FileText /> Send the invoice
          </Button>
        ) : null}
        {r.status === 'accepted' && r.pay_by === 'invoice' && r.invoice_url ? (
          <Button size="sm" variant="secondary" asChild>
            <a href={r.invoice_url} target="_blank" rel="noreferrer">
              <FileText /> View invoice
            </a>
          </Button>
        ) : null}
      </div>
    </Card>
  )
}

/** Business › Your own intakes (M40, live intakes plan L5 and L9): ask for a private live intake,
 * see the quote, accept and pay by card or invoice. Owners and admins only (the server checks). */
export function IntakeRequestsPage() {
  const [params, setParams] = useSearchParams()
  const paid = params.get('paid') === '1'
  const q = useIntakeRequests(paid)
  const [asking, setAsking] = useState(params.get('new') === '1')
  const [accepting, setAccepting] = useState<SeatIntakeRequest | null>(null)
  const [declining, setDeclining] = useState<SeatIntakeRequest | null>(null)
  const waiting = q.data?.items.some((r) => r.status === 'accepted' && r.pay_by === 'card')
  useEffect(() => {
    if (paid && q.data && !waiting) {
      toast.success('Paid. Your private intake is booked.')
      setParams({}, { replace: true })
    }
  }, [paid, q.data, waiting, setParams])
  const canAsk = !!q.data?.offers.length
  return (
    <>
      <PageHeader
        title="Your own intakes"
        description="Ask for a live intake just for your company. We set it up around your dates, then send you a quote."
        actions={
          <Button onClick={() => setAsking(true)} disabled={!canAsk}>
            <CalendarPlus /> Request your own intake
          </Button>
        }
      />
      {paid && waiting ? <p className="mb-4 text-sm text-muted" role="status">Confirming your payment…</p> : null}
      {q.error ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => void q.refetch()} />
      ) : !q.data ? (
        <div className="grid gap-4" aria-busy="true">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-32 rounded-lg" />
          ))}
        </div>
      ) : !q.data.items.length ? (
        <EmptyState
          icon={<Radio />}
          title="No requests yet"
          body={canAsk ? 'Ask for your own intake and we will come back with dates and a quote.' : 'No programme is taught live at the moment, so there is nothing to ask for yet.'}
        />
      ) : (
        <div className="stagger grid gap-4 animate-reveal">
          {q.data.items.map((r) => (
            <RequestCard key={r.id} r={r} onAccept={() => setAccepting(r)} onDecline={() => setDeclining(r)} />
          ))}
        </div>
      )}
      {asking && q.data && canAsk ? <RequestDialog data={q.data} onClose={() => setAsking(false)} /> : null}
      {accepting ? <AcceptDialog r={accepting} onClose={() => setAccepting(null)} /> : null}
      {declining ? <DeclineDialog r={declining} onClose={() => setDeclining(null)} /> : null}
    </>
  )
}
