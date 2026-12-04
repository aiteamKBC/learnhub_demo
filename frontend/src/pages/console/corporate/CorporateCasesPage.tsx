import { Building2, CalendarClock, PoundSterling, ShieldAlert, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCompanies } from '@/features/console/companies'
import { useStudents } from '@/features/console/people'
import { Toolbar, day, toMinor } from '@/features/console/money-ui'
import { ConfirmDialog, useTabParam } from '@/features/console/ui'
import { CANCEL_STATUS, CANCEL_TYPE } from '@/features/corporate/api'
import {
  type CnCancellation,
  type CnDepartureResult,
  POLICY_LABEL,
  useCnRecordDeparture,
  useCnCancellations,
  useCnCourseCohorts,
  useCnPostpone,
  useCnPolicies,
  useCnRefund,
  useCnReviewCancellation,
  useCnSetPolicy,
} from '@/features/corporate/console'
import { fullDate } from '@/features/corporate/format'
import { money } from '@/lib/format'
import { QueryBlock, StatusBadge } from '@/features/corporate/ui'
import { useDebounced } from '@/features/org/ui'
import { Link } from '@/lib/router'
import { useUrlState } from '@/lib/url-state'

const TABS = ['requests', 'departures'] as const
type Tab = (typeof TABS)[number]
const err = (e: unknown) => toast.error((e as Error).message)

/** Refund amounts are decided case by case (policy gate G04): staff type the amount;
 * nothing here calculates one. Card payments are refunded through Stripe from here; quotes and
 * instalment plans are paid by invoice, so staff refund those in Stripe and record it here
 * (M27: either way the instructors' share comes back). */
