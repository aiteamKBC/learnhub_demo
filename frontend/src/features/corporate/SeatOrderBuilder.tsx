/** Build a company's programme seat order (M22, D8 and D10). For each programme the buyer picks
 * the whole programme or some of its modules, recorded or live in an intake, and how many seats
 * (at least the programme's minimum). Prices come from the server; the browser only sends ids
 * and seat counts. The module rail shows which part of the programme the choice covers. */
import { CalendarDays, Check, CreditCard, GraduationCap, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import type { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Field, NativeSelect } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/ui/misc'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/cn'
import { money, shortDate } from '@/lib/format'
import { leavePage } from '@/lib/unsaved'

import { type DraftLine, type SeatProgram, type SeatSetup, useSaveDraft, useSeatCatalogue, useSeatCheckout } from './programSeats'

type Offer = SeatProgram['offers'][number]
type Mode = 'recorded' | 'live'
type Price = (minor: number) => string

const MAX_SEATS = 500
const MODE_LABEL: Record<Mode, string> = { recorded: 'Recorded, self-paced', live: 'Live with a tutor' }
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** The offers of one programme in one mode: the whole-programme offer and one per module. */
function offersIn(program: SeatProgram, mode: Mode) {
  const whole = program.offers.find((o) => o.mode === mode && o.module_key == null) ?? null
  const byModule = new Map<string, Offer>()
  for (const o of program.offers) if (o.mode === mode && o.module_key != null) byModule.set(o.module_key, o)
  // buying every module one by one, only when each one is on sale on its own
  const allModules =
    program.modules.length > 0 && program.modules.every((m) => byModule.has(m.module_key))
      ? program.modules.reduce((sum, m) => sum + (byModule.get(m.module_key)?.unit_minor ?? 0), 0)
      : null
  return { whole, byModule, allModules }
}

/** A seat count with − and + buttons; typing is allowed too. */
function SeatStepper({ value, min, max = MAX_SEATS, onChange, label = 'Seats', id }: { value: number; min: number; max?: number; onChange: (n: number) => void; label?: string; id?: string }) {
  return (
    <div className="flex items-center rounded-md border border-border bg-surface" role="group" aria-label={label}>
      <Button type="button" size="icon" variant="ghost" aria-label="One seat fewer" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus />
      </Button>
      <input
        id={id}
        aria-label={label}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(Math.min(max, Number(e.target.value)))}
        className="w-12 [appearance:textfield] bg-transparent text-center text-sm font-medium tabular outline-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <Button type="button" size="icon" variant="ghost" aria-label="One seat more" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus />
      </Button>
    </div>
  )
}

/** One bar per module, as wide as its weeks; filled where the choice covers it. */
function ModuleRail({ program, covered }: { program: SeatProgram; covered: (key: string) => boolean }) {
  const weeks = program.modules.reduce((s, m) => s + m.weeks, 0)
  const coveredModules = program.modules.filter((m) => covered(m.module_key))
  const inWeeks = coveredModules.reduce((s, m) => s + m.weeks, 0)
  const inCount = coveredModules.length
  const lastCoveredKey = coveredModules[inCount - 1]?.module_key
  return (
    <div className="grid gap-1.5">
      <div className="flex h-2.5 gap-1" aria-hidden>
        {program.modules.map((m) => (
          <span
            key={m.module_key}
            title={`Module ${m.position}: ${m.title}`}
            style={{ flexGrow: Math.max(m.weeks, 1) }}
            className={cn(
              'min-w-2 basis-0 rounded-full transition-colors duration-200',
              covered(m.module_key)
                ? m.module_key === lastCoveredKey ? 'bg-[linear-gradient(90deg,var(--progress-start),var(--progress-end))]' : 'bg-primary'
                : 'bg-surface-2 ring-1 ring-border ring-inset',
            )}
          />
        ))}
      </div>
      <p className="text-xs text-muted" aria-live="polite">
        {inCount === 0
          ? `${plural(program.modules.length, 'module')}${weeks ? `, ${plural(weeks, 'week')}` : ''}. Nothing chosen yet.`
          : `Covers ${inCount} of ${plural(program.modules.length, 'module')}${weeks ? `, ${inWeeks} of ${plural(weeks, 'week')}` : ''}.`}
      </p>
    </div>
  )
}

