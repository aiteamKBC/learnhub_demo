import { FileText, Package, Plus, Receipt, Search, Send, ShoppingBag, Trash2, UserPlus } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { ErrorState, PageHeader } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCompanies, useCompany } from '@/features/console/companies'
import { SearchBox, Toolbar, day, toMajor, toMinor } from '@/features/console/money-ui'
import { useCoursePrices, useTiers } from '@/features/console/pricing'
import { ConfirmDialog, DetailSheet, useParam, useTabParam } from '@/features/console/ui'
import { DELIVERY_LABEL, PURCHASE_STATUS, QUOTE_STATUS } from '@/features/corporate/api'
import {
  type CnOffering,
  type CnPurchase,
  type CnSuggestion,
  useCnAllocations,
  useCnCreateOffering,
  useCnCreateQuote,
  useCnOfferings,
  useCnPurchases,
  useCnQuotes,
  useCnCompanyMembers,
  useCnGiveSeat,
  useCnReassignSeat,
  useCnReleaseSeat,
  useCnSuggestions,
  useCnSendQuote,
  useCnUpdateOffering,
  useCnVoidQuote,
} from '@/features/corporate/console'
import { gbp } from '@/features/corporate/format'
import { AgreementSection, InstalmentPlanForm, InventoryTab } from './AgreementPanels'
import { QueryBlock, StatusBadge } from '@/features/corporate/ui'
import { useDebounced } from '@/features/org/ui'
import { useUrlState } from '@/lib/url-state'

const TABS = ['offerings', 'purchases', 'inventory', 'quotes'] as const
type Tab = (typeof TABS)[number]
const SEAT_STATUS: Record<string, string> = { allocated: 'Given', active: 'Learning', released: 'Ended', revoked: 'Taken back' }
const err = (e: unknown) => toast.error((e as Error).message)

// ---------------------------------------------------------------- offerings

