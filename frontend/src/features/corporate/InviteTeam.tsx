/** "Invite your team" (M24, W6): paste emails or upload a CSV, choose what each person gets
 * (a program or module seat, or just joining the workspace, which is free), and send. Seats
 * left update as you choose; when an item runs out, "Add seats" tops it up at today's price
 * (W4, W14). The server checks every row before anything is sent. */
import { CheckCircle2, Coins, FileUp, Plus, Send, Trash2, Users } from 'lucide-react'
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog'
import { Field, Input, NativeSelect, Textarea } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/cn'
import { money } from '@/lib/format'
import { currentOrgId } from '@/lib/workspace'

import { type InviteResult, type SeatLine, useInviteTeam, useSeatCatalogue, useSeatOrders, useTopUp } from './programSeats'

type Row = { email: string; lineId: string }

const RESULT: Record<string, string> = { invited: 'invited', seat_given: 'already in your team: seat given', already_member: 'already in your team' }

export const lineLabel = (l: SeatLine) =>
  `${l.program_title}${l.module_title ? `: ${l.module_title}` : ''} (${l.mode === 'live' ? `live${l.cohort_name ? `, ${l.cohort_name}` : ''}` : 'recorded'})`

/** Emails from pasted text or a CSV: the first thing in each line that looks like an address. */
export function emailsFrom(text: string) {
  const found = text
    .split(/\r?\n/)
    .flatMap((line) => line.split(/[,;\t ]+/))
    .map((s) => s.trim().replace(/^"|"$/g, '').toLowerCase())
    .filter((s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s))
  return Array.from(new Set(found))
}

const rowsKey = () => `invite-team-rows:${currentOrgId() ?? ''}`
function readRows(): Row[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(rowsKey()) ?? '[]')
    return Array.isArray(saved) ? saved.filter((r) => typeof r?.email === 'string' && typeof r?.lineId === 'string') : []
  } catch {
    return []
  }
}
function saveRows(rows: Row[]) {
  try {
    if (rows.length) sessionStorage.setItem(rowsKey(), JSON.stringify(rows))
    else sessionStorage.removeItem(rowsKey())
  } catch {
    // private window or storage blocked: the list just isn't kept
  }
}