function Refund({ c, onClose }: { c: CnCancellation; onClose: () => void }) {
  const refund = useCnRefund()
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const currency = c.purchase_currency ?? 'GBP'
  const exponent = c.purchase_exponent ?? 2
  const manual = c.paid_by_invoice
  const minor = toMinor(amount, exponent)
  const tooMuch = minor != null && c.purchase_total_minor != null && minor > c.purchase_total_minor
  const ok = minor != null && minor > 0 && !tooMuch
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        size="sm"
        title={`Refund ${c.org_name}`}
        description={
          manual
            ? 'This was paid by invoice. Refund it in Stripe first, then record the amount here.'
            : 'Enter the amount you agreed. Stripe sends it back to the card that paid.'
        }
      >
        <div className="grid gap-4">
          <p className="flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> <span className="min-w-0">There is no automatic formula. Check legal minimums (for example cooling-off rights) before you refund.</span>
          </p>
          <Field
            label={`Amount in ${currency}`}
            hint={c.purchase_total_minor != null ? `They paid ${money(c.purchase_total_minor, currency, exponent)}.` : undefined}
            error={tooMuch ? 'That is more than they paid.' : undefined}
          >
            {(p) => <Input {...p} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />}
          </Field>
          {manual ? (
            <Field label="Stripe refund ID (optional)" hint="For example re_3Pq… so the two records can be matched.">
              {(p) => <Input {...p} value={reference} maxLength={255} onChange={(e) => setReference(e.target.value)} />}
            </Field>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              variant="danger"
              disabled={!ok}
              loading={refund.isPending}
              onClick={() =>
                refund.mutate(
                  { id: c.id, amount_minor: minor!, currency, manual, reference: reference.trim() },
                  {
                    onSuccess: () => (toast.success(manual ? 'Refund recorded' : 'Refund sent'), onClose()),
                    onError: err,
                  },
                )
              }
            >
              {manual ? 'Record refund' : 'Refund'} {ok ? money(minor!, currency, exponent) : ''}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** A postponement moves paid live places with nobody named yet to another date of the same
 * course. Nothing is refunded: the company's purchase now covers the new date. */
function Postpone({ c, onClose }: { c: CnCancellation; onClose: () => void }) {
  const b = c.booking!
  const cohorts = useCnCourseCohorts(b.course_id)
  const postpone = useCnPostpone()
  const options = (cohorts.data ?? []).filter((x) => x.id !== b.cohort_id && ['forming', 'confirmed'].includes(x.status))
  const [target, setTarget] = useState('')
  const [seats, setSeats] = useState(String(Math.max(1, b.unused_seats)))
  const [note, setNote] = useState('')
  const chosen = options.find((o) => o.id === target)
  const room = chosen ? Math.max(0, chosen.max_learners - chosen.current_seats) : null
  const n = Number(seats)
  const tooMany = n > b.unused_seats
  const noRoom = room != null && n > room
  const ok = !!chosen && Number.isInteger(n) && n >= 1 && !tooMany && !noRoom
  const label = (x: { title: string; intake: string; scheduled_start?: string | null }) => [x.title || x.intake || 'Untitled date', x.scheduled_start ? `starts ${day(x.scheduled_start)}` : 'no start date yet'].join(', ')
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md" title="Move places to another date" description={`${c.org_name}, ${b.course_title}`}>
        <div className="grid gap-5">
          <div className="grid gap-1 rounded-lg border border-border bg-surface-2/50 p-4 text-sm">
            <p className="text-xs text-muted">Booked now</p>
            <p className="font-medium">{label({ title: b.cohort_title, intake: '', scheduled_start: b.starts })}</p>
            <p className="text-muted">
              {b.unused_seats} of {b.approved_seats} {b.approved_seats === 1 ? 'place has' : 'places have'} nobody named yet. Only those can move.
            </p>
          </div>
          {c.reason ? (
            <blockquote className="border-l-2 border-border pl-3 text-sm text-muted">
              <span className="sr-only">Their reason: </span>“{c.reason}”
            </blockquote>
          ) : null}
          {b.unused_seats === 0 ? (
            <p className="flex items-start gap-2 rounded-lg bg-warning-soft p-3 text-sm text-warning">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0">Every place on this booking has someone named, so none can move. Ask the company to remove a name first, or decline the request.</span>
            </p>
          ) : cohorts.error ? (
            <ErrorState message={(cohorts.error as Error).message} onRetry={() => void cohorts.refetch()} />
          ) : cohorts.isLoading ? (
            <Skeleton className="h-10" />
          ) : !options.length ? (
            <p className="rounded-lg bg-surface-2 p-3 text-sm text-muted">
              No other date for this course is taking places.{' '}
              <Link to="/curriculum/live-training" className="font-medium text-primary hover:underline">
                Add a date in Live training
              </Link>
              , then come back.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
              <Field label="Move to" hint={chosen ? `${room} ${room === 1 ? 'place' : 'places'} free on that date.` : undefined}>
                {(f) => (
                  <NativeSelect {...f} value={target} onChange={(e) => setTarget(e.target.value)}>
                    <option value="">Choose a date</option>
                    {options.map((o) => {
                      const free = Math.max(0, o.max_learners - o.current_seats)
                      return (
                        <option key={o.id} value={o.id} disabled={free === 0}>
                          {label(o)} ({free ? `${free} free` : 'full'})
                        </option>
                      )
                    })}
                  </NativeSelect>
                )}
              </Field>
              <Field label="Places" error={tooMany ? `Only ${b.unused_seats} can move.` : noRoom ? `Only ${room} free.` : undefined}>
                {(f) => <Input {...f} type="number" inputMode="numeric" min={1} max={b.unused_seats} value={seats} onChange={(e) => setSeats(e.target.value)} />}
              </Field>
            </div>
          )}
          <Field label="Note (optional)" hint="Kept with the request.">
            {(f) => <Textarea {...f} rows={2} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Agreed with Sam by phone" />}
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button
              disabled={!ok}
              loading={postpone.isPending}
              onClick={() =>
                postpone.mutate(
                  { id: c.id, target_cohort_id: target, seats: n, admin_notes: note.trim() },
                  { onSuccess: () => (toast.success(`${n} ${n === 1 ? 'place' : 'places'} moved to ${chosen!.title || chosen!.intake || 'the new date'}`), onClose()), onError: err },
                )
              }
            >
              <CalendarClock /> {ok ? `Move ${n} ${n === 1 ? 'place' : 'places'}` : 'Move places'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Requests() {
  const [status, setStatus] = useUrlState('status')
  const q = useCnCancellations(status)
  const review = useCnReviewCancellation()
  const [deciding, setDeciding] = useState<{
    c: CnCancellation
    approve: boolean
  } | null>(null)
  const [refunding, setRefunding] = useState<CnCancellation | null>(null)
  const [moving, setMoving] = useState<CnCancellation | null>(null)
  return (
    <Card>
      <CardHeader title="Refund and change requests" description="Sent by company admins. Approve or decline each one, then refund or move places where needed." />
      <Toolbar>
        <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-48">
          <option value="">All statuses</option>
          {Object.entries(CANCEL_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </NativeSelect>
      </Toolbar>
      <QueryBlock query={q} empty={{ icon: <Undo2 />, title: status ? 'No requests with this status' : 'No requests yet', body: status ? 'Choose another status, or all statuses.' : 'When a company admin asks for a refund or a change, it shows here.' }}>
        {(rows) => (
          <ul className="stagger divide-y divide-border">
            {rows.map((c) => (
              <li key={c.id} className="grid gap-2 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-medium break-words">{c.org_name}</span>
                    <Badge tone="outline">{CANCEL_TYPE[c.type] ?? c.type}</Badge>
                  </span>
                  <StatusBadge map={CANCEL_STATUS} status={c.status} />
                </div>
                {c.reason ? (
                  <blockquote className="border-l-2 border-border pl-3 text-sm break-words">
                    <span className="sr-only">Their reason: </span>
                    {c.reason}
                  </blockquote>
                ) : null}
                {c.booking ? (
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                    <CalendarClock className="size-4 shrink-0" aria-hidden />
                    <span className="min-w-0 break-words">
                      {c.booking.course_title}, {c.booking.cohort_title}
                      {c.booking.starts ? ` (starts ${day(c.booking.starts)})` : ''}: {c.booking.unused_seats} of {c.booking.approved_seats} places free to move
                    </span>
                  </p>
                ) : null}
                <p className="text-xs break-words text-muted">
                  From {c.requester_email} on {day(c.created_at)}.
                  {c.refund_amount_minor != null ? ` Refunded ${money(c.refund_amount_minor, c.refund_currency || 'GBP', c.purchase_exponent ?? 2)}.` : ''}
                </p>
                {c.admin_notes ? <p className="text-xs break-words text-muted">Our note: {c.admin_notes}</p> : null}
                <div className="flex flex-wrap gap-2">
                  {['submitted', 'under_review'].includes(c.status) ? (
                    <>
                      {c.type === 'postponement' && c.booking ? (
                        // approving alone never moves a booking: staff choose the new date here
                        <Button size="sm" variant="soft" onClick={() => setMoving(c)}>
                          <CalendarClock /> Move places
                        </Button>
                      ) : (
                        <Button size="sm" variant="soft" onClick={() => setDeciding({ c, approve: true })}>
                          Approve request
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setDeciding({ c, approve: false })}>
                        Decline request
                      </Button>
                    </>
                  ) : null}
                  {c.status === 'approved' && c.type === 'recorded_refund' ? (
                    <Button size="sm" onClick={() => setRefunding(c)}>
                      <PoundSterling /> Send refund
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryBlock>
      <ConfirmDialog
        open={!!deciding}
        onOpenChange={(o) => !o && setDeciding(null)}
        title={deciding?.approve ? 'Approve this request?' : 'Decline this request?'}
        body={deciding?.approve ? (deciding.c.type === 'recorded_refund' ? 'You send the refund as the next step.' : undefined) : 'The company admin sees that it was declined.'}
        confirmLabel={deciding?.approve ? 'Approve request' : 'Decline request'}
        tone={deciding?.approve ? 'primary' : 'danger'}
        reason="optional"
        reasonLabel="Note to keep with the request"
        loading={review.isPending}
        onConfirm={(note) =>
          review.mutate(
            {
              id: deciding!.c.id,
              approve: deciding!.approve,
              admin_notes: note,
            },
            {
              onSuccess: () => (toast.success(deciding!.approve ? 'Request approved' : 'Request declined'), setDeciding(null)),
              onError: err,
            },
          )
        }
      />
      {refunding ? <Refund c={refunding} onClose={() => setRefunding(null)} /> : null}
      {moving ? <Postpone c={moving} onClose={() => setMoving(null)} /> : null}
    </Card>
  )
}

function DepartureResult({ r }: { r: CnDepartureResult }) {
  return (
    <div className="animate-reveal grid gap-2 rounded-lg border border-border p-3 text-sm" role="status">
      <p className="font-medium">Departure recorded. Left on {day(r.left_at)}.</p>
      {r.courses.length ? (
        <ul className="stagger grid gap-1">
          {r.courses.map((c, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-2">
              <span className="min-w-0">{c.course_title}</span>
              <span className="text-muted tabular-nums">{c.access_expires_at ? `Access until ${fullDate(c.access_expires_at)}` : 'No end date'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">No company-paid courses.</p>
      )}
    </div>
  )
}

/** Staff record a leaver. The person must already be removed from the company. */
function RecordDeparture() {
  const record = useCnRecordDeparture()
  const [cq, setCq] = useState('')
  const orgs = useCompanies({ q: useDebounced(cq) })
  const [orgId, setOrgId] = useState('')
  const [pq, setPq] = useState('')
  const people = useStudents({ q: useDebounced(pq) })
  const [userId, setUserId] = useState('')
  const [confirming, setConfirming] = useState(false)
  const rows = people.data?.pages.flatMap((p) => p.items) ?? []
  const person = rows.find((u) => u.id === userId)
  const company = orgs.data?.find((o) => o.id === orgId)
  return (
    <Card className="self-start">
      <CardHeader level={2} title="Record a departure" description="Removes the person from the company, ends company-paid access and frees their recorded-course seats for someone else. Their learning history is kept." />
      <div className="grid gap-4 p-5">
        <Field label="Search companies">{(p) => <Input {...p} value={cq} onChange={(e) => setCq(e.target.value)} />}</Field>
        <Field label="Company">
          {(p) => (
            <NativeSelect {...p} value={orgId} onChange={(e) => setOrgId(e.target.value)}>
              <option value="">Choose…</option>
              {orgs.data?.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Search people by name or email">{(p) => <Input {...p} value={pq} onChange={(e) => setPq(e.target.value)} />}</Field>
        <Field label="Person">
          {(p) => (
            <NativeSelect {...p} value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">Choose…</option>
              {rows.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Button variant="danger" className="justify-self-start" disabled={!orgId || !userId} loading={record.isPending} onClick={() => setConfirming(true)}>
          Record departure
        </Button>
        {record.data ? <DepartureResult r={record.data} /> : null}
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={`Record that ${person?.name ?? 'this person'} has left ${company?.name ?? 'the company'}?`}
          body="They are removed from the company and lose company-paid access. Their recorded-course seats become free to give to someone else."
          confirmLabel="Record departure"
          loading={record.isPending}
          onConfirm={() =>
            record.mutate(
              { orgId, userId },
              {
                onSuccess: () => (toast.success('Departure recorded'), setConfirming(false)),
                onError: err,
              },
            )
          }
        />
      </div>
    </Card>
  )
}

function Departures() {
  return <div className="max-w-xl"><RecordDeparture /></div>

  const q = useCnPolicies()
  const set = useCnSetPolicy()
  const [cq, setCq] = useState('')
  const orgs = useCompanies({ q: useDebounced(cq) })
  const [orgId, setOrgId] = useState('')
  const [action, setAction] = useState('admin_decides')
  const [notes, setNotes] = useState('')
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <div className="grid gap-6 self-start">
        <RecordDeparture />
        <Card>
          <CardHeader level={2} title="Set a policy" description="For your records only. Paid courses always run until their end date, even after someone leaves. Progress and certificates are always kept." />
          <div className="grid gap-4 p-5">
            <Field label="Find company">{(p) => <Input {...p} value={cq} onChange={(e) => setCq(e.target.value)} />}</Field>
            <Field label="Company">
              {(p) => (
                <NativeSelect {...p} value={orgId} onChange={(e) => setOrgId(e.target.value)}>
                  <option value="">Choose…</option>
                  {orgs.data?.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label="When someone leaves">
              {(p) => (
                <NativeSelect {...p} value={action} onChange={(e) => setAction(e.target.value)}>
                  {Object.entries(POLICY_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field label="Notes (optional)">{(p) => <Textarea {...p} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />}</Field>
            <Button
              disabled={!orgId}
              loading={set.isPending}
              onClick={() =>
                set.mutate(
                  { orgId, action, notes },
                  {
                    onSuccess: () => toast.success('Policy saved'),
                    onError: err,
                  },
                )
              }
            >
              Save policy
            </Button>
          </div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Company policies" description="Companies without one: we decide each case." />
        <div className="mt-3">
          <QueryBlock query={q} empty={{ icon: <Building2 />, title: 'No policies set' }}>
            {(rows) => (
              <Table>
                <thead>
                  <tr>
                    <Th>Company</Th>
                    <Th>Policy</Th>
                    <Th className="hidden sm:table-cell">Updated</Th>
                  </tr>
                </thead>
                <tbody className="stagger">
                  {rows.map((r) => (
                    <Tr key={r.id}>
                      <Td className="font-medium">{r.org_name}</Td>
                      <Td>{POLICY_LABEL[r.action] ?? r.action}</Td>
                      <Td className="hidden text-muted sm:table-cell">{day(r.updated_at)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </QueryBlock>
        </div>
      </Card>
    </div>
  )
}

export function ConsoleCorporateCasesPage() {
  const [tab, setTab] = useTabParam(TABS, 'requests')
  return (
    <>
      <PageHeader title="Refunds and departures" description="Company refund requests, and what happens when an employee leaves." />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList aria-label="Sections">
          <TabsTrigger value="requests">Requests</TabsTrigger>
          <TabsTrigger value="departures">Departures</TabsTrigger>
        </TabsList>
        <TabsContent value="requests">
          <Requests />
        </TabsContent>
        <TabsContent value="departures">
          <Departures />
        </TabsContent>
      </Tabs>
    </>
  )
}