function OfferingForm({ open, onOpenChange, offering, preset }: { open: boolean; onOpenChange: (o: boolean) => void; offering: CnOffering | null; preset?: CnSuggestion }) {
  const tiers = useTiers('GBP')
  const [q, setQ] = useState('')
  const courses = useCoursePrices({ q: useDebounced(q), status: 'published' })
  const create = useCnCreateOffering()
  const update = useCnUpdateOffering()
  const [courseId, setCourseId] = useState(preset?.course_id ?? '')
  const [delivery, setDelivery] = useState('recorded')
  const [tierId, setTierId] = useState(offering?.price_tier_id ?? '')
  const [desc, setDesc] = useState(offering?.description ?? '')
  const [quote, setQuote] = useState(offering?.custom_quote_enabled ?? false)
  const [months, setMonths] = useState(offering?.access_months ? String(offering.access_months) : '')
  const monthsNum = months.trim() ? Number(months) : null
  const monthsOk = monthsNum == null || (Number.isInteger(monthsNum) && monthsNum >= 1 && monthsNum <= 120)
  const courseList = courses.data?.pages.flatMap((p) => p.items) ?? []

  const save = (e: FormEvent) => {
    e.preventDefault()
    const done = { onSuccess: () => (toast.success(offering ? 'Package saved' : 'Package created'), onOpenChange(false)), onError: err }
    if (offering) update.mutate({ id: offering.id, price_tier_id: tierId, description: desc, custom_quote_enabled: quote, access_months: monthsNum ?? 0 }, done)
    else create.mutate({ course_id: courseId, delivery_type: delivery, price_tier_id: tierId, is_active: true, custom_quote_enabled: quote, description: desc, access_months: monthsNum }, done)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={offering ? `Edit package: ${offering.course_title}` : 'New company package'}
        description="The price is per seat (recorded) or per person (live), in pounds. Only published courses can be sold; an instructor's course also needs their go-ahead."
      >
        <form onSubmit={save} className="grid gap-4">
          {preset ? (
            <p className="rounded-md bg-surface-2 px-3 py-2 text-sm">
              <span className="font-medium">{preset.course_title}</span>
              <span className="block text-xs text-muted">
                By {preset.instructor}. {preset.suggested_gbp_minor ? `They suggest ${gbp(preset.suggested_gbp_minor)} a seat. ` : ''}They earn {preset.instructor_bps / 100}% of each company payment.
              </span>
            </p>
          ) : null}
          {offering || preset ? null : (
            <>
              <Field label="Search courses" hint="Narrows the list below to published courses that match.">{(p) => <Input {...p} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Course title" />}</Field>
              <Field label="Course">
                {(p) => (
                  <NativeSelect {...p} value={courseId} onChange={(e) => setCourseId(e.target.value)} required>
                    <option value="">Choose a course…</option>
                    {courseList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <Field label="Type">
                {(p) => (
                  <NativeSelect {...p} value={delivery} onChange={(e) => setDelivery(e.target.value)}>
                    <option value="recorded">Recorded course</option>
                    <option value="live">Live training</option>
                  </NativeSelect>
                )}
              </Field>
            </>
          )}
          <Field label="Price">
            {(p) => (
              <NativeSelect {...p} value={tierId} onChange={(e) => setTierId(e.target.value)} required>
                <option value="">Choose a price tier…</option>
                {tiers.data?.filter((t) => t.is_active).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}, {gbp(t.gbp_minor)}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Programme length in months (optional)" hint="Counts from each person's first session. Lessons stay open after it ends." error={monthsOk ? undefined : 'Enter a whole number from 1 to 120.'}>
            {(p) => <Input {...p} inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} placeholder="Not set" />}
          </Field>
          <Field label="Description (optional)">{(p) => <Textarea {...p} value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />}</Field>
          <label className="flex min-h-10 items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
            <span className="min-w-0">
              <span className="block font-medium">Offer custom quotes</span>
              <span className="block text-xs text-muted">Companies can ask for a price for a large order.</span>
            </span>
            <Switch checked={quote} onCheckedChange={setQuote} aria-label="Offer custom quotes" />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" loading={create.isPending || update.isPending} disabled={!tierId || (!offering && !courseId) || !monthsOk}>
              {offering ? 'Save package' : 'Create package'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** M27 (C): instructors who let companies buy their course; staff make the package. */
function Suggestions({ onMake }: { onMake: (s: CnSuggestion) => void }) {
  const q = useCnSuggestions()
  // the card only appears when there is something to act on (nothing while loading or empty)
  if (q.error)
    return (
      <Card className="animate-reveal">
        <ErrorState message={`Couldn't load the instructors' suggestions. ${(q.error as Error).message}`} onRetry={() => void q.refetch()} />
      </Card>
    )
  if (!q.data?.length) return null
  return (
    <Card className="animate-reveal">
      <CardHeader title={`Ready to package (${q.data.length})`} description="Instructors have agreed to let companies buy seats on these courses. Make a package to put one on sale." />
      <div className="mt-3">
        <Table>
          <thead>
            <tr>
              <Th>Course</Th>
              <Th className="hidden text-right sm:table-cell">Learner price</Th>
              <Th className="text-right">Suggested a seat</Th>
              <Th className="hidden text-right md:table-cell">Instructor share</Th>
              <Th className="text-right">
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody className="stagger">
            {q.data.map((s) => (
              <Tr key={s.course_id}>
                <Td className="max-w-[16rem]">
                  <span className="block truncate font-medium">{s.course_title}</span>
                  <span className="block truncate text-xs text-muted">By {s.instructor}</span>
                </Td>
                <Td className="hidden text-right tabular-nums sm:table-cell">{s.list_gbp_minor ? gbp(s.list_gbp_minor) : 'Free'}</Td>
                <Td className="text-right tabular-nums">{s.suggested_gbp_minor ? gbp(s.suggested_gbp_minor) : <span className="text-muted">None</span>}</Td>
                <Td className="hidden text-right tabular-nums md:table-cell">{s.instructor_bps / 100}%</Td>
                <Td className="text-right">
                  <Button size="sm" variant="secondary" onClick={() => onMake(s)}>
                    <Plus /> Make a package
                  </Button>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Card>
  )
}

function Offerings() {
  const q = useCnOfferings()
  const update = useCnUpdateOffering()
  const [form, setForm] = useState<{ o: CnOffering | null; preset?: CnSuggestion } | null>(null)
  return (
    <div className="grid gap-6">
    <Suggestions onMake={(s) => setForm({ o: null, preset: s })} />
    <Card>
      <CardHeader title="Packages on offer" description="Courses companies can buy seats on, and the price per seat." action={<Button size="sm" onClick={() => setForm({ o: null })}><Plus /> New package</Button>} />
      <div className="mt-3">
        <QueryBlock query={q} empty={{ icon: <Package />, title: 'No packages yet', body: 'Create one to let companies buy seats on a course.' }}>
          {(rows) => (
            <Table>
              <thead>
                <tr>
                  <Th>Course</Th>
                  <Th>Type</Th>
                  <Th className="text-right">Price</Th>
                  <Th>On sale</Th>
                  <Th className="text-right">
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody className="stagger">
                {rows.map((o) => (
                  <Tr key={o.id}>
                    <Td className="max-w-[16rem]">
                      <span className="block truncate font-medium">{o.course_title}</span>
                      <span className="block truncate text-xs text-muted">
                        {o.course_owner === 'Learnova' ? 'Learnova' : `By ${o.course_owner}`}
                      </span>
                      {/* why companies can't buy it now, from the server (removed, unpublished, instructor said no) */}
                      {o.on_sale ? null : <span className="block text-xs text-warning">{o.off_sale_reason}</span>}
                    </Td>
                    <Td>
                      <Badge tone={o.delivery_type === 'live' ? 'info' : 'primary'}>{DELIVERY_LABEL[o.delivery_type] ?? o.delivery_type}</Badge>
                    </Td>
                    <Td className="text-right tabular-nums">{gbp(o.gbp_minor)}</Td>
                    <Td>
                      <Switch
                        checked={o.is_active}
                        aria-label={`${o.course_title} on sale`}
                        onCheckedChange={(v) => update.mutate({ id: o.id, is_active: v }, { onSuccess: () => toast.success(v ? 'Now on sale' : 'Taken off sale'), onError: err })}
                      />
                    </Td>
                    <Td className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setForm({ o })} aria-label={`Edit package: ${o.course_title}`}>
                        Edit
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </QueryBlock>
      </div>
      {form ? <OfferingForm key={form.o?.id ?? form.preset?.course_id ?? 'new'} open onOpenChange={(o) => !o && setForm(null)} offering={form.o} preset={form.preset} /> : null}
    </Card>
    </div>
  )
}

// ---------------------------------------------------------------- purchases and seat holders

type Member = { user_id: string; name: string; email: string; has_seat: boolean }

/** Search the company's own people (never the whole platform) and pick one. Who already holds
 * a seat from this package is shown but can't be picked. */
function MemberPicker({ orgId, purchaseId, label, action, busy, disabled, onPick }: { orgId: string; purchaseId: string; label: string; action: string; busy: boolean; disabled?: boolean; onPick: (m: Member) => void }) {
  const [q, setQ] = useState('')
  const members = useCnCompanyMembers(orgId, useDebounced(q).trim(), purchaseId)
  const rows = members.data?.items ?? []
  return (
    <div className="grid gap-2">
      <Field label={label}>{(p) => <Input {...p} icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" autoFocus />}</Field>
      {members.error ? (
        <ErrorState message={(members.error as Error).message} onRetry={() => void members.refetch()} />
      ) : members.isLoading ? (
        <div className="grid gap-1" aria-busy="true" aria-label="Loading people">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : !rows.length ? (
        <p className="rounded-md bg-surface-2 px-3 py-3 text-sm text-muted">{q ? 'Nobody in this company matches.' : 'This company has nobody to give a seat to yet.'}</p>
      ) : (
        <ul className="stagger grid max-h-72 animate-reveal gap-1 overflow-y-auto" aria-label="People in this company">
          {rows.map((m) => (
            <li key={m.user_id}>
              <button
                type="button"
                disabled={busy || disabled || m.has_seat}
                onClick={() => onPick(m)}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{m.name}</span>
                  <span className="block truncate text-xs text-muted">{m.email}</span>
                </span>
                {m.has_seat ? <Badge tone="neutral">Has a seat</Badge> : <span className="shrink-0 text-[13px] font-medium text-primary">{action}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Give a free seat from this package to someone in the company. */
function GiveSeat({ p, onDone }: { p: CnPurchase; onDone: () => void }) {
  const give = useCnGiveSeat()
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-surface-2/40 p-4">
      <MemberPicker
        orgId={p.org_id}
        purchaseId={p.id}
        label="Give a seat to"
        action="Give seat"
        busy={give.isPending}
        onPick={(m) => give.mutate({ seat_purchase_id: p.id, user_id: m.user_id }, { onSuccess: () => (toast.success(`Seat given to ${m.name}`), onDone()), onError: err })}
      />
      <div className="flex justify-end">
        <Button variant="secondary" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/** Move a seat to someone else in the same company; the reason goes in the audit log. */
function Reassign({ id, p, onDone }: { id: string; p: CnPurchase; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const reassign = useCnReassignSeat()
  const short = reason.trim().length < 3
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-surface-2/40 p-4">
      <Field label="Why is the seat moving?" hint="Kept in the audit log. At least 3 characters.">
        {(f) => <Input {...f} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Left the company" />}
      </Field>
      <MemberPicker
        orgId={p.org_id}
        purchaseId={p.id}
        label="Move the seat to"
        action="Move here"
        busy={reassign.isPending}
        disabled={short}
        onPick={(m) => reassign.mutate({ id, new_user_id: m.user_id, reason: reason.trim() }, { onSuccess: () => (toast.success(`Seat moved to ${m.name}`), onDone()), onError: err })}
      />
      <div className="flex justify-end">
        <Button variant="secondary" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function PurchaseDetail({ p, onClose }: { p: CnPurchase; onClose: () => void }) {
  const q = useCnAllocations(p.id)
  const release = useCnReleaseSeat()
  const [ending, setEnding] = useState<string | null>(null)
  const [moving, setMoving] = useState<string | null>(null)
  const [giving, setGiving] = useState(false)
  const canGive = p.status === 'paid' && p.available > 0
  return (
    <DetailSheet open onOpenChange={(o) => !o && onClose()} title={p.course_title} description={`Bought by ${p.org_name} on ${day(p.paid_at ?? p.created_at)}`}>
      <div className="grid gap-5">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-border p-3">
            <dt className="text-xs text-muted">Status</dt>
            <dd className="mt-1">
              <StatusBadge map={PURCHASE_STATUS} status={p.status} />
            </dd>
          </div>
          {(
            [
              ['Seats bought', p.quantity],
              ['Given', p.allocated],
              ['Free', p.available],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="rounded-lg border border-border p-3">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 text-base font-semibold tabular">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted">
          {gbp(p.total_minor)} in total. Bought by {p.buyer_email}.
        </p>
        <section className="grid gap-3 border-t border-border pt-5" aria-labelledby="seat-holders">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 id="seat-holders" className="text-base font-semibold">
              Seat holders
            </h3>
            {canGive && !giving ? (
              <Button size="sm" onClick={() => (setGiving(true), setMoving(null))}>
                <UserPlus /> Give a seat
              </Button>
            ) : null}
          </div>
          {giving ? <GiveSeat p={p} onDone={() => setGiving(false)} /> : null}
          <QueryBlock query={q} rows={3} empty={{ icon: <ShoppingBag />, title: 'No seats given yet', body: canGive ? 'Give a seat to someone in the company, or leave it for the company to give.' : undefined }}>
            {(rows) => (
              <ul className="stagger grid gap-2">
                {rows.map((a) => {
                  const live = ['allocated', 'active'].includes(a.status)
                  return (
                    <li key={a.id} className="grid gap-3 rounded-lg border border-border p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{a.user_name}</span>
                          <span className="block truncate text-xs text-muted">{a.user_email}</span>
                        </span>
                        <span className="flex flex-wrap items-center gap-1">
                          <Badge tone={a.status === 'active' ? 'success' : 'neutral'}>{SEAT_STATUS[a.status] ?? a.status}</Badge>
                          {live ? (
                            <>
                              <Button variant="ghost" size="sm" aria-expanded={moving === a.id} aria-label={`Move the seat of ${a.user_name}`} onClick={() => (setMoving(moving === a.id ? null : a.id), setGiving(false))}>
                                Move seat
                              </Button>
                              <Button variant="ghost" size="sm" aria-label={`End the seat of ${a.user_name}`} onClick={() => setEnding(a.id)}>
                                End seat
                              </Button>
                            </>
                          ) : null}
                        </span>
                      </div>
                      {moving === a.id ? <Reassign id={a.id} p={p} onDone={() => setMoving(null)} /> : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </QueryBlock>
        </section>
        <div className="border-t border-border pt-5">
          <AgreementSection p={p} />
        </div>
      </div>
      <ConfirmDialog
        open={!!ending}
        onOpenChange={(o) => !o && setEnding(null)}
        title="End this seat?"
        body="The person loses access to the course. Their progress is kept."
        confirmLabel="End seat"
        reason="required"
        loading={release.isPending}
        onConfirm={(reason) => release.mutate({ id: ending!, reason }, { onSuccess: () => (toast.success('Seat ended'), setEnding(null)), onError: err })}
      />
    </DetailSheet>
  )
}

function Purchases() {
  const [status, setStatus] = useUrlState('status')
  const q = useCnPurchases(status)
  const [openId, setOpenId] = useParam('purchase')
  const open = q.data?.find((p) => p.id === openId)
  const [planning, setPlanning] = useState(false)
  return (
    <Card>
      <CardHeader
        title="Seat purchases"
        description="Every company purchase, recorded and live. Open one to give, move or end seats."
        action={
          <Button size="sm" onClick={() => setPlanning(true)}>
            <Plus /> New instalment plan
          </Button>
        }
      />
      <Toolbar>
        <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-48">
          <option value="">All statuses</option>
          {Object.entries(PURCHASE_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </NativeSelect>
      </Toolbar>
      <QueryBlock query={q} empty={{ icon: <Receipt />, title: status ? 'No purchases with this status' : 'No purchases yet', body: status ? 'Choose another status, or all statuses.' : 'When a company buys seats, the purchase shows here.' }}>
        {(rows) => (
          <Table>
            <thead>
              <tr>
                <Th>Company</Th>
                <Th className="hidden md:table-cell">Course</Th>
                <Th className="text-right">Seats given</Th>
                <Th className="text-right">Total</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody className="stagger">
              {rows.map((p) => (
                <Tr key={p.id} className="cursor-pointer" onClick={() => setOpenId(p.id)}>
                  <Td>
                    <button type="button" className="block max-w-[12rem] truncate rounded-sm text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none" onClick={() => setOpenId(p.id)}>
                      {p.org_name}
                    </button>
                  </Td>
                  <Td className="hidden max-w-[16rem] truncate md:table-cell">{p.course_title}</Td>
                  <Td className="text-right tabular-nums">
                    {p.allocated} <span className="text-muted">of {p.quantity}</span>
                  </Td>
                  <Td className="text-right tabular-nums">{gbp(p.total_minor)}</Td>
                  <Td>
                    <StatusBadge map={PURCHASE_STATUS} status={p.status} />
                    {p.payment_plan === 'instalments' ? <span className="block text-xs text-muted">Instalments</span> : null}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </QueryBlock>
      {open ? <PurchaseDetail p={open} onClose={() => setOpenId('')} /> : null}
      {planning ? <InstalmentPlanForm onClose={() => setPlanning(false)} /> : null}
    </Card>
  )
}

// ---------------------------------------------------------------- quotes

function QuoteForm({ onClose }: { onClose: () => void }) {
  const [cq, setCq] = useState('')
  const companies = useCompanies({ q: useDebounced(cq) })
  const [orgId, setOrgId] = useState('')
  const company = useCompany(orgId || undefined)
  const offerings = useCnOfferings()
  const create = useCnCreateQuote()
  const [buyerId, setBuyerId] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState([{ offering_id: '', quantity: 10, price: '' }])
  const parsed = items.map((i) => ({ offering_id: i.offering_id, quantity: i.quantity, unit_price_minor: toMinor(i.price) }))
  const valid = !!orgId && !!buyerId && !!validUntil && parsed.every((i) => i.offering_id && i.quantity >= 1 && i.unit_price_minor != null && i.unit_price_minor > 0)
  const total = parsed.reduce((s, i) => s + (i.unit_price_minor ?? 0) * i.quantity, 0)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    create.mutate(
      { org_id: orgId, buyer_id: buyerId, currency: 'GBP', valid_until: new Date(validUntil).toISOString(), notes, items: parsed.map((i) => ({ ...i, unit_price_minor: i.unit_price_minor! })) },
      { onSuccess: () => (toast.success('Quote saved as a draft'), onClose()), onError: err },
    )
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="New quote" description="Saved as a draft. Sending it emails a Stripe invoice to the company." size="lg">
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Find a company">{(p) => <Input {...p} value={cq} onChange={(e) => setCq(e.target.value)} />}</Field>
            <Field label="Company">
              {(p) => (
                <NativeSelect {...p} value={orgId} onChange={(e) => (setOrgId(e.target.value), setBuyerId(''))} required>
                  <option value="">Choose…</option>
                  {companies.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          </div>
          <Field label="Send to (company admin)">
            {(p) => (
              <NativeSelect {...p} value={buyerId} onChange={(e) => setBuyerId(e.target.value)} required disabled={!company.data}>
                <option value="">Choose…</option>
                {company.data?.admins.map((a) => (
                  <option key={a.user_id} value={a.user_id}>
                    {a.name || a.email} ({a.email})
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Items</legend>
            {items.map((it, n) => (
              <div key={n} className="grid gap-2 sm:grid-cols-[1fr_6rem_7rem_auto]">
                <NativeSelect aria-label={`Item ${n + 1} package`} value={it.offering_id} onChange={(e) => setItems(items.map((x, i) => (i === n ? { ...x, offering_id: e.target.value } : x)))}>
                  <option value="">Package…</option>
                  {offerings.data?.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.course_title} ({DELIVERY_LABEL[o.delivery_type]})
                    </option>
                  ))}
                </NativeSelect>
                <Input aria-label={`Item ${n + 1} quantity`} type="number" min={1} value={it.quantity} onChange={(e) => setItems(items.map((x, i) => (i === n ? { ...x, quantity: parseInt(e.target.value, 10) || 0 } : x)))} />
                <Input aria-label={`Item ${n + 1} price per seat in pounds`} inputMode="decimal" placeholder="£ each" value={it.price} onChange={(e) => setItems(items.map((x, i) => (i === n ? { ...x, price: e.target.value } : x)))} />
                <Button type="button" variant="danger" size="icon" aria-label={`Remove item ${n + 1}`} disabled={items.length === 1} onClick={() => setItems(items.filter((_, i) => i !== n))}>
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button type="button" variant="secondary" size="sm" className="justify-self-start" onClick={() => setItems([...items, { offering_id: '', quantity: 10, price: '' }])}>
              <Plus /> Add item
            </Button>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Valid until">{(p) => <Input {...p} type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} required />}</Field>
            <p className="self-end text-sm sm:pb-2.5">
              Total <strong className="tabular-nums">£{toMajor(total)}</strong>
            </p>
          </div>
          <Field label="Note to the company (optional)">{(p) => <Textarea {...p} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />}</Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending} disabled={!valid}>
              Save draft
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Quotes() {
  const [status, setStatus] = useUrlState('quotes_status')
  const q = useCnQuotes(status)
  const send = useCnSendQuote()
  const voidQ = useCnVoidQuote()
  const [creating, setCreating] = useState(false)
  const [voiding, setVoiding] = useState<string | null>(null)
  const [search, setSearch] = useUrlState('quotes_q')
  return (
    <Card>
      <CardHeader title="Quotes" description="Custom prices for one company, sent as a Stripe invoice they can pay online." action={<Button size="sm" onClick={() => setCreating(true)}><Plus /> New quote</Button>} />
      <Toolbar>
        <SearchBox value={search} onChange={setSearch} label="Search quotes" placeholder="Company or email" />
        <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          {Object.entries(QUOTE_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </NativeSelect>
      </Toolbar>
      <QueryBlock query={q} empty={{ icon: <FileText />, title: 'No quotes yet', body: 'Write one when a company asks for a price for a large order.' }}>
        {(all) => {
          const s = search.trim().toLowerCase()
          const rows = s ? all.filter((x) => `${x.org_name} ${x.buyer_email}`.toLowerCase().includes(s)) : all
          return (
            <ul className="stagger divide-y divide-border">
              {rows.map((x) => (
                <li key={x.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-baseline gap-x-3 font-medium break-words">
                      {x.org_name} <span className="tabular-nums">{gbp(x.total_minor)}</span>
                    </p>
                    <p className="text-xs break-words text-muted">
                      {x.items.length} {x.items.length === 1 ? 'item' : 'items'} for {x.buyer_email}. Valid until {day(x.valid_until)}.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {x.status === 'draft' ? <Badge>Draft</Badge> : <StatusBadge map={QUOTE_STATUS} status={x.status} />}
                    {x.status === 'draft' ? (
                      <Button size="sm" loading={send.isPending && send.variables === x.id} onClick={() => send.mutate(x.id, { onSuccess: () => toast.success('Quote sent'), onError: err })}>
                        <Send /> Send quote
                      </Button>
                    ) : null}
                    {['draft', 'sent'].includes(x.status) ? (
                      <Button size="sm" variant="ghost" onClick={() => setVoiding(x.id)}>
                        Withdraw quote
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )
        }}
      </QueryBlock>
      {creating ? <QuoteForm onClose={() => setCreating(false)} /> : null}
      <ConfirmDialog
        open={!!voiding}
        onOpenChange={(o) => !o && setVoiding(null)}
        title="Withdraw this quote?"
        body="A sent invoice is cancelled in Stripe and can no longer be paid."
        confirmLabel="Withdraw quote"
        loading={voidQ.isPending}
        onConfirm={() => voidQ.mutate(voiding!, { onSuccess: () => (toast.success('Quote withdrawn'), setVoiding(null)), onError: err })}
      />
    </Card>
  )
}

export function ConsoleCorporatePackagesPage() {
  const [tab, setTab] = useTabParam(TABS, 'offerings')
  return (
    <>
      <PageHeader title="Company packages" description="What companies can buy, what they have bought, who holds each seat, and custom quotes." />
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList aria-label="Company package sections">
          <TabsTrigger value="offerings">Packages</TabsTrigger>
          <TabsTrigger value="purchases">Purchases and seats</TabsTrigger>
          <TabsTrigger value="inventory">Seat inventory</TabsTrigger>
          <TabsTrigger value="quotes">Quotes</TabsTrigger>
        </TabsList>
        <TabsContent value="offerings">
          <Offerings />
        </TabsContent>
        <TabsContent value="purchases">
          <Purchases />
        </TabsContent>
        <TabsContent value="inventory">
          <InventoryTab />
        </TabsContent>
        <TabsContent value="quotes">
          <Quotes />
        </TabsContent>
      </Tabs>
    </>
  )
}