/** Out of seats: buy more of the same item. The minimum doesn't apply to a top-up (W2). */
export function TopUpDialog({ line, wanted, exponent, onClose, back = 'seats' }: { line: SeatLine; wanted: number; exponent: number; onClose: () => void; back?: 'seats' | 'setup' }) {
  const catalogue = useSeatCatalogue()
  const topUp = useTopUp()
  const [seats, setSeats] = useState(String(Math.max(1, wanted)))
  const n = Number(seats)
  // today's price (W14): the catalogue, not the price this line was bought at
  const offer = catalogue.data?.programs.flatMap((p) => p.offers).find((o) => o.id === line.offer_id)
  const unit = offer?.unit_minor ?? line.unit_minor
  const currency = catalogue.data?.currency
  const valid = Number.isInteger(n) && n >= 1 && n <= 500
  const pay = async () => {
    try {
      const { checkout_url } = await topUp.mutateAsync({ lineId: line.id, seats: n, back })
      window.location.assign(checkout_url)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title="You're out of seats" description={lineLabel(line)}>
        <div className="grid gap-4">
          <Field label="Seats to add" hint="You pay once, by card. The seats are yours to give straight away.">
            {(p) => <Input {...p} type="number" inputMode="numeric" min={1} max={500} value={seats} onChange={(e) => setSeats(e.target.value)} />}
          </Field>
          {catalogue.isLoading ? (
            <Skeleton className="h-12 rounded-lg" />
          ) : (
            <div className="flex items-center justify-between rounded-lg border border-border bg-surface-2/50 p-3 text-sm">
              <span className="text-muted">{currency ? `${money(unit, currency, exponent)} per seat` : 'Price per seat'}</span>
              <span className="font-semibold tabular-nums">{currency && valid ? money(unit * n, currency, exponent) : '–'}</span>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose asChild>
              <Button variant="secondary">Cancel</Button>
            </DialogClose>
            <Button onClick={() => void pay()} loading={topUp.isPending} disabled={!valid || !currency}>
              <Coins /> Add {valid ? n : ''} {n === 1 ? 'seat' : 'seats'} and pay
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function InviteTeam({ onDone, doneLabel = 'Continue' }: { onDone?: () => void; doneLabel?: string }) {
  const orders = useSeatOrders()
  const invite = useInviteTeam()
  const fileRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [defaultLine, setDefaultLine] = useState('')
  // the list survives a trip to Stripe for more seats (this browser tab only)
  const [rows, setRows] = useState<Row[]>(readRows)
  const [results, setResults] = useState<InviteResult[] | null>(null)
  const [topUp, setTopUp] = useState<{ line: SeatLine; wanted: number } | null>(null)

  const lines = useMemo(() => (orders.data?.items ?? []).filter((o) => o.status === 'paid').flatMap((o) => o.lines), [orders.data])
  useEffect(() => saveRows(rows), [rows])
  // two lines for the same item (a top-up is a line of its own) are told apart by what's left
  const label = (l: SeatLine) => {
    const twin = lines.some((o) => o.id !== l.id && lineLabel(o) === lineLabel(l))
    return twin ? `${lineLabel(l)}, ${Math.max(l.seats - l.used, 0)} left` : lineLabel(l)
  }
  // back from a top-up: the new seats are a line of their own, so people chosen for a full line
  // move to a line of the same program or module that has room
  const [moved, setMoved] = useState(false)
  useEffect(() => {
    if (moved || !lines.length) return
    setMoved(true)
    const room = new Map(lines.map((l) => [l.id, l.seats - l.used]))
    setRows((all) =>
      all.map((r) => {
        const from = lines.find((l) => l.id === r.lineId)
        if (!from) return r.lineId ? { ...r, lineId: '' } : r
        if ((room.get(from.id) ?? 0) > 0) {
          room.set(from.id, (room.get(from.id) ?? 0) - 1)
          return r
        }
        const to = lines.find((l) => l.offer_id === from.offer_id && l.cohort_id === from.cohort_id && (room.get(l.id) ?? 0) > 0)
        if (!to) return r
        room.set(to.id, (room.get(to.id) ?? 0) - 1)
        return { ...r, lineId: to.id }
      }),
    )
  }, [lines, moved])
  const chosen = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of rows) if (r.lineId) m.set(r.lineId, (m.get(r.lineId) ?? 0) + 1)
    return m
  }, [rows])
  const left = (l: SeatLine) => l.seats - l.used - (chosen.get(l.id) ?? 0)
  const over = lines.filter((l) => left(l) < 0)

  const add = (emails: string[]) => {
    const have = new Set(rows.map((r) => r.email))
    const fresh = emails.filter((e) => !have.has(e)).map((email) => ({ email, lineId: defaultLine }))
    if (!fresh.length) return toast.info('Those addresses are already in the list.')
    setRows((r) => [...r, ...fresh])
    setResults(null)
  }
  const addText = () => {
    const found = emailsFrom(text)
    if (!found.length) return toast.error('No email addresses found.')
    add(found)
    setText('')
  }
  const readCsv = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 512_000) return toast.error('That file is too big. Use a CSV under 500 KB.')
    const found = emailsFrom(await file.text())
    if (!found.length) return toast.error('No email addresses found in that file.')
    add(found)
    toast.success(`${found.length} ${found.length === 1 ? 'address' : 'addresses'} added from ${file.name}`)
  }
  const send = async () => {
    try {
      const out = await invite.mutateAsync(rows.map((r) => ({ email: r.email, line_id: r.lineId || null })))
      setResults(out.results)
      setRows([])
      const n = out.results.filter((r) => r.result !== 'already_member').length
      toast.success(n === 1 ? 'Done: 1 person' : `Done: ${n} people`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  if (orders.error) return <ErrorState message={(orders.error as Error).message} onRetry={() => void orders.refetch()} />
  if (orders.isLoading || !orders.data) return <Skeleton className="h-72 rounded-lg" />

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] animate-reveal">
      <Card>
        <CardHeader title="Who's joining?" description="Paste email addresses or upload a CSV. Joining your workspace is free; a seat gives them a program or module." />
        <CardBody className="grid gap-4">
          <Field label="Email addresses" hint="Separate them with commas, spaces or new lines.">
            {(p) => <Textarea {...p} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={'sam@company.com, alex@company.com'} />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
            <Field label="Give them">
              {(p) => (
                <NativeSelect {...p} value={defaultLine} onChange={(e) => setDefaultLine(e.target.value)}>
                  <option value="">No seat (join only)</option>
                  {lines.map((l) => (
                    <option key={l.id} value={l.id}>
                      {label(l)}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Button variant="secondary" onClick={addText} disabled={!text.trim()}>
              <Plus /> Add to list
            </Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <FileUp /> Upload CSV
            </Button>
            <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void readCsv(e)} />
          </div>

          {rows.length === 0 ? (
            results ? (
              <ul className="stagger grid gap-1.5 rounded-lg border border-border p-3 text-sm" aria-live="polite">
                {results.map((r) => (
                  <li key={r.email} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    <span className="min-w-0 break-words">
                      <span className="font-medium">{r.email}</span> <span className="text-muted">· {RESULT[r.result] ?? r.result}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<Users />} title="Nobody added yet" body="Add a few addresses above. You can also do this later from Invitations." />
            )
          ) : (
            <ul className="stagger grid gap-2" aria-label="People to invite">
              {rows.map((r, i) => (
                <li key={r.email} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 rounded-lg border border-border p-3">
                  <span className="col-span-2 min-w-0 truncate text-sm font-medium" title={r.email}>
                    {r.email}
                  </span>
                  <NativeSelect
                    aria-label={`What ${r.email} gets`}
                    value={r.lineId}
                    onChange={(e) => setRows((all) => all.map((x, j) => (j === i ? { ...x, lineId: e.target.value } : x)))}
                  >
                    <option value="">No seat (join only)</option>
                    {lines.map((l) => (
                      <option key={l.id} value={l.id}>
                        {label(l)}
                      </option>
                    ))}
                  </NativeSelect>
                  <Button variant="danger" size="sm" aria-label={`Remove ${r.email}`} onClick={() => setRows((all) => all.filter((_, j) => j !== i))}>
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {onDone ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setRows([])
                  saveRows([]) // the page moves on before the effect would run
                  onDone()
                }}
              >
                {results ? doneLabel : 'Skip for now'}
              </Button>
            ) : null}
            <Button onClick={() => void send()} loading={invite.isPending} disabled={!rows.length || over.length > 0}>
              <Send /> {rows.length > 1 ? `Invite ${rows.length} people` : 'Invite'}
            </Button>
          </div>
        </CardBody>
      </Card>

      <Card className="self-start">
        <CardHeader title="Your seats" description="Seats you give or hold for an invitation are taken." />
        <CardBody>
          {lines.length === 0 ? (
            <p className="text-sm text-muted">No seats bought yet. People can still join for free.</p>
          ) : (
            <ul className="stagger grid gap-3">
              {lines.map((l) => {
                const n = left(l)
                return (
                  <li key={l.id} className={cn('grid gap-1.5 rounded-lg border p-3', n < 0 ? 'border-danger' : 'border-border')}>
                    <span className="text-sm font-medium break-words">{label(l)}</span>
                    <span className="flex items-center justify-between gap-2 text-sm">
                      <Badge tone={n > 0 ? 'success' : n === 0 ? 'neutral' : 'danger'}>
                        {n >= 0 ? `${n} left` : `${-n} too many`}
                      </Badge>
                      {n <= 0 ? (
                        <Button size="sm" variant={n < 0 ? 'primary' : 'secondary'} onClick={() => setTopUp({ line: l, wanted: Math.max(1, -n) })}>
                          <Plus /> Add seats
                        </Button>
                      ) : null}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </CardBody>
      </Card>
      {topUp ? <TopUpDialog line={topUp.line} wanted={topUp.wanted} exponent={orders.data.exponent} onClose={() => setTopUp(null)} back={onDone ? 'setup' : 'seats'} /> : null}
    </div>
  )
}