/** One programme: what to buy, how they learn, how many seats, then "Add to order". */
function ProgramPicker({ program, price, onAdd }: { program: SeatProgram; price: Price; onAdd: (lines: DraftLine[]) => void }) {
  const modes = (['recorded', 'live'] as const).filter((m) => program.offers.some((o) => o.mode === m))
  const [mode, setMode] = useState<Mode>(modes[0] ?? 'recorded')
  const { whole, byModule, allModules } = offersIn(program, mode)
  const canPick = byModule.size > 0
  const [scope, setScope] = useState<'whole' | 'modules'>(whole ? 'whole' : 'modules')
  const [picked, setPicked] = useState<Set<string>>(() => new Set())
  const [cohort, setCohort] = useState(program.intakes.find((i) => i.places_left !== 0)?.id ?? '')
  const [seats, setSeats] = useState(program.min_seats)

  // the scope must exist in the chosen mode (a mode may sell modules only, or the whole only)
  const useWhole = scope === 'whole' ? !!whole : !canPick && !!whole
  const chosen: Offer[] = useWhole && whole ? [whole] : program.modules.flatMap((m) => (picked.has(m.module_key) && byModule.has(m.module_key) ? [byModule.get(m.module_key)!] : []))
  const perSeat = chosen.reduce((s, o) => s + o.unit_minor, 0)
  const live = mode === 'live'
  const intake = program.intakes.find((i) => i.id === cohort)
  const tooMany = live && intake?.places_left != null && seats > intake.places_left
  const fewSeats = !Number.isFinite(seats) || seats < program.min_seats
  const valid = chosen.length > 0 && !fewSeats && seats <= MAX_SEATS && (!live || (!!intake && !tooMany))
  const wholeSaves = whole && allModules != null && allModules > whole.unit_minor ? allModules - whole.unit_minor : 0
  // every module ticked one by one while the whole programme is cheaper: say so
  const nudge = !useWhole && wholeSaves > 0 && program.modules.every((m) => picked.has(m.module_key))
  const name = `seat-${program.id}`

  const toggle = (key: string) =>
    setPicked((s) => {
      const next = new Set(s)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const add = () => {
    onAdd(chosen.map((o) => ({ offer_id: o.id, cohort_id: live ? cohort : null, seats })))
    toast.success(`Added ${plural(seats, 'seat')} for ${useWhole ? 'the whole programme' : plural(chosen.length, 'module')}.`)
    setPicked(new Set())
    setSeats(program.min_seats)
  }

  return (
    <Card className="overflow-hidden" aria-labelledby={`${name}-title`}>
      <div className="grid gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <h3 id={`${name}-title`} className="text-base font-semibold tracking-tight break-words">
              {program.title}
            </h3>
            <p className="text-sm text-muted">At least {plural(program.min_seats, 'seat')} for each item you buy.</p>
          </div>
          {whole ? (
            <p className="text-sm text-muted">
              From <span className="font-semibold text-text tabular">{price(Math.min(whole.unit_minor, ...[...byModule.values()].map((o) => o.unit_minor)))}</span> a seat
            </p>
          ) : null}
        </div>

        <ModuleRail program={program} covered={(key) => (useWhole ? true : picked.has(key) && byModule.has(key))} />

        {modes.length > 1 ? (
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">How they learn</legend>
            <div className="inline-flex w-full rounded-md border border-border bg-surface-2 p-0.5 sm:w-auto">
              {modes.map((m) => (
                <label
                  key={m}
                  className="flex-1 cursor-pointer rounded-[5px] px-3 py-1.5 text-center text-sm text-muted transition-colors duration-150 has-checked:bg-surface has-checked:font-medium has-checked:text-text has-checked:shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-ring sm:flex-none"
                >
                  <input type="radio" className="sr-only" name={`${name}-mode`} value={m} checked={mode === m} onChange={() => setMode(m)} />
                  {MODE_LABEL[m]}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">What to buy</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <ScopeOption
              name={`${name}-scope`}
              checked={useWhole}
              disabled={!whole}
              onSelect={() => setScope('whole')}
              title="Whole programme"
              body={whole ? `All ${plural(program.modules.length, 'module')}, in order.` : 'Not sold as a whole in this format.'}
              price={whole ? `${price(whole.unit_minor)} a seat` : null}
              extra={wholeSaves ? `Saves ${price(wholeSaves)} a seat on buying every module` : null}
            />
            <ScopeOption
              name={`${name}-scope`}
              checked={!useWhole}
              disabled={!canPick}
              onSelect={() => setScope('modules')}
              title="Choose modules"
              body={canPick ? 'Only the modules your team needs.' : 'Modules are not sold one by one in this format.'}
              price={canPick ? `From ${price(Math.min(...[...byModule.values()].map((o) => o.unit_minor)))} a seat` : null}
            />
          </div>
        </fieldset>

        {!useWhole && canPick ? (
          <fieldset className="grid animate-reveal gap-2">
            <legend className="sr-only">Modules</legend>
            <ol className="grid gap-1.5">
              {program.modules.map((m) => {
                const o = byModule.get(m.module_key)
                const on = picked.has(m.module_key) && !!o
                return (
                  <li key={m.module_key}>
                    <label
                      className={cn(
                        'flex items-center gap-3 rounded-md border px-3 py-2.5 transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring',
                        !o ? 'cursor-not-allowed border-dashed border-border opacity-60' : on ? 'cursor-pointer border-primary bg-primary-soft' : 'cursor-pointer border-border hover:border-border-strong',
                      )}
                    >
                      <input type="checkbox" className="sr-only" checked={on} disabled={!o} onChange={() => toggle(m.module_key)} />
                      <span
                        aria-hidden
                        className={cn(
                          'grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular transition-colors duration-150',
                          on ? 'bg-primary text-on-primary' : 'bg-surface-2 text-muted ring-1 ring-border ring-inset',
                        )}
                      >
                        {on ? <Check className="size-3.5" /> : m.position}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-sm font-medium break-words', on && 'text-primary-soft-text')}>{m.title}</span>
                        <span className="block text-xs text-muted">
                          Module {m.position}
                          {m.weeks ? `, ${plural(m.weeks, 'week')}` : ''}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-sm tabular">{o ? price(o.unit_minor) : <span className="text-xs text-muted">Not sold alone</span>}</span>
                    </label>
                  </li>
                )
              })}
            </ol>
            {nudge && whole ? (
              <div className="flex animate-reveal flex-wrap items-center justify-between gap-2 rounded-md bg-success-soft px-3 py-2 text-sm text-success">
                <span>You've picked every module. The whole programme costs {price(wholeSaves)} less a seat.</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => setScope('whole')}>
                  Switch to whole programme
                </Button>
              </div>
            ) : null}
          </fieldset>
        ) : null}

        {live ? (
          <Field label="Intake" error={tooMany ? `Only ${plural(intake?.places_left ?? 0, 'place')} left in this intake` : undefined}>
            {(p) =>
              program.intakes.length ? (
                <NativeSelect {...p} value={cohort} onChange={(e) => setCohort(e.target.value)}>
                  {program.intakes.map((i) => (
                    <option key={i.id} value={i.id} disabled={i.places_left === 0}>
                      {i.name}, starts {shortDate(i.start_date)}
                      {i.places_left != null ? ` (${i.places_left} left)` : ''}
                    </option>
                  ))}
                </NativeSelect>
              ) : (
                <p {...p} className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted">
                  No intakes open yet. Recorded seats can be bought now.
                </p>
              )
            }
          </Field>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-border bg-surface-2/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <label htmlFor={`${name}-seats`} className="text-sm font-medium">
            Seats
          </label>
          <SeatStepper id={`${name}-seats`} value={seats} min={program.min_seats} onChange={setSeats} />
        </div>
        <p className="min-w-0 flex-1 text-sm text-muted" aria-live="polite">
          {chosen.length ? (
            <>
              <span className="tabular">{price(perSeat)}</span> a seat, <span className="font-semibold text-text tabular">{price(perSeat * (Number.isFinite(seats) ? seats : 0))}</span>
            </>
          ) : (
            'Pick the whole programme or some modules.'
          )}
          {fewSeats ? <span className="block text-xs text-danger">At least {plural(program.min_seats, 'seat')}.</span> : null}
        </p>
        <Button type="button" onClick={add} disabled={!valid} className="w-full sm:w-auto">
          <Plus /> Add to order
        </Button>
      </div>
    </Card>
  )
}

function ScopeOption({ name, checked, disabled, onSelect, title, body, price, extra }: { name: string; checked: boolean; disabled: boolean; onSelect: () => void; title: string; body: string; price: string | null; extra?: string | null }) {
  return (
    <label
      className={cn(
        'relative grid gap-0.5 rounded-md border p-3 transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring',
        disabled ? 'cursor-not-allowed border-dashed border-border opacity-60' : checked ? 'cursor-pointer border-primary bg-primary-soft' : 'cursor-pointer border-border hover:border-border-strong',
      )}
    >
      <input type="radio" className="sr-only" name={name} checked={checked} disabled={disabled} onChange={onSelect} />
      <span className="flex items-center justify-between gap-2">
        <span className={cn('text-sm font-semibold', checked && 'text-primary-soft-text')}>{title}</span>
        <span aria-hidden className={cn('grid size-4 place-items-center rounded-full ring-1 transition-colors duration-150', checked ? 'bg-primary ring-primary' : 'ring-border-strong')}>
          {checked ? <span className="size-1.5 rounded-full bg-on-primary" /> : null}
        </span>
      </span>
      <span className="text-xs text-muted">{body}</span>
      {price ? <span className="mt-1 text-sm font-medium tabular">{price}</span> : null}
      {extra ? <span className="text-xs font-medium text-success">{extra}</span> : null}
    </label>
  )
}

/** The programmes on the left, the order on the right; "Pay by card" saves it and opens Stripe. */
export function SeatOrderBuilder({ setup }: { setup: SeatSetup }) {
  const cat = useSeatCatalogue()
  const save = useSaveDraft()
  const pay = useSeatCheckout()
  const [lines, setLines] = useState<DraftLine[]>(() =>
    (setup.draft?.lines ?? []).map((l) => ({ offer_id: l.offer_id, cohort_id: l.cohort_id, seats: l.seats })),
  )
  const offers = useMemo(() => {
    const m = new Map<string, { program: SeatProgram; offer: Offer }>()
    for (const program of cat.data?.programs ?? []) for (const offer of program.offers) m.set(offer.id, { program, offer })
    return m
  }, [cat.data])
  const price: Price = (minor) => money(minor, setup.currency, setup.exponent)
  const total = lines.reduce((sum, l) => sum + (offers.get(l.offer_id)?.offer.unit_minor ?? 0) * l.seats, 0)
  const seatCount = lines.reduce((sum, l) => sum + l.seats, 0)
  const busy = save.isPending || pay.isPending

  // the order grouped by programme, in the order the programmes were first added
  const groups = useMemo(() => {
    const g = new Map<string, { title: string; items: { line: DraftLine; index: number }[] }>()
    lines.forEach((line, index) => {
      const found = offers.get(line.offer_id)
      const key = found?.program.id ?? 'gone'
      if (!g.has(key)) g.set(key, { title: found?.program.title ?? 'No longer on sale', items: [] })
      g.get(key)!.items.push({ line, index })
    })
    return [...g.entries()]
  }, [lines, offers])

  // the same group holds the whole programme and single modules in the same format and intake
  const doubled = (ls: DraftLine[]) =>
    ls.some((w) => offers.get(w.offer_id)?.offer.module_key == null && ls.some((m) => m !== w && m.cohort_id === w.cohort_id && offers.get(m.offer_id)?.offer.module_key != null && offers.get(m.offer_id)?.offer.mode === offers.get(w.offer_id)?.offer.mode))

  const add = (added: DraftLine[]) =>
    setLines((ls) => {
      let next = ls
      for (const l of added) {
        const same = next.findIndex((x) => x.offer_id === l.offer_id && x.cohort_id === l.cohort_id)
        next = same >= 0 ? next.map((x, i) => (i === same ? { ...x, seats: Math.min(x.seats + l.seats, MAX_SEATS) } : x)) : [...next, l]
      }
      return next
    })
  const setSeats = (i: number, seats: number) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, seats } : x)))

  const checkout = async () => {
    try {
      await save.mutateAsync(lines)
      const { checkout_url } = await pay.mutateAsync()
      leavePage(checkout_url)
    } catch (e) {
      const err = e as ApiError
      // prices moved since the order was built: saving it again picks up today's prices
      if (err.code === 'prices_changed') await save.mutateAsync(lines).catch(() => undefined)
      toast.error(err.message)
    }
  }

  if (cat.error) return <ErrorState message={(cat.error as Error).message} onRetry={() => void cat.refetch()} />
  const badSeats = lines.some((l) => {
    const least = offers.get(l.offer_id)?.program.min_seats ?? 1
    return !Number.isFinite(l.seats) || l.seats < least || l.seats > MAX_SEATS
  })
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="grid gap-4">
        {!cat.data ? (
          [0, 1].map((i) => <Skeleton key={i} className="h-72" />)
        ) : !cat.data.programs.length ? (
          <EmptyState icon={<GraduationCap />} title="No programmes on sale yet" body="Your training provider hasn't put any programmes on sale. Please check back soon." />
        ) : (
          <div className="stagger grid animate-reveal gap-4">
            {cat.data.programs.map((p) => (
              <ProgramPicker key={p.id} program={p} price={price} onAdd={add} />
            ))}
          </div>
        )}
      </div>

      <Card className="lg:sticky lg:top-20">
        <CardHeader
          title="Your order"
          description={lines.length ? `${plural(lines.length, 'item')}, ${plural(seatCount, 'seat')} in all.` : 'Pay by card. Then choose who gets each seat on the Programme seats page.'}
        />
        <div className="grid gap-3 p-5">
          {!lines.length ? (
            <div className="grid justify-items-center gap-2 rounded-md border border-dashed border-border px-4 py-6 text-center">
              <ShoppingBag className="size-5 text-muted" aria-hidden />
              <p className="text-sm text-muted">Choose the whole programme or some modules, set the seats, then add them here.</p>
            </div>
          ) : (
            <div className="grid gap-4" role="list" aria-label="Order">
              {groups.map(([key, group]) => (
                <section key={key} role="listitem" aria-label={group.title} className="grid gap-2">
                  <h4 className="text-sm font-semibold break-words">{group.title}</h4>
                  {doubled(group.items.map((x) => x.line)) ? (
                    <p className="rounded-md bg-warning-soft px-3 py-2 text-xs text-warning">
                      The whole programme already includes every module. Remove the single modules unless you want extra seats on them.
                    </p>
                  ) : null}
                  <ul className="grid gap-2" aria-label="Order lines">
                    {group.items.map(({ line: l, index: i }) => {
                      const found = offers.get(l.offer_id)
                      const intake = found?.program.intakes.find((x) => x.id === l.cohort_id)
                      const least = found?.program.min_seats ?? 1
                      const label = found ? (found.offer.module_title ?? 'Whole programme') : 'No longer on sale'
                      return (
                        <li key={`${l.offer_id}-${l.cohort_id}`} className="grid animate-reveal gap-2 rounded-md bg-surface-2/70 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium break-words">{label}</p>
                              <p className="flex items-center gap-1.5 text-xs text-muted">
                                {intake ? (
                                  <>
                                    <CalendarDays className="size-3.5" aria-hidden /> Live, {intake.name}, starts {shortDate(intake.start_date)}
                                  </>
                                ) : (
                                  'Recorded, self-paced'
                                )}
                              </p>
                            </div>
                            <Button size="icon" variant="danger" aria-label={`Remove ${label} from order`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                              <Trash2 />
                            </Button>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <SeatStepper value={l.seats} min={least} onChange={(n) => setSeats(i, n)} label={`Seats for ${label}`} />
                            <span className="text-right">
                              <span className="block text-sm font-semibold tabular">{found ? price(found.offer.unit_minor * (Number.isFinite(l.seats) ? l.seats : 0)) : '—'}</span>
                              {found ? <span className="block text-xs text-muted tabular">{price(found.offer.unit_minor)} a seat</span> : null}
                            </span>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-border pt-3">
            <span className="text-sm text-muted">Total</span>
            <span key={total} className="animate-reveal text-xl font-semibold tabular">
              {price(total)}
            </span>
          </div>
          <Button onClick={() => void checkout()} loading={busy} disabled={!lines.length || badSeats || lines.some((l) => !offers.has(l.offer_id))}>
            <CreditCard /> Pay by card
          </Button>
          <p className="text-xs text-muted">You'll pay on Stripe's secure page. Prices are checked again before you pay.</p>
        </div>
      </Card>
    </div>
  )
}
