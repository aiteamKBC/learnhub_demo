import { AlertTriangle, Clock, Loader2, Send } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'
import { Field, NativeSelect, Textarea } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/misc'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { ConfirmDialog } from '@/features/console/ui'
import { type CohortDetail, type IntakeLive, useAskForSlots, useIntakeLive, useMinimumDecision, useRefundedByHand } from '@/features/programs/api'
import { cn } from '@/lib/cn'
import { money, shortDate } from '@/lib/format'
import { radioKeyDown, radioTabIndex } from '@/lib/radio'
import { Link } from '@/lib/router'
import { day } from '@/lib/schedule'

const err = (e: unknown) => toast.error((e as Error).message)
const DECIDED: Record<string, string> = { run: 'it runs anyway', moved: 'everyone was moved', cancelled: 'cancelled and refunded' }
type RefundRow = IntakeLive['refunds'][number]

/** M38 (plan L2, L6): on the intake page, for cohort managers. The below-minimum decision
 * (once booking has closed), the refunds still to do after a cancel, and the people still
 * waiting for a weekly slot. */
export function IntakeLivePanel({ cohort }: { cohort: CohortDetail }) {
  const q = useIntakeLive(cohort.id, cohort.can_manage)
  if (!cohort.can_manage) return null
  if (q.isPending) return <Skeleton className="h-24" />
  if (q.isError) return <ErrorState message="The bookings for this intake didn’t load." onRetry={() => q.refetch()} />
  const live = q.data
  const due = live.below && live.booking_closed && !live.decision
  const retry = live.decision === 'cancelled' && live.refunds.length > 0
  return (
    <>
      {due ? <MinimumCard cohort={cohort} live={live} /> : null}
      {retry ? <RefundsCard cohort={cohort} live={live} /> : null}
      {live.waiting_for_slot > 0 && cohort.status !== 'cancelled' ? <WaitingCard cohort={cohort} live={live} /> : null}
      {live.decision && !retry ? (
        <p className="animate-reveal text-[13px] text-muted" role="status">
          Below its minimum: {DECIDED[live.decision] ?? live.decision}
          {live.decided_at ? ` on ${shortDate(live.decided_at)}` : ''}.
          {live.moved_to_id ? (
            <>
              {' '}
              <Link to={`/curriculum/cohorts/${live.moved_to_id}`} className="font-medium text-primary underline-offset-2 hover:underline">
                Open the new intake
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </>
  )
}

function WaitingCard({ cohort, live }: { cohort: CohortDetail; live: IntakeLive }) {
  const ask = useAskForSlots(cohort.id)
  const [confirm, setConfirm] = useState(false)
  const hasGroups = cohort.groups.some((g) => g.status === 'active')
  const why = !hasGroups ? 'Add the groups first.' : !cohort.slot_deadline ? 'Set a slot deadline first (Edit details).' : null
  return (
    <Card className="animate-reveal">
      <CardHeader
        title={`Waiting for a weekly slot (${live.waiting_for_slot})`}
        description={
          live.slots_asked_at
            ? `Asked to choose on ${shortDate(live.slots_asked_at)}. Anyone without a slot after ${cohort.slot_deadline ? day(cohort.slot_deadline) : 'the deadline'} gets the group with the most room.`
            : 'Booked on this intake without a group. Once the groups are ready, ask them to choose.'
        }
        action={
          <Button size="sm" variant={live.slots_asked_at ? 'secondary' : 'primary'} disabled={!!why} title={why ?? undefined} onClick={() => setConfirm(true)}>
            <Send /> {live.slots_asked_at ? 'Remind them' : 'Ask them to choose'}
          </Button>
        }
      />
      {why ? <p className="px-5 text-[13px] text-muted sm:px-6">{why}</p> : null}
      <Table>
        <thead>
          <tr>
            <Th>Learner</Th>
            <Th className="hidden sm:table-cell">Booked by</Th>
          </tr>
        </thead>
        <tbody className="stagger">
          {live.waiting.map((w) => (
            <Tr key={w.enrollment_id}>
              <Td>
                <p className="font-medium">{w.name}</p>
                <p className="text-xs text-muted">{w.email}</p>
              </Td>
              <Td className="hidden sm:table-cell">{w.company ?? 'Themselves'}</Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={live.slots_asked_at ? 'Remind them to choose a slot?' : 'Ask them to choose a slot?'}
        body={`Learners who booked themselves get a message. For company seats, the company's admins choose. The deadline is ${cohort.slot_deadline ? day(cohort.slot_deadline) : 'not set'}. Nobody is told twice on the same day.`}
        confirmLabel="Send"
        tone="primary"
        loading={ask.isPending}
        onConfirm={() =>
          ask.mutate(undefined, {
            onSuccess: (r) => {
              const told = r.learners + r.company_admins
              if (!told) toast.info('Everyone waiting was already told today')
              else toast.success(`Told ${r.learners} ${r.learners === 1 ? 'learner' : 'learners'} and ${r.company_admins} company ${r.company_admins === 1 ? 'admin' : 'admins'}`)
              setConfirm(false)
            },
            onError: err,
          })
        }
      />
    </Card>
  )
}

function MinimumCard({ cohort, live }: { cohort: CohortDetail; live: IntakeLive }) {
  const [open, setOpen] = useState(false)
  return (
    <Card className="animate-reveal border-warning/50 bg-warning-soft/40">
      <CardBody className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          <div className="min-w-0">
            <p className="font-semibold">This intake is below its minimum</p>
            <p className="mt-0.5 text-[13px] text-muted">
              Booking closed with {live.count} of the {live.minimum} learners it needs. Decide whether it runs.
            </p>
          </div>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          Decide
        </Button>
      </CardBody>
      {open ? <DecisionDialog cohort={cohort} live={live} onClose={() => setOpen(false)} /> : null}
    </Card>
  )
}

/** After "cancel and refund": the bookings still to refund. While the server is still working
 * through them (no reason yet) they show as in progress; a booking Stripe couldn't refund, or
 * with no card payment on record, is retried or marked as refunded by hand. */
function RefundsCard({ cohort, live }: { cohort: CohortDetail; live: IntakeLive }) {
  const decide = useMinimumDecision(cohort.id)
  const [byHand, setByHand] = useState<RefundRow | null>(null)
  const working = live.refunds.filter((r) => !r.why).length
  const retryable = live.refunds.some((r) => r.why && r.automatic)
  const retry = () =>
    decide.mutate(
      { decision: 'cancel', reason: '' },
      { onSuccess: () => toast.success('Trying the refunds again'), onError: err },
    )
  return (
    <Card className="animate-reveal border-warning/50">
      <CardHeader
        title={working ? 'Making the refunds' : 'Refunds still to do'}
        description={
          working
            ? `The intake is cancelled. ${working} ${working === 1 ? 'booking is' : 'bookings are'} being refunded now.`
            : `The intake is cancelled. ${live.refunds.length} ${live.refunds.length === 1 ? 'booking still needs' : 'bookings still need'} a refund.`
        }
        action={
          live.can_refund && retryable && !working ? (
            <Button size="sm" loading={decide.isPending} onClick={retry}>
              Try again
            </Button>
          ) : null
        }
      />
      <Table>
        <thead>
          <tr>
            <Th>Booking</Th>
            <Th className="text-right">Refund</Th>
            {live.can_refund ? (
              <Th className="w-0">
                <span className="sr-only">Actions</span>
              </Th>
            ) : null}
          </tr>
        </thead>
        <tbody className="stagger">
          {live.refunds.map((r) => (
            <Tr key={r.id}>
              <Td>
                <p className="font-medium">{r.who}</p>
                <p className="text-xs text-muted">
                  {r.why ? (
                    r.why
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden /> Refunding…
                    </span>
                  )}
                </p>
              </Td>
              <Td className="text-right whitespace-nowrap">
                <span className="tabular">{money(r.amount_minor, r.currency, r.exponent)}</span>
              </Td>
              {live.can_refund ? (
                <Td className="text-right">
                  {r.why ? (
                    <Button size="sm" variant="secondary" onClick={() => setByHand(r)}>
                      Refunded by hand
                    </Button>
                  ) : null}
                </Td>
              ) : null}
            </Tr>
          ))}
        </tbody>
      </Table>
      {!live.can_refund ? <p className="px-5 pb-4 text-[13px] text-muted sm:px-6">Someone with refund rights (Finance) can retry these or mark them done.</p> : null}
      {byHand ? <ByHandDialog cohort={cohort} row={byHand} onClose={() => setByHand(null)} /> : null}
    </Card>
  )
}

function ByHandDialog({ cohort, row, onClose }: { cohort: CohortDetail; row: RefundRow; onClose: () => void }) {
  const mark = useRefundedByHand(cohort.id)
  const [note, setNote] = useState('')
  const save = () =>
    mark.mutate(
      { kind: row.kind as 'personal' | 'company', booking_id: row.id, note },
      {
        onSuccess: () => {
          toast.success(`${row.who}: marked as refunded`)
          onClose()
        },
        onError: err,
      },
    )
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Mark as refunded by hand" description={`Refund ${money(row.amount_minor, row.currency, row.exponent)} to ${row.who} in Stripe or by bank transfer first. This only records it and ends the place.`}>
        <Field label="How it was refunded (optional)">
          {(p) => <Textarea {...p} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Refunded in Stripe on 4 December" />}
        </Field>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button variant="secondary">Not now</Button>
          </DialogClose>
          <Button loading={mark.isPending} onClick={save}>
            Mark as refunded
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const CHOICES = [
  { value: 'run', label: 'Run it anyway', body: 'Nothing changes for the learners.' },
  { value: 'move', label: 'Move everyone', body: 'Everyone moves to a later intake of this programme, free of charge.' },
  { value: 'cancel', label: 'Cancel and refund', body: 'The intake won’t run. Everything paid for a place is refunded in full, monthly payments too.' },
] as const
type Choice = (typeof CHOICES)[number]['value']

function DecisionDialog({ cohort, live, onClose }: { cohort: CohortDetail; live: IntakeLive; onClose: () => void }) {
  const decide = useMinimumDecision(cohort.id)
  const choices = CHOICES.filter((c) => c.value !== 'cancel' || live.can_refund)
  const [choice, setChoice] = useState<Choice>('run')
  const [target, setTarget] = useState(live.targets.find((t) => t.fits)?.id ?? '')
  const [reason, setReason] = useState('')
  const checked = choices.findIndex((c) => c.value === choice)
  const save = () =>
    decide.mutate(
      { decision: choice, target_id: choice === 'move' ? target : null, reason },
      {
        onSuccess: (r) => {
          toast.success(choice === 'run' ? 'The intake will run' : choice === 'move' ? `${r.moved} ${r.moved === 1 ? 'learner' : 'learners'} moved` : 'Intake cancelled. The refunds are being made.')
          onClose()
        },
        onError: err,
      },
    )
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`${cohort.name}: below its minimum`} description={`${live.count} of ${live.minimum} learners booked. This can’t be undone.`}>
        <div className="grid gap-4">
          <div role="radiogroup" aria-label="Decision" className="grid gap-1.5">
            {choices.map((c, i) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={choice === c.value}
                tabIndex={radioTabIndex(i, checked)}
                onKeyDown={(e) => radioKeyDown(e, i, choices.length, (j) => setChoice(choices[j].value))}
                onClick={() => setChoice(c.value)}
                className={cn(
                  'rounded-md border px-3 py-2.5 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none',
                  choice === c.value ? 'border-primary bg-primary-soft text-primary-soft-text' : 'border-border hover:bg-surface-2',
                )}
              >
                <span className="block text-sm font-medium">{c.label}</span>
                <span className="block text-[13px] text-muted">{c.body}</span>
              </button>
            ))}
          </div>
          {!live.can_refund ? <p className="text-[13px] text-muted">Cancelling refunds money, so it needs refund rights (Finance).</p> : null}
          {choice === 'move' ? (
            live.targets.length ? (
              <Field label="Move them to">
                {(p) => (
                  <NativeSelect {...p} value={target} onChange={(e) => setTarget(e.target.value)}>
                    {live.targets.map((t) => (
                      <option key={t.id} value={t.id} disabled={!t.fits}>
                        {t.name}, starts {day(t.start_date)}
                        {t.fits ? '' : ` (only ${t.places_left} places)`}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            ) : (
              <p className="text-[13px] text-muted">There’s no later announced intake of this programme. Add and announce one first.</p>
            )
          ) : null}
          {choice === 'cancel' ? <RefundPreview rows={live.refunds} reason={reason} setReason={setReason} /> : null}
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button variant="secondary">Not now</Button>
          </DialogClose>
          <Button variant={choice === 'cancel' ? 'danger' : 'primary'} loading={decide.isPending} disabled={choice === 'move' && !target} onClick={save}>
            {choice === 'run' ? 'Run it' : choice === 'move' ? 'Move everyone' : 'Cancel and refund'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function RefundPreview({ rows, reason, setReason }: { rows: RefundRow[]; reason: string; setReason: (v: string) => void }) {
  const pending = rows.filter((r) => !r.refunded)
  return (
    <>
      <div className="overflow-hidden rounded-md border border-border">
        <Table>
          <thead>
            <tr>
              <Th>Booking</Th>
              <Th className="text-right">Refund</Th>
            </tr>
          </thead>
          <tbody>
            {pending.map((r) => (
              <Tr key={r.id}>
                <Td>
                  <p className="font-medium">{r.who}</p>
                  <p className="text-xs text-muted">{r.kind === 'company' ? 'Company seats' : 'Booked themselves'}</p>
                </Td>
                <Td className="text-right whitespace-nowrap">
                  <span className="tabular">{money(r.amount_minor, r.currency, r.exponent)}</span>
                  {r.automatic ? null : (
                    <Badge tone="warning" className="ml-2">
                      By hand
                    </Badge>
                  )}
                </Td>
              </Tr>
            ))}
            {!pending.length ? (
              <Tr>
                <Td colSpan={2} className="text-muted">
                  Nothing paid to refund.
                </Td>
              </Tr>
            ) : null}
          </tbody>
        </Table>
      </div>
      {pending.some((r) => !r.automatic) ? (
        <p className="flex items-start gap-1.5 text-[13px] text-muted">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> “By hand” means the app can’t refund it: there’s no card payment on record, or the place shares its access with other purchases. Refund it in Stripe, then mark it as refunded here.
        </p>
      ) : null}
      <Field label="Reason (optional)">
        {(p) => <Textarea {...p} rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Too few learners booked" />}
      </Field>
    </>
  )
}
